import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildWorld,ENTRIES} from '../src/modern/world.js';
import {createSimulation} from '../src/modern/simulation.js';
import {savePosition,readSave,restoreSave,SAVE_KEY} from '../src/modern/storage.js';
const map=JSON.parse(readFileSync(new URL('../documentation/deliverables/adventure-map.json',import.meta.url)));
const withSim=fn=>async()=>{const sim=await createSimulation(buildWorld(map));try{await fn(sim);}finally{sim.dispose();}};
const tick=(s,n,input={})=>{for(let i=0;i<n;i++)s.step(input);};
const aim=(s,p)=>{const o={...s.position,y:s.position.y+1.65},d=Math.hypot(p.x-o.x,p.y-o.y,p.z-o.z);return s.game.target(o,{x:(p.x-o.x)/d,y:(p.y-o.y)/d,z:(p.z-o.z)/d});};
const useItem=(s,id)=>s.game.use(aim(s,{...s.game.items[id].position,y:.24}));
const deploy=(s)=>{s.teleport(ENTRIES.ladder);useItem(s,'ladder');const t=aim(s,{x:81,y:1.2,z:197.5});assert.equal(t.id,'L-02');s.game.use(t);assert.equal(s.game.ladder.state,'deployed');};
const cross=(s)=>{s.game.startClimb();assert.ok(s.game.climb);for(let i=0;i<650&&s.game.climb;i++)s.step({forward:true});assert.equal(s.game.climb,null,JSON.stringify(s.position));tick(s,10);};
const storage=()=>{const data=new Map();return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};};

test('shorter road keeps yellow rooms intact and migrates previous player and item positions',withSim(s=>{
  const hall=s.geometry.rooms.find(r=>r.id==='Y12');assert.equal(hall.x,151);assert.equal(hall.w,40);
  const gate=s.geometry.boxes.find(b=>b.id==='G-Y');assert.equal(gate.x+gate.w/2,171.5);
  s.teleport(ENTRIES.approach);const store=storage();assert.ok(savePosition(store,s));
  const original=readSave(store,s),legacy=structuredClone(original);
  legacy.layoutRevision='surface-audit-10';legacy.player.x+=34;
  for(const item of Object.values(legacy.game.items))if(item.position?.x>=151)item.position.x+=item.position.y< -1?62:34;
  store.setItem(SAVE_KEY,JSON.stringify(legacy));const migrated=readSave(store,s);
  assert.ok(migrated);assert.deepEqual(migrated.player,original.player);assert.deepEqual(migrated.game,original.game);
  assert.ok(restoreSave(s,migrated));assert.ok(s.grounded);
}));

test('W alone walks onto deployed ladders and crosses from both sides without penetrating masonry',withSim(s=>{
  for(const wall of s.geometry.boxes.filter(b=>b.kind==='L'))for(const side of [0,3]) {
    s.game.reset();s.teleport(ENTRIES.ladder);useItem(s,'ladder');const path=s.game.ladderPath(wall.id);
    const sign=side===0?1:-1,foot=path[side];
    s.teleport({...foot,x:foot.x-sign*.7,yaw:side===0?-Math.PI/2:Math.PI/2});
    assert.match(s.game.deploy(wall.id),/deployed/);
    let rose=false,finished=false;
    for(let i=0;i<650;i++){
      s.step({forward:true});rose ||= s.position.y>foot.y+1;
      assert.ok(s.canOccupy(s.position),`Body entered masonry at ${wall.id}: ${JSON.stringify(s.position)}`);
      if(rose&&!s.game.climb){finished=true;break;}
    }
    assert.ok(finished,`${wall.id} side ${side} did not cross using W alone`);
    assert.ok(Math.abs(s.position.x-path[side===0?3:0].x)<.04);
  }
}));

test('walking into an undeployed wall stays solid and walking away does not mount a ladder',withSim(s=>{
  s.teleport(ENTRIES.ladder);tick(s,120,{forward:true});assert.equal(s.game.climb,null);assert.ok(s.position.x<81);
  deploy(s);s.teleport({x:80.35,y:.03,z:197.5,yaw:Math.PI/2});tick(s,5,{forward:true});assert.equal(s.game.climb,null);
}));
function walkTo(s,goal) {
  const key=(x,z)=>`${Math.floor(x)},${Math.floor(z)}`,start=key(s.position.x,s.position.z),end=key(goal.x,goal.z);
  const queue=[start],parents=new Map([[start,null]]),clear=new Map();
  for(let index=0;index<queue.length&&!parents.has(end);index++) {
    const [x,z]=queue[index].split(',').map(Number);
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const k=key(x+dx,z+dz);if(parents.has(k))continue;
      if(!clear.has(k))clear.set(k,s.geometry.floorCells.has(k)&&s.canOccupy({x:x+dx+.5,y:.03,z:z+dz+.5}));
      if(clear.get(k)){parents.set(k,queue[index]);queue.push(k);}
    }
  }
  assert.ok(parents.has(end),`No walking route ${start} → ${end}`);
  const path=[];for(let k=end;k!==null;k=parents.get(k)){const [x,z]=k.split(',').map(Number);path.unshift({x:x+.5,z:z+.5});}
  for(const p of [...path,goal]) {
    for(let i=0;i<80&&Math.hypot(s.position.x-p.x,s.position.z-p.z)>.06;i++){
      s.yaw=Math.atan2(s.position.x-p.x,s.position.z-p.z);
      // Sidestep when routing beside the ladder rather than intentionally mounting it.
      const beside=s.game.ladder.state==='deployed'&&s.game.ladderPath(s.game.ladder.wallId).some(q=>Math.hypot(q.x-s.position.x,q.z-s.position.z)<2);
      if(beside){s.yaw+=Math.PI/2;s.step({right:true});}else s.step({forward:true});
    }
    assert.ok(Math.hypot(s.position.x-p.x,s.position.z-p.z)<.1,`Walking snag near ${JSON.stringify(p)}: ${JSON.stringify(s.position)}`);
  }
}

test('complete fixture is completable by walking and ladder traversal without entry jumps',withSim(s=>{
  s.teleport(ENTRIES.ladder);useItem(s,'sword');s.yaw=Math.PI;s.game.drop();
  useItem(s,'ladder');s.game.deploy('L-02');cross(s);useItem(s,'yellow-key');assert.equal(s.game.held.id,'yellow-key');
  cross(s);walkTo(s,{x:171.5,z:230});s.game.use(aim(s,{x:171.5,y:1.2,z:227.5}));assert.ok(s.game.gates['G-Y']);
  walkTo(s,{x:79.5,z:197.5});cross(s);useItem(s,'chalice');assert.equal(s.game.held.id,'chalice');cross(s);
  walkTo(s,{x:171.5,z:198.5});s.game.use(aim(s,{x:171.5,y:.7,z:196.5}));assert.ok(s.game.won);
  walkTo(s,{x:79.5,z:197.5});assert.match(s.game.recover(),/recovered/);assert.equal(s.game.held.id,'ladder');
}));

test('review pickups swap one item, respect blocked sight lines and drop safely',withSim(s=>{
  s.game.multiCarry=false;
  s.teleport(ENTRIES.ladder);useItem(s,'sword');assert.equal(s.game.held.id,'sword');
  assert.match(useItem(s,'ladder'),/Sword dropped/);
  assert.equal(s.game.held.id,'ladder');assert.equal(s.game.items.sword.state,'loose');
  s.game.pickup('yellow-key');assert.equal(s.game.items['yellow-key'].state,'loose');
  s.yaw=Math.PI;assert.match(s.game.drop(),/Put down/);assert.equal(s.game.held,null);
  assert.equal(s.game.validSnapshot(s.game.snapshot()),true);
  s.game.pickup('yellow-key');assert.equal(s.game.items['yellow-key'].state,'loose','wall blocks key pickup');
  assert.match(s.game.pickup('sword'),/Carrying/);s.step({jump:true});assert.match(s.game.drop(),/safe footing/);
}));

test('a failed recovery preserves both items, and Q works facing a deployed ladder',withSim(s=>{
  s.game.multiCarry=false;
  deploy(s);useItem(s,'sword');
  const foot=s.game.ladderPath('L-02')[0],before=s.game.snapshot();
  assert.equal(s.game.held.id,'sword');
  s.teleport(ENTRIES.approach);assert.match(s.game.recover(),/Stand at/);
  assert.deepEqual(s.game.snapshot(),before);
  s.teleport({...foot,yaw:-Math.PI/2});
  const support=s.supportHeight;
  s.supportHeight=()=>null;
  try{assert.match(s.game.recover(),/No clear floor/);}
  finally{s.supportHeight=support;}
  assert.deepEqual(s.game.snapshot(),before);
  assert.match(s.game.drop(),/Put down Sword/);
  assert.equal(s.game.held,null);assert.equal(s.game.ladder.state,'deployed');
  assert.ok(s.game.items.sword.position.x<80);
  assert.ok(s.game.validSnapshot(s.game.snapshot()));
}));

test('ladder circuit: reverse, carry key across, unlock, return and recover from opposite foot',withSim(s=>{
  deploy(s);s.game.startClimb();tick(s,100,{forward:true});assert.ok(s.game.climb);assert.ok(s.position.y>.4);
  const climbing=s.position;assert.match(s.game.recover(),/occupied/);assert.match(s.game.drop(),/secured/);
  tick(s,10,{right:true,jump:true});assert.deepEqual(s.position,climbing,'no wall-top movement');
  tick(s,110,{back:true});assert.equal(s.game.climb,null);tick(s,8);assert.ok(s.position.x<81);
  cross(s);assert.ok(s.position.x>82);useItem(s,'yellow-key');assert.equal(s.game.held.id,'yellow-key');
  cross(s);assert.ok(s.position.x<81);assert.equal(s.game.held.id,'yellow-key');assert.equal(s.game.ladder.state,'deployed');
  s.teleport({...ENTRIES.approach,z:230});const gate=aim(s,{x:171.5,y:1.5,z:227.5});assert.equal(gate.id,'G-Y');
  s.game.use(gate);assert.equal(s.game.items['yellow-key'].state,'seated');assert.equal(s.game.held,null);
  tick(s,130,{forward:true});assert.ok(s.position.z<224,'open gate has no collider');
  s.teleport({x:83,y:.03,z:197.5,yaw:Math.PI/2});assert.match(s.game.recover(),/recovered/);assert.equal(s.game.held.id,'ladder');
  assert.equal(s.game.validSnapshot(s.game.snapshot()),true);
}));

test('locked gate blocks movement and wrong key; chalice requires deliberate placement',withSim(s=>{
  s.teleport({...ENTRIES.approach,z:244});useItem(s,'white-key');assert.equal(s.game.held.id,'white-key');
  tick(s,360,{forward:true});assert.ok(s.position.z>228);const gate=aim(s,{x:171.5,y:1.3,z:227.5});
  s.game.use(gate);assert.equal(s.game.gates['G-Y'],false);
  s.game.reset();s.teleport({x:83,y:.03,z:199.8,yaw:0});useItem(s,'chalice');assert.equal(s.game.held.id,'chalice');
  s.teleport({x:171.5,y:.03,z:198.5,yaw:0});assert.equal(s.game.won,false);
  const pedestal=aim(s,{x:171.5,y:.7,z:196.5});assert.equal(pedestal.id,'home-pedestal');s.game.use(pedestal);
  assert.equal(s.game.won,true);assert.equal(s.game.items.chalice.state,'returned');assert.equal(s.game.held,null);
}));

test('all approved walls pass both-sided climb and recovery, including roof clearance',withSim(s=>{
  for(const wall of s.geometry.boxes.filter(b=>b.kind==='L'))for(const side of [0,3]) {
    s.game.reset();s.teleport(ENTRIES.ladder);useItem(s,'ladder');const path=s.game.ladderPath(wall.id);
    s.teleport({...path[side],yaw:side===0?-Math.PI/2:Math.PI/2});
    assert.match(s.game.deploy(wall.id),/deployed/,wall.id);cross(s);
    const goal=path[side===0?3:0];assert.ok(Math.hypot(s.position.x-goal.x,s.position.z-goal.z)<.03,wall.id);
    assert.match(s.game.recover(),/recovered/,wall.id);
  }
}));

test('ladder rejects full walls, occupied landings and insufficient ceiling clearance',withSim(s=>{
  s.teleport(ENTRIES.ladder);useItem(s,'ladder');assert.match(s.game.deploy('G-Y'),/approved/);
  const item=s.game.items.sword;item.position={x:79.35,y:0,z:197.5};assert.match(s.game.deploy('L-02'),/loose items/);
  item.position={x:79,y:0,z:198.6};s.geometry.boxes.push({id:'test-low-ceiling',x:79,z:196,w:6,d:3,y:3.3,height:.3,roof:true});
  assert.match(s.game.deploy('L-02'),/clear/);assert.equal(s.game.held.id,'ladder');
}));

test('save/load preserves carrying, deployed ladder, interrupted climb, seated key and returned chalice',withSim(s=>{
  const store=storage();deploy(s);cross(s);useItem(s,'yellow-key');s.game.startClimb();tick(s,110,{forward:true});
  assert.ok(s.game.climb);assert.ok(savePosition(store,s));const save=readSave(store,s);assert.ok(save);
  assert.ok(save.player.x>82,'interrupted return climb restarts at east foot');
  s.game.reset();assert.ok(restoreSave(s,save));assert.equal(s.game.climb,null);assert.equal(s.game.held.id,'yellow-key');assert.equal(s.game.ladder.state,'deployed');
  cross(s);s.teleport({...ENTRIES.approach,z:230});s.game.use(aim(s,{x:171.5,y:1.2,z:227.5}));
  s.teleport({x:83,y:.03,z:199.8,yaw:0});useItem(s,'chalice');s.teleport({x:171.5,y:.03,z:198.5,yaw:0});s.game.use(aim(s,{x:171.5,y:.7,z:196.5}));
  assert.ok(savePosition(store,s));const won=readSave(store,s);assert.ok(won);s.game.reset();assert.ok(restoreSave(s,won));assert.equal(s.game.won,true);assert.equal(s.game.gates['G-Y'],true);
  for(const mutate of [a=>a.game.items.sword.state='held',a=>a.game.gates['G-Y']=true,a=>a.game.items.ladder.wallId='G-Y',a=>a.game.items.chalice.state='held']) {
    const bad=structuredClone(save);mutate(bad);store.setItem(SAVE_KEY,JSON.stringify(bad));assert.equal(readSave(store,s),null);
  }
}));

test('saving during a hop preserves current ownership at the last safe footing',withSim(s=>{
  s.teleport(ENTRIES.ladder);useItem(s,'sword');const floor={...s.position};s.step({jump:true});tick(s,6);assert.equal(s.grounded,false);
  const store=storage();assert.ok(savePosition(store,s));const save=readSave(store,s);assert.ok(save);assert.equal(save.game.items.sword.state,'held');
  assert.ok(Math.abs(save.player.y-floor.y)<.03);s.game.reset();assert.ok(restoreSave(s,save));assert.equal(s.game.held.id,'sword');assert.ok(s.grounded);
}));

