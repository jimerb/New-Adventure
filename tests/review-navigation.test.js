import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildWorld} from '../src/modern/world.js';
import {createSimulation} from '../src/modern/simulation.js';
import {Breadcrumbs} from '../src/modern/breadcrumbs.js';
import {compassHeading} from '../src/modern/compass.js';
import {navigationGraph,findRoutes} from '../src/modern/navigation.js';
import {MAP_VIEWS} from '../src/modern/overhead.js';
import {readSave,savePosition,restoreSave} from '../src/modern/storage.js';
const source=JSON.parse(readFileSync(new URL('../documentation/deliverables/adventure-map.json',import.meta.url)));
const withSim=fn=>async()=>{const s=await createSimulation(buildWorld(source));try{await fn(s);}finally{s.dispose();}};
test('road wall seals the old yellow junction without blocking the new approach',withSim(s=>{
  for(const x of [198.5,199.5,200.5,201.5,202.5,203.5,204.5,205.5]){
    s.teleport({x,y:.03,z:247.5,yaw:0});for(let i=0;i<120;i++)s.step({forward:true});assert.ok(s.position.z>244,JSON.stringify(s.position));
  }
  s.teleport({x:171.5,y:.03,z:247.5,yaw:0});for(let i=0;i<180;i++)s.step({forward:true});assert.ok(s.position.z<238);
}));
test('white entrance has staggered solid dividers and a usable optional half wall',withSim(s=>{
  s.teleport({x:163.5,y:-5.17,z:315.5,yaw:0});for(let i=0;i<100;i++)s.step({forward:true});assert.ok(s.position.z>312);
  const wall=s.game.wall('L-WHITE-ENTRY');assert.equal(wall.height,1.8);assert.ok(s.game.pathClear(s.game.ladderPath(wall.id)));
  for(const id of ['W17','W18','W19','W1A']){
    const r=s.geometry.rooms.find(r=>r.id===id),walls=s.geometry.boxes.filter(b=>b.kind==='F'&&b.x>=r.x&&b.x<r.x+r.w&&b.z>=r.y&&b.z<r.y+r.h);
    assert.ok(walls.length>8,id+' must contain a maze, not a single corridor');
  }
}));
test('breadcrumb route physically leads from the lower maze on the same underground level to white castle',withSim(s=>{
  s.teleport(s.geometry.stairs.find(st=>st.id==='ST-D1').upperEntry);
  const trail=new Breadcrumbs(s);trail.update({breadcrumbs:true,breadcrumbDestination:'white'});
  assert.match(trail.status,/White castle entrance/);const points=[...trail.points];assert.ok(points.some(p=>p.x<188&&p.y<-5));
  for(const p of points){
    for(let i=0;i<200&&Math.hypot(s.position.x-p.x,s.position.z-p.z)>.06;i++){
      s.yaw=Math.atan2(s.position.x-p.x,s.position.z-p.z);s.step({forward:true});
    }
    assert.ok(Math.hypot(s.position.x-p.x,s.position.z-p.z)<.1,`Trail blocked ${JSON.stringify(p)} at ${JSON.stringify(s.position)}`);
  }
  assert.ok(s.position.y<-5);assert.ok(Math.abs(s.position.x-163.5)<.1);assert.ok(Math.abs(s.position.z-340.5)<.1);
  trail.update({breadcrumbs:false});assert.equal(trail.points.length,0);
}));

test('white trail is fixed and the surface bypass is absent',withSim(s=>{
  const trail=new Breadcrumbs(s),settings={breadcrumbs:true,breadcrumbDestination:'white'};
  trail.update(settings);const original=trail.points;
  s.teleport({x:163.5,y:-5.17,z:354.5});trail.update(settings);
  assert.equal(trail.points,original,'walking must not move or shorten the trail');
  assert.ok(original.some(p=>p.y<-5));
  const graph=navigationGraph(s,{ladder:false});
  for(const edges of graph.edges.values())for(let i=edges.length-1;i>=0;i--)if(edges[i].stair)edges.splice(i,1);
  assert.equal(findRoutes(graph,graph.key(0,130,247)).has(graph.key(1,163,340)),false,'castle must require underground stairs');
  for(let z=276;z<412;z++)assert.equal(s.geometry.floorCells.has(`130,${z}`),false);
}));
test('breadcrumb maze destination stops at a locked gate and extends into the maze after unlocking',withSim(s=>{
  s.teleport({x:163.5,y:-5.17,z:344.5,yaw:0});const trail=new Breadcrumbs(s);
  trail.update({breadcrumbs:true,breadcrumbDestination:'maze'});assert.match(trail.status,/unlock/);assert.equal(trail.points.at(-1).z,340.5);
  s.game.gates['G-W']=true;s.setGate('G-W',true);trail.update({breadcrumbs:true,breadcrumbDestination:'maze'});
  assert.equal(trail.points.at(-1).z,271.5);assert.equal(trail.points.at(-1).x,113.5);
}));
test('old saves on new white dividers move to clear footing and preserve equipment',withSim(s=>{
  const store={data:null,getItem(){return this.data;},setItem(k,v){this.data=v;}};savePosition(store,s);const saved=JSON.parse(store.data);delete saved.layoutRevision;
  saved.player={x:214.5,y:.015,z:350.5,yaw:0,pitch:0};saved.game.items.sword.position={x:218.5,y:0,z:347.5};store.data=JSON.stringify(saved);
  const result=readSave(store,s);assert.ok(result);assert.notEqual(result.player.z,350.5);assert.notDeepEqual(result.game.items.sword.position,saved.game.items.sword.position);
  assert.ok(restoreSave(s,result));assert.equal(s.game.items.sword.state,'loose');assert.ok(s.game.validSnapshot(s.game.snapshot()));
}));
test('north-up compass points its heading arrow east on the right and west on the left',()=>{
  assert.equal(compassHeading(-Math.PI/2).needleRotation,90);assert.equal(compassHeading(Math.PI/2).needleRotation,-90);
});

test('west road ends just beyond L08 and old dead-end saves migrate safely',withSim(s=>{
  s.teleport({x:123.5,y:.03,z:247.5,yaw:Math.PI/2});for(let i=0;i<150;i++)s.step({forward:true});
  assert.ok(s.position.x>119);assert.equal(s.geometry.floorCells.has('20,247'),false);
  const store={data:null,getItem(){return this.data;},setItem(k,v){this.data=v;}};savePosition(store,s);
  const old=JSON.parse(store.data);old.layoutRevision='east-short-4';old.player.x=20.5;old.player.z=270.5;store.data=JSON.stringify(old);
  const save=readSave(store,s);assert.ok(save);assert.ok(save.player.x>119);
}));

test('lower region includes all adjoining spaces without a surface maze bypass',withSim(s=>{
  assert.ok(MAP_VIEWS.south.combined);
  const graph=navigationGraph(s,{ladder:false}),route=findRoutes(graph,graph.key(1,163,354));
  for(const id of ['MAG','PURPLE','ORANGE','GREEN','EAST']){
    const r=s.geometry.rooms.find(r=>r.id===id);assert.ok(r,id);
    assert.ok([...route.keys()].some(k=>{const [l,x,z]=k.split(',').map(Number);return l===1&&x>r.x&&x<r.x+r.w-1&&z>r.y&&z<r.y+r.h-1;}),id+' unreachable');
  }
  for(const edges of graph.edges.values())for(let i=edges.length-1;i>=0;i--)if(edges[i].stair)edges.splice(i,1);
  assert.equal(findRoutes(graph,graph.key(0,171,247)).has(graph.key(1,225,340)),false);
}));

test('eastern approach is shorter and blue map excludes black interiors',withSim(s=>{
  assert.equal(s.geometry.stairs.find(st=>st.id==='ST-D1').upperEntry.x,208.5);
  assert.equal(s.geometry.stairs.some(st=>st.id==='ST-D2'),false);
  assert.ok(s.geometry.rooms.filter(r=>r.group==='black'&&r.id!=='BG').every(r=>r.y+r.h<=MAP_VIEWS.blue.bounds.z));
  const store={data:null,getItem(){return this.data;},setItem(k,v){this.data=v;}};
  savePosition(store,s);const old=JSON.parse(store.data);old.layoutRevision='white-route-3';
  old.player={x:320.5,y:-5.185,z:295.5,yaw:0,pitch:0};store.data=JSON.stringify(old);
  const loaded=readSave(store,s);assert.ok(loaded);assert.equal(loaded.player.x,208.5);
}));

test('saves in the removed surface bypass retain player and loose items',withSim(s=>{
  const store={data:null,getItem(){return this.data;},setItem(k,v){this.data=v;}};
  savePosition(store,s);const old=JSON.parse(store.data);old.layoutRevision='white-maze-2';
  old.player={x:130.5,y:.015,z:320.5,yaw:0,pitch:0};old.game.items.sword.position={x:130.5,y:0,z:370.5};store.data=JSON.stringify(old);
  const loaded=readSave(store,s);assert.ok(loaded);assert.ok(loaded.player.z<274);assert.ok(loaded.game.items.sword.position.x>152);
  assert.ok(restoreSave(s,loaded));assert.equal(s.game.items.sword.state,'loose');
}));
