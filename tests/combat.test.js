import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildWorld} from '../src/modern/world.js';
import {createSimulation} from '../src/modern/simulation.js';
import {DENS,MODES,hearts,inReach,dragonHealth,canParry,recoveryLabel} from '../src/modern/encounters.js';
import {preferences} from '../src/modern/temperament.js';
import {savePosition,readSave,restoreSave} from '../src/modern/storage.js';
import {START} from '../src/modern/quests.js';

const map=JSON.parse(readFileSync(new URL('../documentation/deliverables/adventure-map.json',import.meta.url)));
const battle=fn=>async()=>{
  const s=await createSimulation(buildWorld(map)),g=s.game;
  const start=(i=0,mode='adventure',distance=3.1)=>{
    g.newAdventure('1',mode);
    const d=g.run.dragons[i];
    s.teleport({x:d.x+distance,y:d.y+.03,z:d.z,yaw:Math.PI/2});
    g.giveItem('sword');g.run.grace=0;
    return d;
  };
  const walk=(n,input={})=>{for(let i=0;i<n;i++)s.step(input);};
  const until=(fn,n=360)=>{
    for(let i=0;i<n&&!fn();i++)s.step({});
    assert.ok(fn(),'Timed out waiting for '+fn);
  };
  const reload=()=>{
    const store={getItem(){return this.data;},setItem(k,v){this.data=v;}};
    assert.ok(savePosition(store,s));
    const snapshot=g.snapshot();
    assert.ok(restoreSave(s,readSave(store,s)));
    assert.deepEqual(g.snapshot(),snapshot);
  };
  try{await fn({s,g,start,walk,until,reload});}finally{s.dispose();}
};

test('every practice approach reaches parry distance without walking forward',battle(({s,g,start,walk,until})=>{
  for(const mode of Object.keys(MODES))for(const [i,den] of DENS.entries()){
    const d=start(i,mode,7.5);
    until(()=>canParry(d));
    assert.ok(inReach(s,d,den));
    walk(13);g.strike();walk(10);
    assert.equal(d.impact,'parry');assert.equal(g.run.health,hearts(mode));
  }
}));

test('a single swing cannot repeat, a guarded follow-up bounces and a bite only costs one heart',battle(({s,g,start,walk,until,reload})=>{
  const d=start();
  g.strike();walk(10);
  assert.equal(d.health,3);assert.equal(d.state,'recoil');
  g.strike();walk(12);
  assert.equal(g.events.filter(e=>e.sound==='slash').length,1);
  assert.equal(d.health,3);
  until(()=>d.state==='windup');
  s.yaw=Math.atan2(s.position.x-d.x,s.position.z-d.z);
  walk(8,{forward:true});
  g.strike();walk(12);assert.equal(d.impact,'guard');assert.equal(d.health,3);
  until(()=>g.run.hurt>0);assert.equal(g.run.health,2);assert.equal(g.run.captures,0);
  reload();walk(40);
  assert.equal(g.run.health,2);assert.equal(g.run.dragons[0].health,3);
  assert.equal(g.events.filter(e=>e.sound==='hurt').length,0);
}));

test('no recovery under attack, safe retreat restores hearts and missing a slash costs no health',battle(({s,g,start,walk,until})=>{
  start();until(()=>g.run.health===2);
  walk(60);assert.equal(g.run.health,2);
  s.yaw=-Math.PI/2;walk(240,{forward:true,run:true});
  assert.ok(!g.run.caught);assert.equal(g.run.health,2);
  s.teleport(START);
  // Yorgle can still be pursuing for a few steps as we reach the forecourt.
  until(()=>g.run.restTicks===1);
  walk(1198);assert.equal(g.run.health,2);
  walk(1);assert.equal(g.run.health,3);
  assert.equal(g.events.filter(e=>e.sound==='mend').length,1);
  g.strike();walk(36);assert.equal(g.run.health,3);
}));

test('each missing heart takes 20 seconds by default, including the third on Gentle',battle(({s,g,start,walk,until,reload})=>{
  start(0,'story');until(()=>g.run.health===1,1500);
  assert.equal(g.run.restTicks,0);
  s.teleport(START);
  for(let i=1;i<=3;i++){
    assert.equal(recoveryLabel(g),'Next heart in 20s');
    walk(900);
    if(i===1)reload();
    assert.equal(recoveryLabel(g),'Next heart in 5s');
    walk(299);assert.equal(g.run.health,i);
    walk(1);assert.equal(g.run.health,i+1);
  }
  assert.equal(g.run.captures,0);
}));

test('combat interrupts recovery, slider changes preserve safe time and zero heals only after combat',battle(({s,g,start,walk,until})=>{
  const d=start();g.gameplay=preferences({heartSeconds:240});
  until(()=>g.run.health===2);s.teleport(START);walk(180);
  assert.equal(recoveryLabel(g),'Next heart in 237s');
  g.gameplay.heartSeconds=5;
  assert.equal(recoveryLabel(g),'Next heart in 2s');
  s.teleport({x:d.x+3,y:d.y+.03,z:d.z,yaw:Math.PI/2});
  walk(1);assert.equal(g.run.restTicks,0);
  g.gameplay.heartSeconds=0;until(()=>g.run.health===1,900);
  walk(8);assert.equal(g.run.health,1);
  s.teleport(START);walk(1);assert.equal(g.run.health,3);
  assert.equal(g.events.filter(e=>e.sound==='mend').length,1);
}));

test('240 seconds per heart survives save and reload, old countdown saves upgrade safely',battle(({s,g,start,walk,reload})=>{
  start();s.teleport(START);g.gameplay=preferences({heartSeconds:240});
  const old=g.snapshot();delete old.run.restTicks;old.run.rest=1.4;old.run.health=2;
  assert.ok(g.restore(old));assert.equal(g.run.health,2);
  assert.equal(recoveryLabel(g),'Next heart in 240s');
  walk(3000);reload();assert.equal(recoveryLabel(g),'Next heart in 190s');
  walk(11399);assert.equal(g.run.health,2);
  walk(1);assert.equal(g.run.health,3);
}));

test('a stomp is a single ground impact, avoided by jumping or leaving the radius',battle(({s,g,start,until,walk})=>{
  for(const response of ['stand','jump','retreat']){
    const d=start();d.turn=1;
    until(()=>d.state==='rear');
    if(response==='retreat')walk(35,{back:true});
    until(()=>d.time<.27);
    s.step({jump:response==='jump'});
    walk(45);
    assert.equal(g.run.health,response==='stand'?2:3);
    assert.equal(d.state,response==='stand'?'recover':'exposed');
    assert.equal(g.events.filter(e=>e.sound==='stomp').length,1);
  }
}));

test('a committed bite cannot track a dodge, and a counter does double damage',battle(({s,g,start,until,walk,reload})=>{
  const d=start(),yaw=d.yaw;
  until(()=>d.state==='windup');
  walk(25,{right:true});assert.equal(d.yaw,yaw);
  until(()=>d.state==='exposed');assert.equal(g.run.health,3);
  s.yaw=Math.atan2(s.position.x-d.x,s.position.z-d.z);
  g.strike();walk(11);
  assert.equal(d.health,2);assert.equal(d.impact,'counter');
  const side=g.run.swingSide;
  reload();walk(25);g.strike();
  assert.equal(g.run.swingSide,-side);
  walk(21);assert.equal(g.run.dragons[0].health,2);
}));

test('every guardian can be beaten by footwork on every challenge and stays passable after reload',battle(({s,g,start,walk,reload})=>{
  for(const mode of Object.keys(MODES))for(const [i,den] of DENS.entries()){
    const d=start(i,mode,4.8),r=g.run;
    assert.equal(d.health,dragonHealth(den,mode));
    let attacks=0,side='right';
    for(let n=0;n<1250&&d.health>0&&!r.caught;n++){
      const p=s.position,dist=Math.hypot(p.x-d.x,p.z-d.z);
      s.yaw=Math.atan2(p.x-d.x,p.z-d.z);
      const input={};
      if(d.state==='windup'||d.state==='bite'){
        const across=(p.x-d.x)*Math.cos(d.yaw)-(p.z-d.z)*Math.sin(d.yaw);
        if(d.state==='windup'&&d.time===d.duration)side=across>0?'left':'right';
        if(Math.abs(across)<1.34)input[side]=true;
      }else if(d.state==='rear')input.jump=d.time<.28&&d.time>.22;
      else if(d.state==='exposed'){
        input.forward=dist>2.95;
        if(!r.thrust&&inReach(s,d,den)){g.strike();attacks++;}
      }else input.forward=dist>3.5;
      s.step(input);
    }
    assert.equal(d.state,'slain',mode+' '+den.name);
    assert.ok(attacks>=2);
    assert.equal(r.health,hearts(mode));assert.equal(r.captures,0);
    walk(100);assert.equal(d.time,0);
    reload();
    const body=g.run.dragons[i];
    assert.equal(body.state,'slain');assert.equal(body.health,0);
    s.teleport({x:body.x+3,y:body.y+.03,z:body.z,yaw:Math.PI/2});
    walk(75,{forward:true,run:true});
    assert.ok(s.position.x<body.x-3,mode+' '+den.name+' blocks the path');
    assert.equal(g.run.dragons[i].state,'slain');
  }
}));

test('legacy checkpoints retain defeated dragons, invalid health or combat timers never load',battle(({g,start})=>{
  start();
  const old=g.snapshot();
  for(const key of ['health','restTicks','hurt','hitYaw','connected','swingSide'])delete old.run[key];
  for(const d of old.run.dragons)for(const key of ['health','flash','guarded','impact','turn','shock'])delete d[key];
  Object.assign(old.run.dragons[0],{state:'slain',duration:1.25,time:0});
  assert.ok(g.restore(old));assert.equal(g.run.health,3);assert.equal(g.run.dragons[0].health,0);
  assert.equal(g.run.dragons[1].health,5);assert.ok(g.validSnapshot(g.snapshot()));
  assert.equal(old.run.health,undefined);
  for(const invalid of [{health:-1},{health:1.2},{health:4},{health:0},{hurt:8},{rest:'6'},{restTicks:-1},{restTicks:14401},{restTicks:.1},{hitYaw:NaN},{connected:2}]){
    const snap=g.snapshot();Object.assign(snap.run,invalid);
    assert.equal(g.validSnapshot(snap),false);
  }
  for(const invalid of [{health:99},{health:0},{turn:-2},{shock:10},{flash:Infinity},{impact:'x'}]){
    const snap=g.snapshot();Object.assign(snap.run.dragons[1],invalid);
    assert.equal(g.validSnapshot(snap),false);
  }
}));
