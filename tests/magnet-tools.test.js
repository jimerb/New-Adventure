import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildWorld,ENTRIES} from '../src/modern/world.js';
import {createSimulation} from '../src/modern/simulation.js';
import {compassHeading} from '../src/modern/compass.js';
import {savePosition,readSave,restoreSave} from '../src/modern/storage.js';
const source=JSON.parse(readFileSync(new URL('../documentation/deliverables/adventure-map.json',import.meta.url)));
const withSim=fn=>async()=>{const s=await createSimulation(buildWorld(source));try{await fn(s);}finally{s.dispose();}};
const tick=(s,n)=>{for(let i=0;i<n;i++)s.step({});};
const store=()=>({data:null,getItem(){return this.data;},setItem(k,v){this.data=v;}});
function holdMagnet(s,p={...ENTRIES.ladder,x:79.5,z:197.5}){s.teleport(p);assert.match(s.game.giveItem('magnet'),/Moved/);}
test('held magnet animates loose objects over a half wall without intersecting it',withSim(s=>{
  holdMagnet(s);tick(s,1);assert.ok(s.game.magnet.flight);
  const item=s.game.items[s.game.magnet.flight.id],original={...item.position};
  let high=0,previous=s.game.itemPosition(item.id);
  for(let i=0;i<240&&s.game.magnet.flight;i++){
    s.step({});const p=s.game.itemPosition(item.id);high=Math.max(high,p.y);
    assert.ok(s.canOccupy({...p,y:p.y+.035},.28,.95),'Object overlaps masonry');
    assert.ok(Math.hypot(p.x-previous.x,p.y-previous.y,p.z-previous.z)<.12,'Animation jumped');previous=p;
  }
  assert.ok(high>1.8);assert.notDeepEqual(item.position,original);assert.ok(item.position.x<81);assert.equal(item.position.y,0);
  assert.ok(s.game.validSnapshot(s.game.snapshot()));assert.equal(s.game.held.id,'magnet');
}));
test('magnet pulls every loose object type on open floor, but ignores objects behind the viewer',withSim(s=>{
  for(const id of ['ladder','sword','yellow-key','white-key','black-key','chalice','magic-dot']){
    s.game.reset();holdMagnet(s,{x:191,y:.03,z:247.5,yaw:-Math.PI/2,pitch:0});
    // The wider court exposes another loose item to the west. Isolate the target.
    s.game.items['white-key'].position={x:171.5,y:0,z:235.5};
    const item=s.game.items[id];item.position={x:197,y:0,z:247.5};s.yaw=Math.PI/2;tick(s,20);assert.equal(s.game.magnet.flight,null,id);
    s.yaw=-Math.PI/2;tick(s,150);assert.ok(item.position.x<193,id);assert.equal(item.state,'loose');
  }
}));
test('full walls, closed gates, the secret seal and low ceilings reject magnetic routes',withSim(s=>{
  holdMagnet(s);
  const item={id:'sword',position:{x:83.5,y:0,z:197.5}},end={x:79.5,y:0,z:197.5};
  assert.ok(s.game.magnet.plan(item,end));
  s.geometry.boxes.push({id:'temporary-ceiling',x:79,z:196,w:6,d:3,y:2.5,height:.3,roof:true});
  assert.equal(s.game.magnet.plan(item,end),null);s.geometry.boxes.pop();
  for(const b of s.geometry.boxes.filter(b=>b.dynamic)){
    const a=b.w>b.d?{x:b.x+b.w/2,y:b.y,z:b.z-2}:{x:b.x-2,y:b.y,z:b.z+b.d/2};
    const end=b.w>b.d?{x:a.x,y:b.y,z:b.z+b.d+2}:{x:b.x+b.w+2,y:b.y,z:a.z};
    assert.equal(s.game.magnet.plan({id:'sword',position:a},end),null,b.id);
    if(b.id==='G-Y'){s.game.gates[b.id]=true;s.setGate(b.id,true);assert.ok(s.game.magnet.plan({id:'sword',position:a},end));}
  }
  const wall=s.geometry.boxes.find(b=>b.kind==='L');wall.kind='F';
  const a={x:wall.x-.65,y:wall.y,z:wall.z+wall.d/2},b={x:wall.x+wall.w+.65,y:wall.y,z:a.z};
  assert.equal(s.game.magnet.plan({id:'sword',position:a},b),null,'Full walls are never treated as low dividers');
}));
test('interrupted magnetic flight returns safely and reload never saves an airborne item',withSim(s=>{
  holdMagnet(s,{x:191,y:.03,z:247.5,yaw:-Math.PI/2,pitch:0});s.game.items.sword.position={x:197,y:0,z:247.5};tick(s,35);const f=s.game.magnet.flight;assert.ok(f);const id=f.id,original={...s.game.items[id].position};
  const storage=store();assert.ok(savePosition(storage,s));const save=readSave(storage,s);assert.ok(save);assert.deepEqual(save.game.items[id].position,original);
  assert.match(s.game.drop(),/Put down/);tick(s,80);assert.equal(s.game.magnet.flight,null);assert.deepEqual(s.game.items[id].position,original);
  assert.ok(restoreSave(s,save));assert.equal(s.game.magnet.flight,null);assert.equal(s.game.held.id,'magnet');assert.deepEqual(s.game.items[id].position,original);
}));
test('give item relocates a deployed ladder, drops the old item, and preserves unique ownership across reload',withSim(s=>{
  s.game.multiCarry=false;
  s.teleport(ENTRIES.ladder);s.game.giveItem('ladder');s.game.deploy('L-02');assert.equal(s.game.ladder.state,'deployed');
  s.teleport(ENTRIES.approach);s.game.giveItem('sword');assert.match(s.game.giveItem('ladder'),/Moved/);
  assert.equal(s.game.ladder.state,'held');assert.equal(s.game.ladder.wallId,undefined);assert.equal(s.game.items.sword.state,'loose');
  assert.equal(Object.keys(s.game.items).length,8);assert.ok(s.game.validSnapshot(s.game.snapshot()));
  const storage=store();assert.ok(savePosition(storage,s));const save=readSave(storage,s);s.game.reset();assert.ok(restoreSave(s,save));assert.equal(s.game.held.id,'ladder');
}));
test('magnet works underground and never uproots seated keys, returned chalice or deployed ladder',withSim(s=>{
  holdMagnet(s,{x:208.5,y:-5.17,z:272.5,yaw:Math.PI,pitch:0});
  s.game.items.sword.position={x:208.5,y:-5.2,z:275.5};tick(s,100);
  assert.ok(s.game.items.sword.position.z<275);assert.equal(s.game.items.sword.position.y,-5.2);
  s.game.items['yellow-key']={id:'yellow-key',state:'seated',gateId:'G-Y'};s.game.gates['G-Y']=true;s.setGate('G-Y',true);
  s.game.items.chalice={id:'chalice',state:'returned'};s.game.won=true;
  s.game.items.ladder={id:'ladder',state:'deployed',wallId:'L-02'};
  const before=s.game.snapshot();s.teleport({...ENTRIES.ladder,yaw:-Math.PI/2});tick(s,120);
  for(const id of ['ladder','yellow-key','chalice'])assert.deepEqual(s.game.items[id],before.items[id]);
  assert.ok(s.game.validSnapshot(s.game.snapshot()));
}));
test('give item retrieves used keys without closing gates and resets returned chalice for another test',withSim(s=>{
  s.game.giveItem('yellow-key');const gate=s.geometry.boxes.find(b=>b.id==='G-Y');s.game.use({box:gate});
  assert.match(s.game.giveItem('yellow-key'),/Moved/);assert.ok(s.game.gates['G-Y']);assert.ok(s.game.validSnapshot(s.game.snapshot()));
  const storage=store();assert.ok(savePosition(storage,s));const save=readSave(storage,s);s.game.reset();assert.ok(restoreSave(s,save));assert.equal(s.game.held.id,'yellow-key');assert.ok(s.game.gates['G-Y']);
  s.game.giveItem('chalice');s.game.use({box:s.geometry.boxes.find(b=>b.id==='home-pedestal')});assert.ok(s.game.won);
  s.game.giveItem('chalice');assert.equal(s.game.won,false);assert.equal(s.game.held.id,'chalice');assert.ok(s.game.validSnapshot(s.game.snapshot()));
}));
test('give item refuses occupied climbs and does not lose the held object when no drop fits',withSim(s=>{
  s.game.multiCarry=false;
  s.teleport(ENTRIES.ladder);s.game.giveItem('ladder');s.game.deploy('L-02');s.game.startClimb();
  const snapshot=s.game.snapshot();assert.match(s.game.giveItem('sword'),/Finish/);assert.deepEqual(s.game.snapshot(),snapshot);
  s.teleport(ENTRIES.approach);s.game.giveItem('sword');const before=s.game.snapshot();
  const find=s.game.landingSpots;s.game.landingSpots=()=>[];assert.match(s.game.giveItem('magnet'),/No clear floor/);assert.deepEqual(s.game.snapshot(),before);s.game.landingSpots=find;
}));
test('compass agrees with map axes at cardinal headings and after full turns',()=>{
  for(const [yaw,direction] of [[0,'N'],[-Math.PI/2,'E'],[Math.PI,'S'],[Math.PI/2,'W'],[-Math.PI*2,'N']])assert.equal(compassHeading(yaw).direction,direction);
});
