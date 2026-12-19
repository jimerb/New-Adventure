import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildWorld} from '../src/modern/world.js';
import {createSimulation} from '../src/modern/simulation.js';
import {accessFor,objective} from '../src/modern/quests.js';
import {Breadcrumbs} from '../src/modern/breadcrumbs.js';
import {readSave,restoreSave,savePosition} from '../src/modern/storage.js';
const map=JSON.parse(readFileSync(new URL('../documentation/deliverables/adventure-map.json',import.meta.url)));
const walk=s=>s.step({forward:true});
function cross(s,safe){
  const g=s.game;
  walk(s);
  assert.ok(g.climb);
  for(let i=0;i<600&&g.climb;i++){
    walk(s);
    if(i===130&&safe){
      safe();
      assert.equal(g.climb,null);
      walk(s);
      assert.ok(g.climb);
    }
  }
  for(let i=0;i<3;i++)s.step({});
  assert.ok(s.grounded&&!g.climb);
}
test('a treasure swap inside a vault always leaves the ladder within reach',async()=>{
  const s=await createSimulation(buildWorld(map)),g=s.game;
  g.multiCarry=false;
  try{
    const model=accessFor(s);
    for(const seed of [1,5]){
      g.newAdventure(seed);
      const region=model.region(g.items.chalice.position),v=model.locks.get(region);
      const parent=model.locks.get(v.parent);
      g.giveItem(parent.need);g.use({box:s.geometry.boxes.find(b=>b.id===parent.id)});
      g.giveItem('ladder');
      const yaw=Math.sign(v.point.x-v.inside.x)*Math.PI/2;
      s.teleport({...v.point,yaw});
      assert.match(g.deploy(v.id),/deployed/);cross(s);
      assert.match(g.recover(),/recovered/);
      const treasure=g.items.chalice.position;
      const near=(p,d)=>Math.hypot(p.x-s.position.x,p.z-s.position.z)<d;
      for(let i=0;i<120&&!near(treasure,1.9);i++)walk(s);
      assert.match(g.pickup('chalice'),/Carrying/);
      assert.equal(objective(g).id,'ladder');
      assert.equal(model.region(g.ladder.position),region);
      assert.ok(g.validSnapshot(g.snapshot()));
      assert.match(g.pickup('ladder'),/Carrying/);
      assert.equal(objective(g).id,v.id);
      s.yaw=-yaw;
      for(let i=0;i<120&&!near(v.inside,2);i++)walk(s);
      assert.match(g.deploy(v.id),/deployed/);
      s.yaw=yaw;
      for(let i=0;i<120&&!near(g.items.chalice.position,1.9);i++)walk(s);
      assert.match(g.pickup('chalice'),/Carrying/);
      s.yaw=-yaw;
      for(let i=0;i<120&&!near(v.inside,.8);i++)walk(s);
      cross(s);
      assert.equal(model.region(s.position),v.parent);
      assert.equal(g.held.id,'chalice');
    }
  }finally{s.dispose();}
});
test('fold the only ladder inside every treasury, reload, and bring it out again',async()=>{
  const s=await createSimulation(buildWorld(map)),g=s.game;
  const store={data:null,getItem(){return this.data;},setItem(k,v){this.data=v;}};
  const reload=()=>{
    assert.ok(savePosition(store,s));
    const save=readSave(store,s);assert.ok(save);assert.ok(restoreSave(s,save));
  };
  try{
    const m=accessFor(s),vaults=[...m.locks].filter(([,v])=>v.inside);
    assert.equal(vaults.length,4);
    for(const [region,v] of vaults){
      g.newAdventure(1);
      const parent=m.locks.get(v.parent),trace=new Breadcrumbs(s);
      const guide=()=>{
        trace.update({breadcrumbs:true,breadcrumbDestination:'quest'});
        assert.ok(trace.points.length,v.id+' '+trace.guidance('quest'));
      };
      g.giveItem(parent.need);g.use({box:s.geometry.boxes.find(b=>b.id===parent.id)});
      g.giveItem('ladder');
      const yaw=Math.sign(v.point.x-v.inside.x)*Math.PI/2;
      s.teleport({...v.point,yaw});
      assert.match(g.deploy(v.id),/deployed/);cross(s,reload);
      assert.equal(m.region(s.position),region);
      assert.match(g.recover(),/recovered/);
      reload();guide();
      assert.equal(objective(g).id,v.id);
      s.yaw=yaw;
      assert.match(g.drop(),/Put down/);
      assert.equal(g.ladder.state,'loose');
      assert.equal(m.region(g.ladder.position),region);
      g.run.grace=0;g.run.bat.time=0;
      for(let j=0;j<240;j++)s.step({});
      assert.equal(g.ladder.state,'loose');
      guide();assert.equal(objective(g).id,'ladder');
      reload();
      assert.match(g.pickup('ladder'),/Carrying/);
      s.yaw=-yaw;
      assert.match(g.deploy(v.id),/deployed/);cross(s);
      assert.equal(m.region(s.position),v.parent);
      assert.match(g.recover(),/recovered/);
      reload();assert.equal(g.held.id,'ladder');
      assert.equal(Object.values(g.items).filter(i=>i.id==='ladder').length,1);
    }
  }finally{s.dispose();}
});
