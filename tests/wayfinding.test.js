import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildWorld} from '../src/modern/world.js';
import {createSimulation} from '../src/modern/simulation.js';
import {CASTLES,castlePoint,visitCastle,walkingMap,castleRoute,WALKS,stairAt} from '../src/modern/wayfinding.js';
import {mountSigns} from '../src/modern/signposts.js';

const source=JSON.parse(readFileSync(new URL('../documentation/deliverables/adventure-map.json',import.meta.url)));
const withSim=fn=>async()=>{
  const sim=await createSimulation(buildWorld(source));
  try{await fn(sim,sim.game);}finally{sim.dispose();}
};
function walk(s,points){
  for(const {x,z} of points){
    const distance=()=>Math.hypot(s.position.x-x,s.position.z-z);
    let remaining=60+Math.ceil(distance()*24);
    while(distance()>.06&&remaining-->0){
      s.yaw=Math.atan2(s.position.x-x,s.position.z-z);
      s.step({forward:true});
    }
    assert.ok(distance()<.1,'Blocked approaching '+[x,z]+' at '+JSON.stringify(s.position));
    assert.equal(s.game.climb,null);
  }
}

for(const id of ['black','white']){
  test('signed '+id+' castle walk works in both directions with a full hand and locked gates',withSim((s,g)=>{
    const path=WALKS[id].map(([x,z])=>({x,z}));
    s.teleport(castlePoint(s.geometry,'yellow'));
    g.giveItem('sword');
    walk(s,path);
    const end=castlePoint(s.geometry,id);
    assert.ok(Math.abs(end.y-s.position.y)<.1);
    assert.ok(Math.hypot(end.x-s.position.x,end.z-s.position.z)<.1);
    walk(s,[...path].reverse());
    assert.ok(s.position.y>0);
    assert.equal(g.held.id,'sword');
    assert.equal(g.ladder.state,'loose');
    assert.ok(!Object.values(g.gates).some(Boolean));
  }));
  test('live map to '+id+' and back follows walkable physics without shortcuts',withSim(s=>{
    s.teleport(castlePoint(s.geometry,'yellow'));
    for(const target of [id,'yellow']){
      const map=walkingMap(s),route=castleRoute(s,target,map);
      assert.ok(route);
      assert.ok(route.metres>100&&route.metres<260);
      assert.deepEqual(route.stairs,id==='white'?{'ST-D1':target==='white'?'Down':'Up'}:{});
      assert.equal(route.points.some(p=>p.y<-2),id==='white');
      assert.ok(route.points.every(p=>p.y<.04));
      walk(s,route.points);
      assert.ok(Math.abs(route.goal.y-s.position.y)<.1);
    }
  }));
}

test('each castle visit is stable outside its gate, with the same gear, locks and item locations',withSim((s,g)=>{
  g.newAdventure(2,'brave');g.giveItem('sword');
  const before=structuredClone({items:g.items,gates:g.gates});
  for(const [id,c] of Object.entries(CASTLES)){
    const gate=s.geometry.boxes.find(b=>b.id===c.gate);
    assert.ok(visitCastle(s,id));assert.ok(s.grounded);
    const p={...s.position,yaw:s.yaw,pitch:s.pitch};
    assert.ok(s.canRestore(p));
    assert.ok(p.z>gate.z+gate.d&&p.z<gate.z+16);
    assert.ok(Math.abs(p.x-gate.x-gate.w/2)<.05);
    assert.ok(Math.abs(p.y-gate.y)<.1);
    assert.equal(s.yaw,0);
    assert.ok(g.visible({...p,y:p.y+1.65},{x:p.x,y:p.y+1.65,z:gate.z+gate.d+.05},18));
    assert.deepEqual({items:g.items,gates:g.gates},before);
    assert.ok(g.run.assisted&&g.run.grace>4);
  }
}));

test('signs face the approach, are visible and point to the next leg in either direction',withSim((s,g)=>{
  const boards=mountSigns(s);
  assert.deepEqual(new Set(boards.map(b=>b.id)),new Set(['black','white','yellow']));
  for(const {at,level,dz,id,step,walk} of boards.filter(b=>!b.turn)){
    const eye={x:at.x,z:at.z-dz*6,y:s.geometry.levels[level]+1.65};
    assert.ok(g.visible(eye,at,12));
    assert.equal(id,step===1?walk:'yellow');
    assert.equal(dz,walk==='white'?step:-step);
  }
  for(const id of ['black','white'])for(const step of [-1,1]){
    const path=WALKS[id],signs=boards.filter(b=>b.walk===id&&b.step===step);
    for(let i=1;i<path.length-1;i++){
      const [x,z]=path[i],[a,b]=path[i-step],[c,d]=path[i+step];
      if(a===c||b===d)continue;
      // The small detour around the hop ledge is still one road.
      if(id==='white'&&i>=2&&i<=5)continue;
      const sign=signs.find(t=>t.index===i),description=id+' turn '+i+' going '+step;
      assert.ok(sign,description);
      assert.equal(sign.id,step>0?id:'yellow');
      const {at,dx,dz,turn,level,approach}=sign;
      const back=Math.min(approach-.4,10);
      const eye={x:x-dx*back,z:z-dz*back,y:s.geometry.levels[level]+1.65};
      assert.ok((at.x-eye.x)*dx+(at.z-eye.z)*dz>0,description);
      assert.ok(g.visible(eye,at,20),description);
      assert.equal(Math.sign((c-x)*-dz+(d-z)*dx),turn,description);
    }
  }
}));

test('walking directions ignore a deployed ladder and update as gates open',withSim((s,g)=>{
  s.teleport(g.ladderPath('L-01')[0]);g.giveItem('ladder');
  const before=castleRoute(s,'black');
  assert.match(g.deploy('L-01'),/deployed/);
  assert.deepEqual(castleRoute(s,'black'),before);
  const map=walkingMap(s),key=map.graph.key(0,90,143);
  assert.ok(map.graph.nodes.has(key)&&!map.reachable.has(key));
  g.gates['G-B']=true;s.setGate('G-B',true);
  assert.ok(walkingMap(s).reachable.has(key));
  const recess=g.ladderPath('L-BD').find(p=>p.x<19&&p.y<.1);
  s.teleport(recess);
  assert.equal(castleRoute(s,'yellow'),null);
  assert.equal(castleRoute(s,'black'),null);
}));

test('opening halfway down the stairs gives the next landing in the right direction',withSim(s=>{
  const st=s.geometry.stairs.find(st=>st.id==='ST-D1');
  s.teleport(st.upperEntry);
  for(let i=0;i<150&&s.position.z<264;i++)s.step({forward:true});
  assert.equal(stairAt(s.geometry,s.position),st);
  const down=castleRoute(s,'white'),up=castleRoute(s,'yellow');
  assert.deepEqual(down.stairs,{'ST-D1':'Down'});
  assert.deepEqual(up.stairs,{'ST-D1':'Up'});
  assert.ok(down.points[1].z>s.position.z);
  assert.ok(up.points[1].z<s.position.z);
  assert.ok(down.points[1].y<s.position.y&&up.points[1].y>s.position.y);
}));

test('directions through Black Castle distinguish each stair and floor',withSim((s,g)=>{
  const first=s.geometry.stairs.find(st=>st.id==='ST-B1');
  s.teleport(first.upperEntry);
  assert.equal(castleRoute(s,'white'),null);
  g.gates['G-B']=true;s.setGate('G-B',true);
  const route=castleRoute(s,'white');
  assert.deepEqual(route.stairs,{'ST-B1':'Down','ST-B2':'Up','ST-D1':'Down'});
  walk(s,route.points);
  assert.ok(Math.abs(s.position.y-route.goal.y)<.1);
}));
