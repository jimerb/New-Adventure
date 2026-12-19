import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildWorld,ENTRIES} from '../src/modern/world.js';
import {createSimulation} from '../src/modern/simulation.js';
import {readSettings,readSave,savePosition,restoreSave} from '../src/modern/storage.js';
import {wheelStep} from '../src/modern/belt.js';
import {objective} from '../src/modern/quests.js';
import {buttons} from '../src/modern/gamepad.js';

const map=JSON.parse(readFileSync(new URL('../documentation/deliverables/adventure-map.json',import.meta.url)));
const scenario=fn=>async()=>{
  const s=await createSimulation(buildWorld(map)),g=s.game;
  const store={getItem(){return this.data;},setItem(k,v){this.data=v;}};
  const reload=()=>{
    assert.ok(savePosition(store,s));
    const save=readSave(store,s);
    g.reset();
    assert.ok(restoreSave(s,save));
  };
  try{g.newAdventure('1');await fn(g,s,reload);}finally{s.dispose();}
};

test('four slots default on for new and old players, with a remembered opt-out',()=>{
  for(const data of [null,'{}','{"multiCarry":true}','{"castleSigns":false}','bad'])
    assert.equal(readSettings({getItem:()=>data}).multiCarry,true);
  assert.equal(readSettings({getItem:()=>'{"multiCarry":false}'}).multiCarry,false);
  assert.equal(buttons[14][0],'PreviousItem');
  assert.equal(buttons[15][0],'NextItem');
  const step=wheelStep();
  const scroll=(deltaY,timeStamp,deltaMode=0)=>step({deltaY,timeStamp,deltaMode});
  assert.deepEqual([scroll(100,100),scroll(-100,104),scroll(3,110,1)],[1,-1,1]);
  assert.deepEqual([scroll(12,330),scroll(13,339),scroll(14,352),scroll(32,370)],[0,0,1,0]);
});

test('walk-up pickups, stable numbers, skipping gaps, full belt swap and reload',scenario((g,s,reload)=>{
  s.teleport({x:171.5,y:.03,z:242.7,yaw:0});
  assert.match(g.pickup('sword'),/Carrying/);
  s.teleport({x:177.5,y:.03,z:247.5,yaw:-Math.PI/2});
  assert.doesNotMatch(g.pickup('yellow-key'),/dropped/);
  assert.equal(g.items.sword.state,'packed');
  g.giveItem('ladder');g.giveItem('chalice');
  assert.ok(g.selectSlot(1));assert.equal(g.held.id,'sword');
  assert.equal(objective(g).id,'G-Y');
  reload();assert.deepEqual(g.slots,['sword','yellow-key','ladder','chalice']);
  assert.equal(g.held.id,'sword');
  assert.match(g.giveItem('magnet'),/Sword dropped/);
  assert.ok(g.items.sword.position);
  g.selectSlot(3);g.drop();
  assert.equal(g.held.id,'chalice');assert.equal(g.selectSlot(3),false);
  g.cycleSlot(-1);assert.equal(g.held.id,'yellow-key');
  g.cycleSlot(-1);g.cycleSlot(-1);assert.equal(g.held.id,'chalice');
  g.giveItem('magnet');assert.deepEqual(g.slots,['magnet','yellow-key',null,'chalice']);
  g.giveItem('white-key');assert.equal(g.held.slot,3);
  const before=g.snapshot();g.landingSpots=()=>[];
  assert.match(g.giveItem('black-key'),/No clear/);assert.deepEqual(g.snapshot(),before);
}));

test('keys, Dot and pedestal work from packed slots without disarming the sword',scenario((g,s,reload)=>{
  for(const id of ['yellow-key','magic-dot','chalice','sword'])g.giveItem(id);
  const use=id=>g.use({box:s.geometry.boxes.find(b=>b.id===id)});
  use('G-Y');assert.equal(g.items['yellow-key'].state,'seated');assert.equal(g.held.id,'sword');
  g.giveItem('yellow-key');g.selectSlot(4);reload();
  assert.equal(g.held.id,'sword');assert.ok(g.gates['G-Y']);
  use('S-DOT');assert.ok(g.gates['S-DOT']);assert.equal(g.items['magic-dot'].state,'packed');
  use('home-pedestal');assert.ok(g.won);reload();assert.ok(g.won);
  assert.equal(g.items.chalice.state,'returned');assert.equal(g.held.id,'sword');
}));

test('a deployed ladder leaves the hand free and can be recovered with the sword',scenario((g,s,reload)=>{
  s.teleport(ENTRIES.ladder);
  g.giveItem('sword');g.giveItem('ladder');assert.match(g.deploy('L-02'),/deployed/);
  assert.equal(g.held.id,'sword');assert.doesNotMatch(g.recoveryHint(),/drop/);
  assert.match(g.recover(),/recovered/);
  assert.deepEqual(g.slots,['sword','ladder',null,null]);
  assert.match(g.deploy('L-02'),/deployed/);g.giveItem('chalice');
  g.startClimb();assert.ok(g.climb);assert.equal(g.selectSlot(1),false);
  reload();assert.equal(g.held.id,'chalice');assert.equal(g.ladder.state,'deployed');
}));

test('switching to single carry preserves extras without refilling their slots',scenario((g,s,reload)=>{
  g.giveItem('sword');g.giveItem('chalice');g.multiCarry=false;
  reload();assert.equal(g.multiCarry,false);
  g.giveItem('magnet');assert.equal(g.items.chalice.state,'loose');assert.equal(g.items.sword.state,'packed');
  g.drop();assert.equal(g.held.id,'sword');
  g.giveItem('ladder');assert.equal(g.items.sword.state,'loose');
  assert.deepEqual(g.slots,['ladder',null,null,null]);
}));

test('single-item checkpoints upgrade and inconsistent slot ownership is rejected',scenario(g=>{
  g.giveItem('sword');const legacy=g.snapshot();delete legacy.items.sword.slot;
  assert.ok(g.restore(legacy));assert.equal(g.slots[0],'sword');
  g.giveItem('ladder');assert.ok(g.validSnapshot(g.snapshot()));
  for(const change of [i=>i.sword.slot=2,i=>i.sword.slot=0,i=>i.ladder.slot=5,
    i=>i.ladder.slot=1.5,i=>i.magnet.slot=4,i=>i.ladder.state='packed',i=>i.sword.state='held']){
    const snap=g.snapshot();change(snap.items);assert.equal(g.validSnapshot(snap),false);
  }
}));

test('capture drops only the selected item and keeps packed gear through reload',scenario((g,s,reload)=>{
  g.giveItem('sword');g.giveItem('yellow-key');g.giveItem('ladder');
  s.teleport({x:149,y:.03,z:247.5,yaw:Math.PI/2});g.run.grace=0;g.run.health=1;
  for(let i=0;i<240&&!g.run.caught;i++)s.step({});
  assert.ok(g.run.caught);assert.equal(g.cycleSlot(1),false);
  for(let i=0;i<120;i++)s.step({});
  reload();assert.equal(g.ladder.state,'loose');assert.deepEqual(g.slots,['sword','yellow-key',null,null]);
  assert.equal(g.held.id,'sword');
}));
