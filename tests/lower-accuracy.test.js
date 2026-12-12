import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildWorld} from '../src/modern/kingdom.js';
import {createSimulation} from '../src/modern/simulation.js';
import {navigationGraph,findRoutes} from '../src/modern/navigation.js';
import {readSave,savePosition} from '../src/modern/storage.js';
const map=JSON.parse(readFileSync(new URL('../documentation/deliverables/adventure-map.json',import.meta.url)));
const rom=readFileSync(new URL('../Adventure (1978).bin',import.meta.url));
const withSim=fn=>async()=>{const s=await createSimulation(buildWorld(map));try{await fn(s);}finally{s.dispose();}};

test('gold maze physical wall footprint agrees with independently decoded ROM samples',withSim(s=>{
  for(const id of [0x0a,0x09,0x0b]){
    const room=s.geometry.rooms.find(r=>r.id===`D${id.toString(16).toUpperCase().padStart(2,'0')}`),a=0xe1b+9*id,gfx=(rom[a]+256*rom[a+1])&4095;
    for(let z=0;z<24;z++)for(let x=0;x<40;x++){
      const originalY=104-z*4-2,row=Math.max(0,Math.min(6,6-Math.floor((originalY-1)/16))),col=x<20?x:39-x;
      const byte=col<4?0:col<12?1:2,bit=col<4?col+4:col<12?11-col:col-12;
      const solid=!!(rom[gfx+row*3+byte]&(1<<bit));
      assert.equal(s.canOccupy({x:room.x+x+.5,y:-5.17,z:room.y+z+.5}),!solid,`${room.id} ${x},${z}`);
    }
  }
}));

test('gold maze uses both side exits and retains its closed south border',withSim(s=>{
  const r=s.geometry.rooms.find(r=>r.id==='D0B');
  for(let x=0;x<40;x++)assert.equal(s.canOccupy({x:r.x+x+.5,y:-5.17,z:r.y+23.5}),false);
  const graph=navigationGraph(s,{ladder:false}),paths=findRoutes(graph,graph.key(1,208,268));
  for(const x of [178,243])assert.ok(paths.has(graph.key(1,x,344)));
  assert.deepEqual(s.geometry.stairs.filter(st=>st.id.startsWith('ST-D')).map(st=>st.id),['ST-D1']);
  assert.ok(s.game.pathClear(s.game.ladderPath('L-GOLD-BRIDGE')));
}));

test('pre-audit lower-maze saves recover from changed walls without losing loose objects',withSim(s=>{
  const store={data:null,getItem(){return this.data;},setItem(k,v){this.data=v;}};savePosition(store,s);
  const save=JSON.parse(store.data);save.layoutRevision='lower-region-5';
  save.player={x:270.5,y:-5.185,z:370.5,yaw:0,pitch:0};save.game.items.sword.position={x:269.5,y:-5.2,z:370.5};store.data=JSON.stringify(save);
  const result=readSave(store,s);assert.ok(result);assert.ok(s.canRestore(result.player));assert.equal(result.game.items.sword.state,'loose');assert.ok(s.game.validSnapshot(result.game));
}));

test('colored passages have centered maze doorways and no southern bypass',withSim(s=>{
  for(const x of [182.5,237.5])for(const z of [351.5,352.5,353.5,354.5,355.5,356.5]){
    assert.equal(s.canOccupy({x,y:-5.17,z}),z>352&&z<356,`${x},${z}`);
  }
  for(let x=188;x<228;x++)assert.ok(!s.geometry.floorLayers[1].has(`${x},361`));
  const graph=navigationGraph(s,{ladder:false}),start=graph.key(1,163,354),end=graph.key(1,258,354);
  assert.ok(findRoutes(graph,start).has(end));
  // Cut only room 0B: there must no longer be a route between colored passages.
  for(const [k] of graph.nodes){const [l,x,z]=k.split(',').map(Number);if(l===1&&x>=188&&x<228&&z>=325&&z<349)graph.edges.set(k,[]);}
  assert.ok(!findRoutes(graph,start).has(end));
}));

test('saves on the removed southern link relocate player and item onto supported floor',withSim(s=>{
  const store={data:null,getItem(){return this.data;},setItem(k,v){this.data=v;}};savePosition(store,s);
  const save=JSON.parse(store.data);save.layoutRevision='underground-7';save.player={x:270.5,y:-5.185,z:384.5,yaw:0,pitch:0};
  save.game.items.sword.position={x:272.5,y:-5.2,z:384.5};store.data=JSON.stringify(save);
  const loaded=readSave(store,s);assert.ok(loaded);assert.ok(s.canRestore(loaded.player));assert.ok(s.game.validSnapshot(loaded.game));
}));

test('upward sight lines at gold room exits and colored room edges meet solid enclosure',()=>{
  const world=buildWorld(map),solids=world.boxes.filter(b=>b.level===1&&b.x>68&&b.z>=277&&!b.floor);
  const hit=(p,v,b)=>{
    let near=0,far=100;
    for(const [axis,size] of [['x','w'],['y','height'],['z','d']]){
      if(!v[axis]){if(p[axis]<b[axis]||p[axis]>b[axis]+b[size])return false;continue;}
      const a=(b[axis]-p[axis])/v[axis],c=(b[axis]+b[size]-p[axis])/v[axis];near=Math.max(near,Math.min(a,c));far=Math.min(far,Math.max(a,c));
    }return far>=near;
  };
  const points=[[247,344],[247,353],[292,344],[292,353],[244,354],[300,354],[225,342],[320,342]].map(([x,z])=>[x-62,z]);
  for(const [x,z] of points)for(let i=0;i<16;i++)for(const slope of [.15,.5,1,3]){
    const p={x:x+.5,y:-3.6,z:z+.5},v={x:Math.cos(i*Math.PI/8),z:Math.sin(i*Math.PI/8),y:slope};
    assert.ok(solids.some(b=>hit(p,v,b)),`Sky leak from ${x},${z} direction ${i}, slope ${slope}`);
  }
});

 test('every lower room floor cell has a visible floor and an overhead ceiling',()=>{
 const world=buildWorld(map), covers=(b,x,z)=>x>=b.x&&x<b.x+b.w&&z>=b.z&&z<b.z+b.d;
 const floors=world.boxes.filter(b=>b.floor&&b.level===1),roofs=world.boxes.filter(b=>b.roof&&b.level===1);
 for(const r of world.rooms.filter(r=>r.level===1&&r.y>275))for(let x=r.x;x<r.x+r.w;x++)for(let z=r.y;z<r.y+r.h;z++){
 if(!world.floorLayers[1].has(x+','+z))continue;
 assert.ok(floors.some(b=>covers(b,x+.5,z+.5)&&Math.abs(b.y+b.height+5.2)<.05),r.id+' floor '+x+','+z);
 assert.ok(roofs.some(b=>covers(b,x+.5,z+.5)&&b.y>-2.1),r.id+' ceiling '+x+','+z);
 }
 for(const id of ['GREEN','MAG','PURPLE','EAST','ORANGE']){const r=world.rooms.find(r=>r.id===id);assert.deepEqual([r.w,r.h,r.level,r.ceiling_m],[40,24,1,3.2]);}
 for(const r of world.rooms.filter(r=>r.group==='white'))assert.equal(r.ceiling_m,6.5);
 assert.ok(!world.floors.some(f=>f.level===0&&f.z>=290));
 });
