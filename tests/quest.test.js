import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildWorld} from '../src/modern/world.js';
import {createSimulation} from '../src/modern/simulation.js';
import {accessFor,generate,solvable,objective,START,GENERATOR,LEGACY} from '../src/modern/quests.js';
import {batProfile,blackWarden,newRun,validRun} from '../src/modern/encounters.js';
import {Breadcrumbs} from '../src/modern/breadcrumbs.js';
import {navigationGraph,trailGraph} from '../src/modern/navigation.js';
import {readSave,restoreSave,savePosition} from '../src/modern/storage.js';
import {STARS,completed} from '../src/modern/starlight.js';
const data=JSON.parse(readFileSync(new URL('../documentation/deliverables/adventure-map.json',import.meta.url)));
const run=fn=>async()=>{const s=await createSimulation(buildWorld(data));try{await fn(s,s.game,accessFor(s));}finally{s.dispose();}};
const store={getItem(){return this.data;},setItem(k,v){this.data=v;}};
const tick=(s,n,input={})=>{for(let i=0;i<n;i++)s.step(input);};
const aim=(s,p)=>{
  const from=s.position;
  s.yaw=Math.atan2(from.x-p.x,from.z-p.z);s.pitch=Math.atan2(p.y-from.y-1.65,Math.hypot(p.x-from.x,p.z-from.z));
  return s.game.target({...from,y:from.y+1.65},{x:-Math.sin(s.yaw)*Math.cos(s.pitch),y:Math.sin(s.pitch),z:-Math.cos(s.yaw)*Math.cos(s.pitch)});
};
test('1,000 live placements have reversible lock paths, varied order and fixed Dot',run((s,g,m)=>{
  const goals=new Set(),first=new Set(),swords=new Set(),bats=new Set(),rhindle=new Set();
  let vaultedKey=false;
  for(let seed=0;seed<1000;seed++){
    const items=generate(s,seed);
    assert.ok(solvable(m,items));goals.add(m.region(items.chalice.position));
    const keys=Object.keys(items).filter(id=>id.endsWith('-key'));
    first.add(keys.filter(id=>m.walkable(items[id].position)).sort().join(','));
    vaultedKey||=keys.some(id=>m.locks.get(m.region(items[id].position))?.inside);
    swords.add(m.pool.find(t=>t.p.x===items.sword.position.x&&t.p.z===items.sword.position.z&&t.p.y===items.sword.position.y).room);
    const r=newRun(String(seed),'adventure');
    assert.ok(validRun(s,r,{items,gates:{}}));
    assert.equal(m.locks.get(m.region(r.dragons[blackWarden(r)]))?.id,'G-B');
    assert.equal(r.dragons.filter(d=>m.region(d)===m.home).length,2);
    bats.add(batProfile(r).territory);rhindle.add(r.dragons[2].z);
    if(r.version===GENERATOR)for(const d of r.dragons)for(const {position:p} of Object.values(items)){
      assert.ok(Math.hypot(d.x-p.x,d.y-p.y,d.z-p.z)>3.5);
    }
    assert.deepEqual(items,generate(s,String(seed)));
  }
  assert.equal(goals.size,7);assert.equal(first.size,7);assert.ok(vaultedKey);
  assert.equal(bats.size,3);assert.equal(rhindle.size,3);
  for(const room of ['road','approach','PURPLE','ORANGE','EAST','GREEN'])assert.ok(swords.has(room),room);
  assert.ok(m.pool.some(t=>t.id.startsWith('P-')));
}));
test('blank journeys roll a replayable seed and old checkpoints retain their generator',run((s,g)=>{
  for(const value of [undefined,'','  ']){
    g.newAdventure(value);
    const start=g.snapshot(),seed=g.run.seed;
    assert.match(seed,/^[1-9]\d{5}$/);assert.equal(g.run.version,GENERATOR);
    tick(s,60);g.newAdventure(' '+seed+' ');
    assert.deepEqual(g.snapshot(),start);
  }
  g.newAdventure('moon','brave',LEGACY);const old=g.snapshot();
  g.newAdventure('moon','brave');assert.notDeepEqual(g.items,old.items);
  assert.ok(g.restore(old));assert.deepEqual(g.snapshot(),old);
}));
test('castle trails allow any open start and follow a vault dependency before returning to the quest',run((s,g)=>{
  g.newAdventure(2);
  const trail=new Breadcrumbs(s);
  for(const key of ['black-key','white-key','yellow-key']){
    trail.update({breadcrumbs:true,breadcrumbDestination:key});
    assert.equal(objective(g,key).id,key);assert.ok(trail.points.length);
  }
  g.newAdventure(6);
  assert.equal(objective(g,'white-key').id,'black-key');
  const open=(key,id)=>{
    g.giveItem(key);assert.equal(objective(g,key).id,id);
    g.use({box:s.geometry.boxes.find(b=>b.id===id)});
  };
  open('black-key','G-B');
  assert.equal(objective(g,'white-key').id,'ladder');
  g.giveItem('ladder');assert.equal(objective(g,'white-key').id,'L-05');
  open('white-key','G-W');
  assert.deepEqual(objective(g,'white-key'),objective(g));
}));
test('a shuffled Black Castle patrol respects the gate and answers it after reload',run((s,g,m)=>{
  g.newAdventure(3);const i=blackWarden(g.run);
  assert.notEqual(i,2);
  tick(s,1500);assert.ok(g.restore(g.snapshot()));
  const d=g.run.dragons[i];
  assert.equal(m.locks.get(m.region(d)).id,'G-B');
  const invalid=g.snapshot();Object.assign(invalid.run.dragons[i],{x:90.5,z:162.5});
  assert.equal(g.validSnapshot(invalid),false);
  g.giveItem('black-key');g.use({box:s.geometry.boxes.find(b=>b.id==='G-B')});
  assert.ok(g.events.some(e=>e.sound==='gate-answer'&&e.source===d));
  tick(s,1200);assert.equal(m.region(d),m.home);assert.ok(g.validSnapshot(g.snapshot()));
}));
test('the bat honors its territory, warning and cooldown through a checkpoint',run((s,g)=>{
  for(const seed of [3,6,0]){
    g.newAdventure(seed);
    const habits=batProfile(g.run);
    assert.equal(g.run.bat.time,habits.first);
    for(const p of [{x:174,y:0,z:247.5},{x:258,y:-5.2,z:379}]){
      s.teleport({...p,x:p.x-4,y:p.y+.03});
      g.items.sword.position=p;g.run.grace=0;g.run.bat.time=0;
      tick(s,1);
      if(habits.territory!=='both'&&habits.territory!==(p.y<0?'lower':'surface')){
        assert.equal(g.run.bat.state,'rest');continue;
      }
      assert.equal(g.run.bat.state,'swoop');assert.equal(g.run.bat.duration,habits.warning);
      assert.ok(g.restore(g.snapshot()));assert.deepEqual(batProfile(g.run),habits);
      g.strike();assert.equal(g.run.bat.time,23*habits.rest);
    }
  }
}));
test('reject circular keys, self-locked doors, unreachable ladder, secret and invalid floor',run((s,g,m)=>{
  const a=generate(s,1),bad=changes=>{
    const t=structuredClone(a);
    for(const [id,p] of Object.entries(changes))t[id].position=p;
    assert.equal(solvable(m,t),false);
  };
  const pos=key=>m.pool.find(t=>m.locks.get(t.c)?.need===key).p;
  bad({'yellow-key':pos('yellow-key')});
  bad({'yellow-key':pos('white-key'),'white-key':pos('yellow-key')});
  bad({ladder:pos('ladder')});bad({magnet:{x:245.5,y:0,z:247.5}});bad({magnet:{x:0,y:0,z:0}});
}));
test('trail updates match a full collision rebuild for all gate combinations',run((s,g)=>{
  const gates=Object.keys(g.gates);
  for(let mask=0;mask<2**gates.length;mask++){
    const ladder=[false,'L-01',true][mask%3];
    gates.forEach((id,i)=>{g.gates[id]=!!(mask&(1<<i));});
    const expected=navigationGraph(s,{ladder}),actual=trailGraph(s,ladder);
    assert.equal(actual.nodes.size,expected.nodes.size);
    assert.equal(actual.edges.size,expected.edges.size);
    for(const [key,edges] of expected.edges)assert.deepEqual(actual.edges.get(key),edges);
  }
}));
test('west road and east stair junction are each within eight seconds of running',run(s=>{
  for(const x of [130.5,208.5]){
    s.teleport({...START,z:245.3,yaw:x<171?Math.PI/2:-Math.PI/2});
    let t=0;while(t++<480&&Math.abs(s.position.x-x)>.1)s.step({forward:true,run:true});
    assert.ok(t<480);s.unstick();assert.ok(Math.abs(s.position.x-x)>2);
  }
}));
test('head-on approaches stop outside the jaws and can always turn away',run((s,g)=>{
  for(const mode of ['story','adventure','brave']){
    g.newAdventure(1,mode);g.run.grace=0;
    s.teleport({x:160,y:.03,z:247.5,yaw:Math.PI/2});
    let nearest=Infinity;
    for(let t=0;t<185&&!g.run.caught;t++){
      s.step({forward:true,run:true});
      const d=g.run.dragons[0],p=s.position;
      nearest=Math.min(nearest,Math.hypot(p.x-d.x-1.66*Math.sin(d.yaw),p.z-d.z-1.66*Math.cos(d.yaw)));
    }
    assert.ok(nearest>1,mode+' '+nearest);
  }
}));
test('a deliberate dodge spares a heart on a head-on Brave sprint',run((s,g)=>{
  for(const dodge of [false,true]){
    g.newAdventure(1,'brave');
    s.teleport({x:160,y:.03,z:247.5,yaw:Math.PI/2});g.run.grace=0;
    let warned=0;
    for(let i=1;i<360&&!g.run.caught;i++){
      if(!warned&&g.run.dragons[0].state==='windup')warned=i;
      const right=dodge&&warned&&i>=warned+14&&i<warned+34;
      s.step({forward:!right,right,run:true});
    }
    assert.ok(warned);
    assert.equal(g.run.health,dodge?3:2);
    assert.equal(g.run.captures,0);
    if(dodge)assert.ok(s.position.x<140);
  }
}));
test('victory freezes the record and removes active encounters even after a reload',run((s,g)=>{
  g.newAdventure(5,'brave');
  g.giveItem('chalice');g.use({box:s.geometry.boxes.find(b=>b.id==='home-pedestal')});
  assert.ok(g.won);
  const time=g.run.elapsed;
  s.teleport({x:160,y:.03,z:247.5,yaw:Math.PI/2});
  assert.ok(savePosition(store,s));assert.ok(restoreSave(s,readSave(store,s)));
  g.run.grace=0;g.run.bat.time=0;
  tick(s,209,{forward:true,run:true});
  assert.ok(s.position.x<140&&Math.abs(s.position.z-247.5)<.1);
  assert.equal(g.run.elapsed,time);assert.equal(g.run.captures,0);
  assert.equal(g.run.bat.state,'rest');
  assert.equal(g.run.dragons.filter(d=>d.state==='slain').length,0);
}));
test('a pursuit cannot wedge a dragon into either narrow castle door',run((s,g)=>{
  for(const [i,x,z,y] of [[1,163.5,341.5,-5.2],[2,90.5,117.5,0]]){
    g.newAdventure(1);
    const d=g.run.dragons[i];
    s.teleport({x,y:y+.03,z:z+5,yaw:0});
    g.run.grace=0;tick(s,60);
    tick(s,61,{forward:true,run:true});
    tick(s,180);
    assert.equal(g.run.captures,0);
    assert.ok(d.z>=z+3.5);
    assert.ok(['search','patrol'].includes(d.state));
    s.yaw=Math.PI;tick(s,41,{forward:true,run:true});
    assert.ok(s.position.z>z+2.5);
  }
}));
test('all three dens allow a timed parry, escape and checkpoint during the bite warning',run((s,g)=>{
  for(let i=0;i<3;i++){
    g.newAdventure(1,'brave');
    const d=g.run.dragons[i];
    s.teleport({x:d.x+6.8,y:d.y+.02,z:d.z,yaw:Math.PI/2});
    g.giveItem('sword');g.run.grace=0;
    tick(s,71,{forward:true,run:true});
    assert.equal(d.state,'windup');
    g.strike();tick(s,12,{back:true});
    assert.equal(d.state,'recoil');assert.equal(d.impact,'parry');
    assert.equal(d.health,4+i);assert.equal(g.run.health,3);
    const gate=d.x;
    tick(s,23,{right:true,run:true});
    tick(s,120,{forward:true,run:true});
    assert.equal(g.run.captures,0);assert.ok(s.position.x<gate-3);
    assert.ok(savePosition(store,s));assert.ok(restoreSave(s,readSave(store,s)));
    assert.equal(g.run.dragons[i].health,4+i);
  }
}));
test('folding at either end of every crossing swaps the sword and leaves a usable ladder after reload',run((s,g,m)=>{
  g.multiCarry=false;
  for(const wall of s.geometry.boxes.filter(b=>b.kind==='L'))for(const side of [0,3]){
    g.newAdventure(1);
    const foot=g.ladderPath(wall.id)[side],yaw=side===0?-Math.PI/2:Math.PI/2;
    s.teleport({...foot,yaw});
    g.giveItem('ladder');assert.match(g.deploy(wall.id),/deployed/);g.giveItem('sword');
    const facing=aim(s,{x:wall.x+wall.w/2,y:wall.y+1.55,z:foot.z});
    assert.match(facing.label,/R .*drop Sword/,wall.id);
    const trail=new Breadcrumbs(s);
    trail.update({breadcrumbs:true,breadcrumbDestination:'ladder'});
    assert.match(trail.guidance('ladder'),/R .*drop Sword/,wall.id);
    assert.match(g.recover(),/Sword dropped/,wall.id);
    assert.equal(g.held.id,'ladder');assert.equal(g.ladder.wallId,undefined);
    const sword=g.items.sword.position;
    assert.equal(sword.y,wall.y);assert.equal(m.region(sword),m.region(foot));
    assert.ok(side===0?sword.x<wall.x:sword.x>wall.x+wall.w,wall.id);
    assert.ok(savePosition(store,s));assert.ok(restoreSave(s,readSave(store,s)));
    assert.equal(g.held.id,'ladder');assert.deepEqual(g.items.sword.position,sword);
    const target=aim(s,{...sword,y:sword.y+.24});
    assert.equal(target.id,'sword');assert.match(g.use(target),/Folding ladder dropped/);
    assert.equal(g.held.id,'sword');assert.equal(g.ladder.state,'loose');
    assert.match(g.pickup('ladder'),/Sword dropped/);
    assert.match(g.deploy(wall.id),/deployed/);
    assert.ok(g.validSnapshot(g.snapshot()),wall.id);
  }
}));
test('Blue 08 lets you choose a dropped sword or the ladder wall behind it',run((s,g)=>{
  g.multiCarry=false;
  g.newAdventure(1);
  const foot=g.ladderPath('L-03')[0];
  s.teleport({...foot,x:foot.x-.9,z:foot.z-.5,yaw:-Math.PI/2});
  g.giveItem('ladder');g.deploy('L-03');g.giveItem('sword');
  assert.match(g.recover(),/Sword dropped/);
  for(const y of [.24,.64,1.12]){
    const target=aim(s,{...g.items.sword.position,y});
    assert.equal(target.id,'sword');
    assert.match(target.label,/Take Sword and drop Folding ladder/);
    assert.equal(g.preview,null);
  }
  const wall=aim(s,{x:foot.x+.65,y:1,z:foot.z});
  assert.equal(wall.id,'L-03');
  assert.match(g.use(wall),/deployed/);
}));
test('a loose sword at the altar does not steal the final aimed interaction',run((s,g)=>{
  g.multiCarry=false;
  g.newAdventure(1);s.teleport({x:171.5,y:.03,z:198.5,yaw:0});
  g.giveItem('sword');g.giveItem('chalice');
  const use=aim(s,{x:171.5,y:.69,z:196.5});
  assert.equal(use.id,'home-pedestal');g.use(use);assert.ok(g.won);
  assert.equal(g.items.sword.state,'loose');
  assert.ok(savePosition(store,s));assert.ok(restoreSave(s,readSave(store,s)));
  assert.ok(g.won);assert.equal(g.items.chalice.state,'returned');
}));
test('trail bearing follows the next floor segment, then helps with the pickup',run((s,g)=>{
  g.newAdventure(1);
  const trail=new Breadcrumbs(s),prefs={breadcrumbs:true,breadcrumbDestination:'quest'};
  trail.update(prefs);assert.match(trail.guidance('quest'),/→.*7 m/);
  s.yaw=-Math.PI/2;assert.match(trail.guidance('quest'),/↑/);
  tick(s,98,{forward:true});trail.update(prefs);assert.match(trail.guidance('quest'),/Look down/);
  tick(s,22,{forward:true});trail.update(prefs);assert.match(trail.guidance('quest'),/At your feet/);
  const atFeet=aim(s,{x:s.position.x,y:1.65,z:s.position.z-5});
  assert.equal(atFeet.id,'yellow-key');g.use(atFeet);assert.equal(g.held.id,'yellow-key');
}));
test('close reach respects aim, occlusion and an intentional swap',run((s,g)=>{
  g.multiCarry=false;
  g.newAdventure(1);
  s.teleport({x:171.5,y:.03,z:242.7,yaw:0});
  assert.notEqual(aim(s,{x:171.5,y:1.65,z:245})?.id,'sword');
  const forward=aim(s,{x:171.5,y:1.65,z:240});
  assert.equal(forward.id,'sword');g.use(forward);
  s.teleport({x:177.5,y:.03,z:247.5,yaw:-Math.PI/2});
  g.use(aim(s,{x:180,y:1.65,z:247.5}));
  assert.equal(g.held.id,'yellow-key');assert.equal(g.items.sword.state,'loose');
  s.teleport({x:171.5,y:.03,z:228.35,yaw:0});
  g.items.sword.position={x:171.5,y:0,z:227.25};
  assert.equal(aim(s,{x:171.5,y:1.65,z:226}).id,'G-Y');
  assert.match(g.pickup('sword'),/clear view/);
}));
test('all three stair openings have a full lintel above the lower landing',run(s=>{
  for(const stair of s.geometry.stairs){
    const b=s.geometry.boxes.find(b=>b.id===stair.id+'-lower-lintel');
    assert.ok(b&&b.y<=-1&&b.y+b.height>=4.2&&b.w>=3,stair.id);
    assert.equal(b.x+b.w/2,stair.lowerEntry.x);
    assert.equal(b.z+b.d/2,stair.lowerEntry.z);
  }
}));
test('Black return gallery crosses over the tunnel in under seven seconds and has no Dot bypass',run((s,g,a)=>{
  g.newAdventure(1);
  s.teleport({x:72.5,y:.03,z:64.5,yaw:Math.PI});
  let count=0;
  for(const [x,z] of [[72.5,74.5],[50.5,74.5],[50.5,85.5]]){
    while(Math.hypot(s.position.x-x,s.position.z-z)>.12&&count<420){
      count++;s.yaw=Math.atan2(s.position.x-x,s.position.z-z);
      s.step({forward:true,run:true});assert.ok(s.position.y>0);
    }
    assert.ok(count<420);
  }
  assert.ok(s.canRestore({x:61.5,y:-5.17,z:74.5,yaw:0,pitch:0}));
  assert.equal(a.locks.get(a.region(s.position)).id,'G-B');
  assert.equal(a.locks.get(a.region(a.dot)).id,'L-BD');
  assert.ok(!s.geometry.floorCells.has('10,37'));
  savePosition(store,s);
  const prior=JSON.parse(store.data);prior.layoutRevision='three-road-11';
  prior.player={x:10.5,y:.03,z:89,yaw:0,pitch:0};
  prior.game.items.sword.position={x:30.5,y:0,z:37.5};
  store.data=JSON.stringify(prior);
  const save=readSave(store,s);assert.ok(restoreSave(s,save));
  for(const p of [s.position,g.items.sword.position])assert.equal(a.locks.get(a.region(p)).id,'G-B');
}));
test('sword requires direction and timing, capture restores safe footing and keeps progress',run((s,g)=>{
  g.newAdventure(1);g.giveItem('sword');s.teleport({x:149,y:.03,z:247.5,yaw:-Math.PI/2});g.run.grace=0;
  g.strike();tick(s,35);assert.equal(g.run.dragons[0].health,4);
  s.yaw=Math.PI/2;g.strike();tick(s,12);assert.equal(g.run.dragons[0].health,3);
  g.giveItem('yellow-key');g.use({box:s.geometry.boxes.find(b=>b.id==='G-Y')});
  g.giveItem('chalice');s.teleport({x:166,y:-5.17,z:354.5});tick(s,122);
  assert.equal(g.run.health,2);assert.equal(g.run.captures,0);
  for(let i=0;i<720&&!g.run.caught;i++)s.step({});
  assert.ok(g.run.caught);assert.ok(savePosition(store,s));const saved=readSave(store,s);assert.ok(saved);
  assert.ok(restoreSave(s,saved));tick(s,110);
  assert.ok(g.gates['G-Y']);assert.equal(g.run.dragons[0].health,3);assert.equal(g.run.captures,1);
  assert.equal(g.run.health,3);
  assert.ok(Math.hypot(s.position.x-166,s.position.z-354.5)<4);
  assert.ok(s.position.y<-5&&s.grounded&&g.run.grace>0);
  assert.equal(g.held.id,'chalice');
}));
test('sidestep during windup avoids a bite, and stone shields both parties',run((s,g)=>{
  g.newAdventure(1);s.teleport({x:149,y:.03,z:247.5,yaw:Math.PI/2});g.run.grace=0;
  tick(s,50);assert.equal(g.run.dragons[0].state,'windup');
  tick(s,23,{right:true,run:true});tick(s,100);assert.equal(g.run.captures,0);
  assert.ok(g.events.some(e=>e.sound==='miss'));
  s.teleport(START);tick(s,300);assert.equal(g.run.captures,0);
}));
test('bat warns, can be repelled and delivers each kind of cargo, even after reload',run((s,g,m)=>{
  for(const id of m.items){
    g.newAdventure(1);const p={x:198,y:0,z:248};
    s.teleport({...p,x:194});g.items[id].position=p;g.run.bat.time=0;g.run.grace=0;
    tick(s,2);assert.equal(g.run.bat.id,id);g.strike();assert.equal(g.run.bat.state,'rest');
    g.run.bat.time=0;tick(s,166);assert.equal(g.items[id].state,'bat');assert.ok(savePosition(store,s));const saved=readSave(store,s);
    assert.ok(saved);assert.ok(restoreSave(s,saved));assert.equal(g.items[id].state,'bat');
    tick(s,180);assert.equal(g.items[id].state,'loose');assert.ok(m.walkable(g.items[id].position));
    assert.ok(g.validSnapshot(g.snapshot()));assert.equal(g.items['magic-dot'].state,'loose');
  }
}));
test('walk seeded quests from spawn to victory using only the trail, movement and aimed use',run((s,g)=>{
  const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
  const walk=(p,next)=>{
    for(let t=0;t<240&&dist(s.position,p)>.12;t++){
      // A dragon can cover a corner. Only skip past it if the next step
      // is in sight, or the walker will run straight into the adjoining wall.
      if(next&&g.run.dragons.some(d=>Math.abs(d.y-p.y)<1&&dist(p,d)<3.16)
        &&g.visible({...s.position,y:s.position.y+1},{...next,y:next.y+1},8))return;
      s.yaw=Math.atan2(s.position.x-p.x,s.position.z-p.z);
      if(g.run.bat.state==='swoop')g.strike();
      s.step({forward:true,run:true});
    }
    assert.ok(dist(s.position,p)<.2,JSON.stringify([g.run.seed,s.position,p,g.events.slice(-3)]));
  };
  // Include three free keys, a vaulted key, Yellow's hall, two separate
  // vaults on one quest and the far eastern Purple room.
  for(const seed of [0,1,4,5,7,2,6,11,14,109]){
    g.newAdventure(seed,'story');const trail=new Breadcrumbs(s);
    for(let turn=0;turn<24&&(seed===1||seed===4?!g.run.discovered:!g.won);turn++){
      const goal=objective(g);
      trail.update({breadcrumbs:true,breadcrumbDestination:'quest'});
      assert.ok(trail.points.length,JSON.stringify([s.position,goal,trail.status]));
      const route=trail.points;
      for(let i=0;i<route.length;i++){
        const p=route[i];
        if(p.y>s.position.y+.35&&g.ladder.state==='deployed'){
          assert.match(g.startClimb(),/W climbs/);
          for(let j=0;j<550&&g.climb;j++){
            trail.update({breadcrumbs:true,breadcrumbDestination:'quest'});
            assert.match(trail.guidance('quest'),/W to climb/);
            s.step({forward:true});
          }
          tick(s,6);while(i<route.length&&route[i].y>p.y-.1)i++;
          continue;
        }
        if(i>=route.length-2&&dist(s.position,goal.point)<1.7)break;
        walk(p,i<route.length-2&&route[i+1]);
      }
      tick(s,3);
      if(goal.id==='plaque'){
        assert.ok(g.run.discovered&&g.gates['S-DOT']);
        assert.ok(savePosition(store,s));assert.ok(restoreSave(s,readSave(store,s)));
        assert.ok(g.run.discovered&&g.won);assert.equal(objective(g),null);
        break;
      }
      if(goal.id===g.ladder.wallId){assert.match(g.recover(),/folded and recovered/);continue;}
      const item=g.items[goal.id],box=s.geometry.boxes.find(b=>b.id===goal.id);
      if(box?.kind==='L'&&g.ladder.state==='packed')assert.ok(g.selectSlot(g.ladder.slot));
      const point=item?{...item.position,y:item.position.y+.24}:{x:box.x+box.w/2,y:box.y+Math.min(1,box.height*.6),z:box.z+box.d/2};
      const target=aim(s,point);
      assert.equal(target?.id,goal.id,JSON.stringify([seed,s.position,point,goal,target]));
      g.use(target);assert.ok(g.validSnapshot(g.snapshot()));
      if(turn===2){assert.ok(savePosition(store,s));assert.ok(restoreSave(s,readSave(store,s)));}
    }
    assert.ok(g.won,seed);assert.equal(g.run.captures,0);
    if(seed===1||seed===4)assert.ok(g.run.discovered);
  }
}));
test('all exposed floor edges lead to a stair flight or solid masonry',run(s=>{
  const {floorLayers,levels,stairs}=s.geometry;
  for(const [l,cells] of floorLayers.entries())for(const k of cells){
    const [x,z]=k.split(',').map(Number);
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const a=x+dx,b=z+dz;if(cells.has(a+','+b))continue;
      const p={x:a+.5,y:levels[l]+.03,z:b+.5};
      if(stairs.some(t=>Math.abs(p.x-t.x)<1.5&&p.z>Math.min(t.start,t.end)&&p.z<Math.max(t.start,t.end)))continue;
      assert.ok(!s.canOccupy(p),'Unsealed edge at '+[l,a,b]);
    }
  }
}));
test('a sustained sprint shortens clear stretches and stops at a wall',run((s,g)=>{
  g.newAdventure(42);s.teleport({x:130.5,y:.03,z:243.5,yaw:0});
  tick(s,300,{forward:true,run:true});assert.ok(s.position.z<209);
  tick(s,120,{forward:true,run:true});assert.ok(s.position.z>203&&s.position.z<204);assert.equal(s.sprint,0);
}));
test('immediate safety recovery moves to the open side of a sealed gate after a load',run((s,g)=>{
  g.newAdventure(7);
  s.teleport({x:171.5,y:.03,z:228.34,yaw:0,pitch:.32});
  assert.ok(savePosition(store,s));assert.ok(restoreSave(s,readSave(store,s)));
  const items=g.snapshot().items;
  s.unstick();
  assert.ok(s.position.z>230);
  assert.equal(g.gates['G-Y'],false);assert.ok(g.run.grace>0);
  assert.deepEqual(g.snapshot().items,items);
}));
test('lantern stars are reachable without locks, survive reload and leave both hands alone',run((s,g,m)=>{
  g.newAdventure('stars');g.giveItem('ladder');
  const b=new Breadcrumbs(s),guide={breadcrumbs:true,breadcrumbDestination:'stars'};
  for(const [i,star] of STARS.entries()){
    assert.equal(m.region(star),m.home);
    b.update(guide);assert.ok(b.points.length);
    assert.equal(objective(g,'stars').id,'star-'+star.room);
    s.teleport({...star,z:star.z+3,y:star.y+.03});
    tick(s,52,{forward:true});tick(s,40);
    assert.equal(g.run.stars.length,i+1);assert.equal(g.held.id,'ladder');
    assert.equal(g.events.filter(e=>e.sound.startsWith('star')).length,1);
    assert.ok(savePosition(store,s));assert.ok(restoreSave(s,readSave(store,s)));
    assert.equal(g.run.stars[i],star.room);
  }
  assert.ok(completed(g.run));b.update(guide);
  assert.equal(b.points.length,0);assert.match(b.status,/fully lit/);
  const previous=JSON.parse(store.data);
  for(const bad of [['MAG','MAG','MAG'],['castle'],4,null]){
    previous.game.run.stars=bad;assert.equal(restoreSave(s,previous),false);
  }
  delete previous.game.run.stars;
  assert.ok(restoreSave(s,previous));assert.ok(!completed(g.run));
}));
test('a save from an unknown world revision is left alone',run((s,g)=>{
  g.newAdventure(123);assert.ok(savePosition(store,s));
  const future={...JSON.parse(store.data),layoutRevision:'future-kingdom'};
  store.data=JSON.stringify(future);
  assert.equal(readSave(store,s),null);
  assert.deepEqual(JSON.parse(store.data),future);
}));
test('the end of a short quest trail explains the gate and pedestal actions',run((s,g,m)=>{
  g.newAdventure(1);g.giveItem('yellow-key');
  const b=new Breadcrumbs(s),settings={breadcrumbs:true,breadcrumbDestination:'quest'};
  const go=p=>{s.teleport({...p,y:.03});b.update(settings);return b.guidance('quest');};
  assert.match(go(objective(g).point),/E to unlock/);
  g.use({box:s.geometry.boxes.find(b=>b.id==='G-Y')});g.giveItem('chalice');
  assert.match(go(objective(g).point),/E to return/);
}));
test('a bad creature snapshot never replaces the last good checkpoint',run((s,g)=>{
  g.newAdventure(3);assert.ok(savePosition(store,s));const previous=store.data;
  g.run.dragons[0].state='windup';g.run.dragons[0].duration=0;
  assert.equal(savePosition(store,s),false);assert.equal(store.data,previous);
  assert.ok(restoreSave(s,readSave(store,s)));
  for(const invalid of [{thefts:-1},{discovered:true},{bat:{state:'rest',time:1e6}}]){
    const save=JSON.parse(previous);
    Object.assign(save.game.run,invalid);
    assert.equal(restoreSave(s,save),false);
  }
}));
test('the hidden chamber remains optional and recognizes a real Dot crossing',run((s,g)=>{
  g.newAdventure(7);
  s.teleport({x:226,y:.03,z:247.5,yaw:-Math.PI/2});
  tick(s,60,{forward:true});assert.ok(s.position.x<227);
  g.giveItem('magic-dot');g.use(aim(s,{x:227.5,y:1.5,z:247.5}));
  assert.equal(g.gates['S-DOT'],true);tick(s,310,{forward:true,run:true});
  assert.equal(g.run.discovered,true);assert.equal(g.held.id,'magic-dot');
  assert.ok(savePosition(store,s));assert.ok(readSave(store,s).game.run.discovered);
}));
