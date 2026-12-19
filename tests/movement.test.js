import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildWorld,ENTRIES } from '../src/modern/world.js';
import { createSimulation,PLAYER } from '../src/modern/simulation.js';
import { readSave,savePosition,SAVE_KEY,readSettings } from '../src/modern/storage.js';
const map=JSON.parse(readFileSync(new URL('../documentation/deliverables/adventure-map.json',import.meta.url)));
const geometry=buildWorld(map);
const tick=(sim,n,input={})=>{for(let i=0;i<n;i++)sim.step(input);};
const near=(value,target,tolerance=.05)=>assert.ok(Math.abs(value-target)<tolerance,`${value} differs from ${target}`);
const withSim=fn=>async()=>{const sim=await createSimulation(geometry);try{await fn(sim);}finally{sim.dispose();}};

test('every named entry is supported, clear, grounded, and saveable',withSim(sim=>{
  for(const [id,p] of Object.entries(ENTRIES)){sim.teleport(p);tick(sim,10);assert.ok(sim.grounded,id);assert.ok(sim.canRestore({...sim.position,yaw:sim.yaw,pitch:sim.pitch}),id);}
}));
test('walking and running use metres per second; diagonal is normalized',withSim(sim=>{
  sim.teleport(ENTRIES.approach);const start=sim.position;tick(sim,60,{forward:true});near(start.z-sim.position.z,3.5);
  sim.teleport(ENTRIES.approach);tick(sim,60,{forward:true,run:true});near(start.z-sim.position.z,5.5);
  sim.teleport({x:171.5,y:.03,z:247,yaw:0});const diagonal=sim.position;tick(sim,20,{forward:true,right:true});near(Math.hypot(diagonal.x-sim.position.x,diagonal.z-sim.position.z),3.5/3);
}));
test('approach, raised gate, gatehouse and return hall form one physical walk',withSim(sim=>{
  sim.game.gates['G-Y']=true;sim.setGate('G-Y',true);
  tick(sim,840,{forward:true});assert.ok(sim.position.z<200,JSON.stringify(sim.position));assert.ok(sim.position.y<.05);assert.ok(sim.grounded);
}));
test('full walls stop running and allow a smooth slide',withSim(sim=>{
  sim.teleport({...ENTRIES.approach,x:177.5});
  tick(sim,90,{forward:true,right:true,run:true});assert.ok(sim.position.x<=178.70);assert.ok(sim.position.z<242);
  const x=sim.position.x;tick(sim,300,{right:true,run:true});near(sim.position.x,x,.02);
}));
test('yellow approach connects continuously through the road into L08',withSim(sim=>{
  sim.yaw=Math.PI;tick(sim,86,{forward:true});near(sim.position.z,247.5,.1);
  sim.yaw=Math.PI/2;tick(sim,703,{forward:true});near(sim.position.x,130.5,.6);
  sim.yaw=0;tick(sim,675,{forward:true});assert.ok(sim.position.z<209);assert.ok(sim.grounded);
}));
test('six physical 18cm risers climb and descend without head clipping',withSim(sim=>{
  sim.teleport(ENTRIES.stair);tick(sim,110,{forward:true});near(sim.position.y,1.095,.035);assert.ok(sim.position.z<219.5,JSON.stringify(sim.position));
  assert.ok(sim.position.y+PLAYER.height<4.2);sim.yaw=Math.PI;tick(sim,110,{forward:true});near(sim.position.y,.015,.025);assert.ok(sim.grounded);
}));
test('hop clears the 45cm ledge, walking alone does not',withSim(sim=>{
  sim.teleport(ENTRIES.ledge);tick(sim,100,{forward:true});assert.ok(sim.position.x<181);
  sim.teleport({...ENTRIES.ledge,x:179.7});sim.step({forward:true,jump:true});tick(sim,95,{forward:true});assert.ok(sim.position.x>183,JSON.stringify(sim.position));assert.ok(sim.grounded);
}));
test('jump cannot bypass full approach walls',withSim(sim=>{
  sim.yaw=-Math.PI/2;for(let i=0;i<240;i++)sim.step({forward:true,run:true,jump:i%50===0});assert.ok(sim.position.x<179);assert.ok(sim.position.y<1);
}));
test('aim hits masonry and ignores the player collider',withSim(sim=>{
  sim.teleport({...ENTRIES.approach,x:177.5});
  const p=sim.position;const hit=sim.aim({x:p.x,y:p.y+1.65,z:p.z},{x:1,y:0,z:0});assert.equal(hit.box.kind,'F');assert.ok(hit.distance>1&&hit.distance<2);
}));
test('save roundtrip preserves camera and footing; corrupt saves are rejected',withSim(sim=>{
  const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  tick(sim,60,{forward:true});sim.yaw=.3;sim.pitch=-.2;assert.ok(savePosition(storage,sim));const saved=readSave(storage,sim);assert.ok(saved);near(saved.player.z,sim.position.z);
  sim.teleport(saved.player);near(sim.yaw,.3);near(sim.pitch,-.2);
  for(const raw of ['bad json','null',JSON.stringify({version:geometry.version,player:{x:9999,y:0,z:0,yaw:0,pitch:0}}),JSON.stringify({...saved,version:'future'}),JSON.stringify({...saved,player:{...saved.player,x:163.5}})]){data.set(SAVE_KEY,raw);assert.equal(readSave(storage,sim),null);}
  assert.deepEqual(readSettings({getItem(){throw new Error('unavailable');}}),{sensitivity:1,stickSpeed:105,fov:65,invert:false,lantern:true,castleSigns:true,multiCarry:true,breadcrumbs:false,breadcrumbDestination:'white',shortTrail:false,gameplay:{yorgle:0,grundle:1,rhindle:2,chaliceHunt:true,heartSeconds:20}});
}));
test('stair jump is stopped by a solid ceiling',async()=>{
  const sim=await createSimulation({version:'ceiling-test',boxes:[{id:'floor',x:195,z:240,w:20,d:20,y:-.3,height:.3},{id:'ceiling',x:195,z:240,w:20,d:20,y:2.1,height:.3}]});
  try{sim.teleport({x:205,y:.03,z:247,yaw:0});let max=0;sim.step({jump:true});for(let i=0;i<90;i++){sim.step({});max=Math.max(max,sim.position.y);}assert.ok(max+PLAYER.height<2.101);assert.ok(sim.grounded);}finally{sim.dispose();}
});
