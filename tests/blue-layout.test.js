import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildWorld} from '../src/modern/kingdom.js';
import {createSimulation} from '../src/modern/simulation.js';
import {Breadcrumbs} from '../src/modern/breadcrumbs.js';
import {navigationGraph,findRoutes} from '../src/modern/navigation.js';
import {savePosition,readSave} from '../src/modern/storage.js';
const map=JSON.parse(readFileSync(new URL('../documentation/deliverables/adventure-map.json',import.meta.url)));
const rom=readFileSync(new URL('../Adventure (1978).bin',import.meta.url));
const withSim=fn=>async()=>{const s=await createSimulation(buildWorld(map));try{await fn(s);}finally{s.dispose();}};

test('all 4800 blue core cells agree with ROM except explicitly recorded local adaptations',withSim(s=>{
  for(const r of s.geometry.rooms.filter(r=>r.id.match(/^L0[4-8]$/))){
    assert.equal(r.h,24);const id=parseInt(r.source_room,16),a=0xe1b+9*id,gfx=(rom[a]+256*rom[a+1])&4095;
    for(let z=0;z<24;z++)for(let x=0;x<40;x++){
      const originalY=104-z*4-2,row=Math.max(0,Math.min(6,6-Math.floor((originalY-1)/16))),col=x<20?x:39-x;
      const byte=col<4?0:col<12?1:2,bit=col<4?col+4:col<12?11-col:col-12;
      let solid=!!(rom[gfx+row*3+byte]&(1<<bit));const xx=r.x+x,zz=r.y+z;
      if(r.auditSeals.some(([x,z])=>x===xx&&z===zz))solid=true;
      if(r.auditPatches.some(p=>xx>=p.x&&xx<p.x+p.w&&zz>=p.z&&zz<p.z+p.d))solid=false;
      if(s.geometry.boxes.some(b=>b.kind==='L'&&xx>=b.x&&xx<b.x+b.w&&zz>=b.z&&zz<b.z+b.d))solid=true;
      assert.equal(s.canOccupy({x:xx+.5,y:.03,z:zz+.5}),!solid,`${r.id} cell ${x},${z}`);
    }
  }
}));

test('L06 south edge has no phantom exit and main bridge occupies the reference L04 divider',withSim(s=>{
  const r=s.geometry.rooms.find(r=>r.id==='L06');for(let x=r.x;x<r.x+r.w;x++)assert.ok(!s.canOccupy({x:x+.5,y:.03,z:r.y+r.h-.5}));
  const main=s.game.wall('L-01'),r4=s.geometry.rooms.find(r=>r.id==='L04');assert.deepEqual([main.x-r4.x,main.z-r4.y,main.w,main.d],[22,18,2,4]);
  assert.equal(s.game.wall('L-BLUE-ROUTE'),undefined);
  assert.equal(s.geometry.rooms.find(r=>r.id==='BG').y+s.geometry.rooms.find(r=>r.id==='BG').h,150);
  assert.equal(s.geometry.blueTrail.start[2],243);
  for(let x=119;x<226;x++)if(!s.geometry.floorCells.has(`${x},242`))assert.ok(!s.canOccupy({x:x+.5,y:.03,z:243.5}),`Obsolete road mouth at ${x}`);
}));

test('blue rooms directly adjoin and discarded side routes are closed',withSim(s=>{
  const room=id=>s.geometry.rooms.find(r=>r.id===id);
  assert.equal(room('L04').y+room('L04').h,room('L07').y);
  assert.equal(room('L07').y+room('L07').h,room('L06').y);
  assert.equal(room('L07').x+room('L07').w,room('L08').x);
  assert.equal(room('L05').x+room('L05').w,room('L06').x);
  for(const [x,z] of [[40,190],[40,240],[90,240],[150,240],[180,240]])assert.ok(!s.geometry.floorCells.has(`${x},${z}`),`Removed corridor ${x},${z}`);
  for(const [x,z] of [[90,184],[90,208],[109,197],[69,213]])assert.ok(s.canRestore({x:x+.5,y:.03,z:z+.5,yaw:0,pitch:0}),`Joined doorway ${x},${z}`);
}));

test('blue walking trail stays fixed and can be followed using physical movement',withSim(s=>{
  const trail=new Breadcrumbs(s),settings={breadcrumbs:true,breadcrumbDestination:'blue'};trail.update(settings);
  const points=trail.points;assert.ok(points.length>20);s.teleport(points[0]);trail.update(settings);assert.equal(trail.points,points);
  for(const p of points){
    for(let i=0;i<150&&Math.hypot(s.position.x-p.x,s.position.z-p.z)>.06;i++){s.yaw=Math.atan2(s.position.x-p.x,s.position.z-p.z);s.step({forward:true});}
    assert.ok(Math.hypot(s.position.x-p.x,s.position.z-p.z)<.1,`Trail blocked at ${JSON.stringify(p)}`);
  }
  const gate=s.geometry.boxes.find(b=>b.id==='G-B');
  assert.ok(Math.abs(s.position.z-(gate.z+gate.d+1.5))<.1);
}));

test('blue ladder trail uses a recoverable crossing and shortens the walk',withSim(s=>{
  const plain=new Breadcrumbs(s),ladder=new Breadcrumbs(s);plain.update({breadcrumbs:true,breadcrumbDestination:'blue'});ladder.update({breadcrumbs:true,breadcrumbDestination:'blue-ladder'});
  const length=p=>p.slice(1).reduce((n,b,i)=>n+Math.hypot(b.x-p[i].x,b.y-p[i].y,b.z-p[i].z),0);
  assert.ok(ladder.points.some(p=>p.y>1.8&&p.x>=92&&p.x<=94&&p.z>=179&&p.z<=183));assert.ok(length(ladder.points)<length(plain.points));
  const b=s.game.wall('L-01'),path=s.game.ladderPath(b.id);assert.ok(s.game.pathClear(path));
  for(const index of [0,3]){s.game.giveItem('ladder');s.teleport({...path[index],yaw:index===0?-Math.PI/2:Math.PI/2,pitch:0});assert.match(s.game.deploy(b.id),/deployed/);s.game.startClimb();
    for(let i=0;i<650&&s.game.climb;i++)s.step({forward:true});assert.equal(s.game.climb,null);for(let i=0;i<10;i++)s.step({});assert.match(s.game.recover(),/recovered/);}
}));

test('saved player and loose objects migrate from moved rooms and removed blue corridors',withSim(s=>{
  for(const position of [{x:140.5,y:0,z:202.5},{x:40.5,y:0,z:195.5}]){
    const store={data:null,getItem(){return this.data;},setItem(k,v){this.data=v;}};savePosition(store,s);
    const save=JSON.parse(store.data);save.layoutRevision='lower-integrity-8';save.player={...position,y:.015,yaw:0,pitch:0};save.game.items.sword.position={...position,x:position.x+1};store.data=JSON.stringify(save);
    const loaded=readSave(store,s);assert.ok(loaded);assert.ok(s.canRestore(loaded.player));assert.ok(s.game.validSnapshot(loaded.game));
  }
}));
