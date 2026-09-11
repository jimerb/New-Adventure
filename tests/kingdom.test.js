import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildWorld} from '../src/modern/world.js';
import {createSimulation} from '../src/modern/simulation.js';
import {savePosition,readSave,restoreSave} from '../src/modern/storage.js';
import {navigationGraph,findRoutes} from '../src/modern/navigation.js';
const source=JSON.parse(readFileSync(new URL('../documentation/deliverables/adventure-map.json',import.meta.url)));
const withSim=fn=>async()=>{const s=await createSimulation(buildWorld(source));try{await fn(s);}finally{s.dispose();}};
const tick=(s,n,input={})=>{for(let i=0;i<n;i++)s.step(input);};
test('all stair flights climb and descend continuously with solid, saveable landings',withSim(s=>{
  for(const stair of s.geometry.stairs)for(const side of ['upper','lower']){
    const from=stair[`${side}Entry`],to=stair[`${side==='upper'?'lower':'upper'}Entry`];
    s.teleport(from);assert.ok(s.grounded,`${stair.id} ${side} unsupported`);
    assert.ok(s.canRestore({...s.position,yaw:s.yaw,pitch:0}),`${stair.id} ${side} unsafe`);
    let last=s.position.y;
    for(let i=0;i<360;i++){
      s.step({forward:true});const p=s.position;
      assert.ok(Math.abs(p.y-last)<.24,`${stair.id} discontinuous rise ${p.y-last}`);last=p.y;
      assert.ok(s.canOccupy(p),`${stair.id} body overlaps wall ${JSON.stringify(p)}`);
      if(Math.abs(p.z-to.z)<.07)break;
    }
    assert.ok(Math.abs(s.position.z-to.z)<.12,`${stair.id} ${side} snag ${JSON.stringify(s.position)} target ${JSON.stringify(to)}`);
    tick(s,12);assert.ok(Math.abs(s.position.y-to.y)<.06,`${stair.id} wrong elevation`);assert.ok(s.grounded);
  }
}));
test('all gates require their own object and preserve permanent opening in saves',withSim(s=>{
  for(const b of s.geometry.boxes.filter(b=>b.dynamic)){
    s.game.reset();const item=s.game.items[b.requires];item.state='held';delete item.position;
    s.game.use({type:'box',box:b});assert.equal(s.game.gates[b.id],true);
    if(b.kind==='G')assert.equal(s.game.items[b.requires].gateId,b.id);else assert.equal(s.game.held.id,'magic-dot');assert.ok(s.game.validSnapshot(s.game.snapshot()));
    const store={data:null,getItem(){return this.data;},setItem(k,v){this.data=v;}};
    assert.ok(savePosition(store,s));const save=readSave(store,s);s.game.reset();assert.ok(restoreSave(s,save));assert.ok(s.game.gates[b.id]);
  }
}));
test('underground items can be dropped, picked up and reloaded at the correct elevation',withSim(s=>{
  s.teleport(s.geometry.stairs.find(s=>s.id==='ST-D1').lowerEntry);s.yaw=Math.PI;
  s.game.items.sword.state='held';delete s.game.items.sword.position;
  assert.match(s.game.drop(),/Put down/);assert.equal(s.game.items.sword.position.y,-5.2);
  assert.ok(s.game.validSnapshot(s.game.snapshot()));assert.match(s.game.pickup('sword'),/Carrying/);
}));
test('closed castles and secret chamber cannot be bypassed; catacombs remain outside the locks',withSim(s=>{
  const graph=navigationGraph(s),paths=findRoutes(graph,graph.key(0,79,197));
  for(const r of s.geometry.rooms){
    const reached=[...paths.keys()].some(k=>{const [l,x,z]=k.split(',').map(Number);return l===r.level&&x>r.x&&x<r.x+r.w-1&&z>r.y&&z<r.y+r.h-1;});
    if(['B13','B14','B15','B16','W17','W18','W19','W1A','SEC','Y12'].includes(r.id))assert.equal(reached,false,r.id);
    if(r.group==='dark')assert.equal(reached,true,r.id);
  }
}));
test('entire kingdom has no isolated walkable pockets, and every room is visited by physical movement',withSim(s=>{
  for(const id in s.game.gates){s.game.gates[id]=true;s.setGate(id,true);}
  s.teleport({x:79,y:.03,z:197.5,yaw:0});assert.match(s.game.pickup('ladder'),/Carrying/);
  const graph=navigationGraph(s),initial=findRoutes(graph,graph.key(0,s.position.x,s.position.z));
  assert.equal(initial.size,graph.nodes.size,'A room or floor pocket was disconnected by the 3D conversion');
  const walk=p=>{
    for(let i=0;i<600&&Math.hypot(s.position.x-p.x,s.position.z-p.z)>.06;i++){
      s.yaw=Math.atan2(s.position.x-p.x,s.position.z-p.z);s.step({forward:true});
    }
    assert.ok(Math.hypot(s.position.x-p.x,s.position.z-p.z)<.1,`Movement snag: ${JSON.stringify(s.position)} → ${JSON.stringify(p)}`);
    tick(s,3);assert.ok(Math.abs(s.position.y-p.y)<.1,`Wrong floor at ${JSON.stringify(p)}`);
  };
  const destinations=s.geometry.rooms.map(r=>[...graph.nodes].filter(([k,p])=>k.startsWith(r.level+',')&&p.x>r.x&&p.x<r.x+r.w&&p.z>r.y&&p.z<r.y+r.h).sort((a,b)=>Math.hypot(a[1].x-r.x-r.w/2,a[1].z-r.y-r.h/2)-Math.hypot(b[1].x-r.x-r.w/2,b[1].z-r.y-r.h/2))[0][0]);
  // Include both lower crossings even if an ordinary shortest path avoids them.
  destinations.push(...s.geometry.stairs.flatMap(st=>[graph.key(0,st.upperEntry.x,st.upperEntry.z),graph.key(1,st.lowerEntry.x,st.lowerEntry.z)]));
  for(const destination of destinations){
    const level=s.position.y<-2?1:0,start=graph.key(level,s.position.x,s.position.z),parents=findRoutes(graph,start),path=[];
    assert.ok(parents.has(destination),destination);
    for(let k=destination;k!==start;){const e=parents.get(k);path.unshift(e);k=e.from;}
    walk(graph.nodes.get(start));
    for(const edge of path){
      if(edge.ladder){assert.match(s.game.deploy(edge.ladder),/deployed/);s.game.startClimb();assert.ok(s.game.climb);for(let i=0;i<650&&s.game.climb;i++)s.step({forward:true});assert.equal(s.game.climb,null);tick(s,8);assert.match(s.game.recover(),/recovered/);}
      walk(graph.nodes.get(edge.to));
    }
  }
}));
