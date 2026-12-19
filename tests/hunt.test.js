import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildWorld} from '../src/modern/world.js';
import {createSimulation} from '../src/modern/simulation.js';
import {readSettings,readSave,savePosition,restoreSave} from '../src/modern/storage.js';
import {defaults,preferences} from '../src/modern/temperament.js';
import {roleFor,fighting} from '../src/modern/encounters.js';
import {intent,nearStairs,sanctuary} from '../src/modern/roaming.js';
import {STARS,reachFor} from '../src/modern/starlight.js';
import {START} from '../src/modern/quests.js';
import {springs,dripAge} from '../src/modern/springs.js';

const map=JSON.parse(readFileSync(new URL('../documentation/deliverables/adventure-map.json',import.meta.url)));
const quest=fn=>async()=>{
  const s=await createSimulation(buildWorld(map)),g=s.game;
  const tick=(n,move={})=>{for(let i=0;i<n;i++)s.step(move);};
  const open=id=>{
    const box=s.geometry.boxes.find(b=>b.id===id);
    g.giveItem(box.requires);g.use({box});assert.equal(g.gates[id],true);
  };
  const reload=()=>{
    const store={setItem(_,v){this.data=v;},getItem(){return this.data;}};
    assert.ok(savePosition(store,s));
    assert.ok(restoreSave(s,readSave(store,s)));
  };
  try{
    g.newAdventure('1');g.gameplay=preferences();
    await fn(s,g,tick,open,reload);
  }finally{s.dispose();}
};

test('old and malformed preferences get safe individual dragon defaults',()=>{
  assert.deepEqual(preferences(),defaults);
  const read=value=>readSettings({getItem:()=>JSON.stringify(value)});
  assert.deepEqual(read({}).gameplay,defaults);
  const saved=read({shortTrail:true,multiCarry:false,gameplay:{rhindle:0,grundle:-1,yorgle:'2',chaliceHunt:false}});
  assert.deepEqual(saved.gameplay,{rhindle:0,grundle:1,yorgle:0,chaliceHunt:false,heartSeconds:20});
  for(const heartSeconds of [0,1,37,240])assert.equal(read({gameplay:{heartSeconds}}).gameplay.heartSeconds,heartSeconds);
  for(const heartSeconds of [-1,241,'2',3.2,null])assert.equal(read({gameplay:{heartSeconds}}).gameplay.heartSeconds,20);
  assert.ok(saved.shortTrail&&!saved.multiCarry);
  saved.gameplay.grundle=0;
  assert.equal(read({}).gameplay.grundle,1);
});

test('Rhindle stays inside until Black opens, then roams the maze and survives reload',quest((s,g,tick,open,reload)=>{
  const d=g.run.dragons[2];
  for(let n=0;n<40;n++){tick(60);assert.ok(d.z<146);}
  const impossible=g.snapshot();impossible.run.dragons[2].z=160;
  assert.equal(g.validSnapshot(impossible),false);
  open('G-B');
  assert.deepEqual(g.events.filter(e=>e.sound==='gate-answer').map(e=>e.source),[d]);
  for(let j=0;j<40&&d.z<200;j++){
    tick(60);assert.ok(g.validSnapshot(g.snapshot()));assert.ok(!nearStairs(s,d));
  }
  assert.ok(d.z>=200);
  reload();assert.equal(g.run.dragons[2].z,d.z);
  g.gameplay.rhindle=0;tick(2400);
  assert.ok(g.run.dragons[2].z<134);
  g.newAdventure('1');open('G-B');
  assert.ok(!g.events.some(e=>e.sound==='gate-answer'));
  g.newAdventure('1');g.gameplay.rhindle=2;
  Object.assign(g.run.dragons[2],{state:'slain',health:0,time:0,duration:1.42});
  open('G-B');assert.ok(!g.events.some(e=>e.sound==='gate-answer'));
}));

test('a real chase clears both open portcullises without getting stuck at the jamb',quest((s,g,tick,open)=>{
  for(const [id,i,x,y,z,dir] of [['G-B',2,90.5,.03,133,1],['G-W',1,163.5,-5.17,349.5,-1]]){
    g.newAdventure('1');open(id);
    const d=g.run.dragons[i];
    s.teleport({x,y,z,yaw:dir===1?Math.PI:0});g.run.grace=0;
    tick(61);assert.equal(d.state,'pursue');
    tick(dir===1?239:199,{forward:true,run:true});tick(155);
    assert.ok(dir===1?d.z>150:d.z<336);
    assert.ok(g.events.some(e=>e.sound==='warn'));assert.ok(g.validSnapshot(g.snapshot()));
  }
}));

test('a hunter investigates the last visible turn and needs sight to reacquire',quest((s,g,tick)=>{
  g.gameplay.yorgle=2;
  s.teleport({x:156.5,y:.03,z:247.5,yaw:-Math.PI/2});g.run.grace=0;
  const d=g.run.dragons[0];
  tick(56);tick(144,{forward:true,run:true});s.yaw=0;
  tick(80,{forward:true,run:true});
  const last=intent(d).last;
  assert.ok(last.z>242&&s.position.z<241);
  tick(68,{forward:true,run:true});
  assert.equal(intent(d).last,last);assert.ok(d.x>159&&!fighting(d));
  tick(115);assert.ok(fighting(d));assert.ok(intent(d).last.z<235);
}));

test('every staircase protects both landings and the Black stair breaks pursuit',quest((s,g,tick,open)=>{
  for(const stair of s.geometry.stairs)for(const p of [stair.upperEntry,stair.lowerEntry])assert.ok(sanctuary(s,p));
  open('G-B');s.teleport({x:90.5,y:.03,z:119.5,yaw:0});g.run.grace=0;
  const d=g.run.dragons[2];
  tick(61);tick(246,{forward:true,run:true});
  assert.ok(fighting(d));
  tick(148,{forward:true,run:true});
  assert.ok(s.position.y<-5&&!fighting(d)&&!nearStairs(s,d,2));
  assert.ok(g.events.some(e=>e.sound==='retreat'));assert.equal(intent(d).until,0);
  s.yaw=Math.PI;tick(133,{forward:true,run:true});
  assert.equal(g.run.health,3);assert.ok(s.position.y>-.2&&d.z>105);
}));

test('the chalice calls once while packed or selected, respects the toggle and never revives a dragon',quest((s,g,tick,open,reload)=>{
  const roles=()=>g.run.dragons.map((_,i)=>roleFor(g,i));
  const calls=()=>g.events.filter(e=>e.sound==='hunt');
  const slain={health:0,state:'slain',duration:1.42,time:0};
  Object.assign(g.run.dragons[2],slain);
  g.gameplay.chaliceHunt=false;g.giveItem('chalice');tick(1);
  assert.deepEqual(roles(),[0,1,2]);assert.equal(calls().length,0);
  g.gameplay.chaliceHunt=true;g.giveItem('sword');tick(2);
  assert.equal(g.items.chalice.state,'packed');assert.deepEqual(roles(),[1,2,3]);
  assert.equal(calls()[0].source,g.run.dragons[1]);
  g.cycleSlot(1);tick(3);assert.equal(calls().length,1);
  reload();tick(1);assert.equal(calls().length,0);
  g.drop();tick(2);assert.deepEqual(roles(),[0,1,2]);
  for(const d of g.run.dragons)Object.assign(d,slain);
  g.giveItem('chalice');tick(20);assert.equal(calls().length,0);
  assert.ok(g.run.dragons.every(d=>d.state==='slain'));
  g.use({box:s.geometry.boxes.find(b=>b.id==='home-pedestal')});tick(1);
  assert.ok(g.won&&!g.run.hunting);
}));

test('a dropped cup briefly draws a nearby dragon to the drop, not the hidden player',quest((s,g,tick)=>{
  s.teleport({x:164.5,y:.03,z:247.5,yaw:Math.PI/2});g.run.grace=0;
  g.giveItem('chalice');tick(2);g.drop();
  const {x,z}=g.items.chalice.position;
  s.teleport({x:171.5,y:.03,z:239,yaw:0});
  const [guard,patrol,hunter]=g.run.dragons,start=guard.x;
  tick(81);
  assert.ok(!g.run.hunting&&intent(guard).dropped&&guard.x>start+3);
  assert.deepEqual(intent(guard).last,{x,z});
  assert.ok(!intent(patrol).dropped&&!intent(hunter).dropped);
  tick(82);assert.ok(!intent(guard).dropped&&!fighting(guard));
}));

test('a captured carrier keeps the belt locally on Brave while Gentle returns home',quest((s,g,tick,open,reload)=>{
  for(const mode of ['brave','story']){
    g.newAdventure(1,mode);open('G-W');
    const foot=g.ladderPath('L-01')[0];
    s.teleport({...foot,yaw:-Math.PI/2});g.giveItem('ladder');g.deploy('L-01');
    g.giveItem('chalice');g.giveItem('sword');
    s.teleport({x:166,y:-5.17,z:354.5});g.run.grace=0;g.run.health=1;
    for(let j=0;j<300&&!g.run.caught;j++)tick(1);
    assert.ok(g.run.caught);reload();tick(98);
    assert.equal(g.run.captures,1);assert.ok(g.run.grace>4&&g.gates['G-W']);
    assert.equal(g.ladder.wallId,'L-01');assert.ok(g.has('chalice'));
    if(mode==='brave'){
      assert.ok(s.position.y<-5&&s.grounded);assert.equal(g.held.id,'sword');
    }else{
      assert.ok(Math.abs(s.position.x-START.x)<.1);assert.equal(g.items.sword.state,'loose');
    }
    reload();
  }
}));

test('puddles have real lower floors, a roof and a periodic splash, and each star adds reach',quest((s,g,tick)=>{
  for(const pool of springs){
    const {x,z,height,period}=pool;
    assert.equal(s.supportHeight(x,z,-5),-5.2);
    assert.ok(s.canRestore({x,y:-5.17,z,yaw:0,pitch:0}));
    assert.ok(s.geometry.boxes.some(b=>b.roof&&Math.abs(b.y+5.2-height)<.01&&x>=b.x&&x<=b.x+b.w&&z>=b.z&&z<=b.z+b.d),'missing ceiling at '+x+','+z);
    const hit=5*period-pool.offset;
    assert.ok(dripAge(pool,hit-.01)>period-.02&&dripAge(pool,hit+.01)<.02);
  }
  assert.equal(reachFor(g.run),13);
  for(const [i,star] of STARS.entries()){
    s.teleport({...star,y:-5.17});tick(2);assert.equal(reachFor(g.run),16+i*3);
  }
}));
