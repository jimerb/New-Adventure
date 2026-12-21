import {navigationGraph,findRoutes} from './navigation.js';
import {ENTRIES} from './world.js';
import {remaining} from './starlight.js';

export const LEGACY='wayfarer-1',GENERATOR='wayfarer-2';
// The illustrated guide, practice and guided walk use these published journeys.
export const generatorFor=seed=>['1','4','5'].includes(String(seed))?LEGACY:GENERATOR;
export function randomSeed(){
  return String(100000+Math.floor(crypto.getRandomValues(new Uint32Array(1))[0]*900000/4294967296));
}
export const START={...ENTRIES.approach,z:247.5,pitch:.017};
const PEDESTAL={x:171.5,y:0,z:198};
const cache=new WeakMap();
const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z);
export function dice(seed){
  let v=2166136261;
  for(const c of String(seed))v=Math.imul(v^c.charCodeAt(0),16777619);
  return ()=>{v^=v<<13;v^=v>>>17;v^=v<<5;return (v>>>0)/4294967296;};
}
// Each post has a separate connected patrol area. Reserve the actual start
// before drawing item locations so a dragon never spawns on top of a key.
const posts=[
  {x:146,y:0,z:247.5,range:12,starts:[130.5,146,192.5,209.5]},
  {x:163.5,y:-5.2,z:354.5,range:16,north:347.5,south:360.5,starts:[152.5,163.5,175.5]},
  {x:90.5,y:0,z:127.5,range:14,north:121,south:133.5,starts:[78.5,90.5,102.5]},
];
export function dragonPosts(seed,version=generatorFor(seed)){
  const rng=dice('dens:'+seed),available=[0,1,2],classic=version===LEGACY;
  return posts.map((_,i)=>{
    const post=available.splice(classic?0:Math.floor(rng()*available.length),1)[0];
    const {x,y,z,range,north,south,starts}=posts[post];
    return {i,post,x:classic?x:starts[Math.floor(rng()*starts.length)],y,z,range,north,south};
  });
}
export function zoneName(world,p){
  const room=world.rooms.find(r=>r.level===(p.y<-2?1:0)&&p.x>=r.x&&p.x<r.x+r.w&&p.z>=r.y&&p.z<r.y+r.h);
  if(room)return room.id==='MAG'?'Blue room':room.title;
  if(p.z<150)return 'Black castle';
  if(p.z>251)return 'Lower labyrinth';
  return p.z<244?(p.x>150?'Yellow approach':'Blue maze'):p.x>=164&&p.x<179?'Yellow forecourt':'Kingdom road';
}
// Flood fill the physical floor with every lock closed. A component can be
// entered and left by the same gate or ladder. No assumed room-to-room links.
export function accessFor(sim){
  if(cache.has(sim))return cache.get(sim);
  const world=sim.geometry,game=sim.game,graph=navigationGraph(sim,{gates:{},ladder:false});
  const regions=new Map(),locks=new Map(),feet=[];
  const region=p=>regions.get(graph.key(p.y<-2?1:0,p.x,p.z));
  for(const k of graph.nodes.keys())if(!regions.has(k)){
    for(const n of findRoutes(graph,k).keys())regions.set(n,k);
  }
  const home=region(START);
  for(const b of world.boxes.filter(b=>b.kind==='G')){
    const point={x:b.x+b.w/2,y:b.y,z:b.z+b.d+1.25};
    if(region(point)!==home)throw Error('Disconnected gate '+b.id);
    locks.set(region({...point,z:b.z-.5}),{id:b.id,need:b.requires,point,parent:home});
  }
  for(const b of world.boxes.filter(b=>b.kind==='L')){
    const path=game.ladderPath(b.id);
    if(!game.pathClear(path))continue;
    let a=path[0],d=path[3];feet.push(a,d);
    if(region(a)===region(d))continue;
    if(!locks.has(region(a))&&region(a)!==home)[a,d]=[d,a];
    locks.set(region(d),{id:b.id,need:'ladder',point:a,inside:d,parent:region(a)});
  }
  const dot={x:15.5,y:0,z:92.5};
  const walkable=(p,gates=game.gates)=>{
    const c=region(p),lock=locks.get(c);
    return c===home||!!(lock&&lock.need!=='ladder'&&gates[lock.id]);
  };
  const legal=(p,items={},id)=>{
    const c=region(p);
    return !!c&&(c===home||locks.has(c))&&c!==region(dot)&&!feet.some(f=>distance(f,p)<1.25)
      &&game.validLoose(p,id,items,{})&&sim.canOccupy({...p,y:p.y+.03},.36,1.3,{});
  };
  // Project map 1.1 sockets by room. Discard retired passages, walls, rubble
  // and blocked landings. Author new sockets for the rejoined road and vaults.
  const {sockets,rooms,items}=world.placementSource,pool=[];
  function add(id,room,x,y,z){
    const p={x,y,z};if(legal(p))pool.push({id,room,p,c:region(p)});
  }
  for(const t of sockets){
    const old=rooms.find(r=>r.id===t.room),r=world.rooms.find(r=>r.id===t.room);
    if(old&&r)add(t.id,t.room,r.x+Math.floor((t.x-old.x+.5)*r.w/old.w)+.5,world.levels[r.level],r.y+Math.floor((t.y-old.y+.5)*r.h/old.h)+.5);
  }
  for(const x of [129,136,157,163,178,185,192,207,216])add('road'+x,'road',x+.5,0,247.5);
  for(const z of [239,240,241])add('start'+z,'approach',171.5,0,z+.5);
  for(const [c,lock] of locks)if(lock.inside&&c!==region(dot)){
    const p=lock.inside;
    for(const dz of [0,-1,1])add(lock.id+dz,'vault',p.x+Math.sign(p.x-lock.point.x)*2,p.y-.03,p.z+dz);
    for(const dz of [-2,0,2])for(const step of [1,2,3]){
      const x=Math.floor(lock.point.x+Math.sign(lock.point.x-p.x)*step)+.5;
      const z=Math.floor(lock.point.z+dz)+.5;
      add('landing'+lock.id+dz+'-'+step,'landing',x,world.levels[p.y<-2?1:0],z);
    }
  }
  // Preserve the old socket sequence for replays. The eastern galleries and
  // the green passage had no placements in the original map data.
  const legacyPool=pool.slice();
  for(const room of world.rooms.filter(r=>['GREEN','PURPLE','EAST','ORANGE'].includes(r.id))){
    for(const [dx,dz] of [[4,4],[9,19],[24,9],[34,4],[34,19]]){
      add(room.id+dx+'-'+dz,room.id,room.x+dx+.5,world.levels[room.level],room.y+dz+.5);
    }
  }
  const model={home,region,locks,feet,dot,legal,walkable,pool,legacyPool,items};
  cache.set(sim,model);return model;
}
export function solvable(model,items){
  const {home,region,locks,dot}=model;
  if(!items['magic-dot']?.position||distance(items['magic-dot'].position,dot)>.001)return false;
  if(!model.items.every(id=>items[id]?.position&&model.legal(items[id].position,items,id)))return false;
  const reached=new Set([home]),owned=new Set();
  for(let size=-1;size!==reached.size;){
    size=reached.size;
    for(const i of Object.values(items))if(reached.has(region(i.position)))owned.add(i.id);
    for(const [room,lock] of locks)if(reached.has(lock.parent)&&owned.has(lock.need))reached.add(room);
  }
  return model.items.every(id=>owned.has(id))&&owned.has('magic-dot')&&reached.size===locks.size+1
    &&reached.has(region(PEDESTAL));
}
function gameCanSee(sim,a,b){
  return sim.game.visible({...a,y:a.y+.5},{...b,y:b.y+.5},6);
}
export function generate(sim,seed,version=generatorFor(seed)){
  const model=accessFor(sim),{locks,home,dot}=model,rng=dice(seed),pick=a=>a[Math.floor(rng()*a.length)];
  const dragons=dragonPosts(seed,version);
  const pool=version===LEGACY?model.legacyPool:model.pool.filter(t=>dragons.every(d=>distance(t.p,d)>3.5));
  const inside=key=>[...locks].find(([,l])=>l.need===key)[0];
  for(let attempt=0;attempt<40;attempt++){
    const items={'magic-dot':{id:'magic-dot',state:'loose',position:{...dot}}};
    function place(id,filter){
      const spot=pick(pool.filter(t=>filter(t)&&Object.values(items).every(v=>distance(v.position,t.p)>1.5)));
      if(spot)items[id]={id,state:'loose',position:{...spot.p}};
    }
    if(version===GENERATOR){
      // Build a dependency tree. One, two or all three keys can be found
      // before opening a gate. A later key may also be in a ladder vault.
      const keys=['yellow-key','white-key','black-key'],opened=[];
      const roll=rng(),free=roll<.4?1:roll<.88?2:3;
      const vaults=parent=>[...locks].filter(([c,l])=>l.parent===parent&&l.inside&&c!==model.region(dot)).map(([c])=>c);
      const hidingPlace=parent=>{
        const rooms=vaults(parent);
        return rooms.length&&rng()<.38?pick(rooms):parent;
      };
      const field=t=>t.c===home&&!['approach','road'].includes(t.room);
      while(keys.length){
        const key=keys.splice(Math.floor(rng()*keys.length),1)[0];
        if(opened.length<free){
          const road=!opened.length&&rng()<.65;
          place(key,road?t=>t.room==='road':field);
        }else{
          const room=hidingPlace(pick(opened));
          place(key,t=>t.c===room&&t.room!=='landing');
        }
        opened.push(inside(key));
      }
      // Keep Yellow meaningful even if the cup is out in the labyrinth.
      const yellow=inside('yellow-key'),yellowLocked=items['yellow-key']&&model.region(items['yellow-key'].position)!==home;
      const prize=yellowLocked&&rng()<.42?pick([home,yellow]):pick(opened.filter(c=>c!==yellow));
      const room=hidingPlace(prize);
      place('chalice',room===home?field:t=>t.c===room&&t.room!=='landing'&&distance(t.p,PEDESTAL)>6);
      const nearby=rng()<.45;
      place('sword',nearby?t=>['road','approach'].includes(t.room):field);
      const outside=rng()<.65;
      place('ladder',t=>!locks.get(t.c)?.inside&&(!outside||t.c===home)&&t.room!=='approach');
      place('magnet',t=>t.room!=='landing'&&t.room!=='approach');
      // In particular, a key in a vault must never lock away its own ladder.
      if(solvable(model,items))return items;
      continue;
    }
    const order=rng()<.5?['black-key','white-key']:['white-key','black-key'];
    // Keep the final prize in the last castle. Do not send someone all the way
    // back to an emptied maze after carrying a yellow key out of its depths.
    order.splice(Math.floor(rng()*2),0,'yellow-key');
    const treasury=inside(order.at(-1));
    const vaults=[...locks].filter(([id,l])=>l.parent===treasury&&id!==model.region(dot)).map(([id])=>id);
    const vault=rng()<.45?pick(vaults):null;
    place('sword',t=>t.room==='approach');
    place(order[0],t=>t.room==='road'&&(order[0]==='black-key'?t.p.x<171:order[0]==='white-key'?t.p.x>171:Math.abs(t.p.x-171)<15));
    for(let i=1;i<3;i++)place(order[i],t=>t.c===inside(order[i-1])&&t.room!=='landing');
    place('chalice',t=>t.c===(vault??treasury));
    if(vault){
      const foot=locks.get(vault).point;
      place('ladder',t=>t.c===treasury&&distance(foot,t.p)<5&&gameCanSee(sim,foot,t.p));
    }else place('ladder',t=>t.c===home&&['road','L08','L07','D0A','MAG'].includes(t.room));
    place('magnet',t=>t.room!=='landing'&&t.room!=='approach');
    if(solvable(model,items))return items;
  }
  throw Error('No safe layout for this seed. Try a different seed.');
}

const names={'yellow-key':'Yellow key','black-key':'Black key','white-key':'White key','magic-dot':'Magic Dot',sword:'Sword',ladder:'Ladder',magnet:'Magnet',chalice:'Chalice'};
export function objective(game,want='quest'){
  const {sim,items,gates,held}=game,model=accessFor(sim),{region,locks}=model;
  const target=(point,label,id)=>({point,label,id});
  const here=locks.get(region(sim.position));
  const home=()=>target({...PEDESTAL},'Place the chalice on the pedestal','home-pedestal');
  const gate=lock=>target(lock.point,'Unlock '+names[lock.need].split(' ')[0]+' castle',lock.id);
  const seek=(id,depth=0)=>{
    if(depth>9)return null;
    const item=items[id];
    if(game.has(id)){
      if(id==='magic-dot')return target({x:225.5,y:0,z:247.5},'Find the eastern seal','S-DOT');
      if(id==='chalice')return gates['G-Y']?home():seek('yellow-key',depth+1);
      const lock=[...locks.values()].find(l=>l.need===id&&!l.inside);
      return lock&&!gates[lock.id]?gate(lock):null;
    }
    if(item.state==='deployed'){
      const path=game.ladderPath(item.wallId);
      const lock=[...locks.values()].find(l=>l.id===item.wallId);
      const near=distance(path[0],sim.position)<distance(path[3],sim.position)?path[0]:path[3];
      return target(here?.id===item.wallId?here.inside:lock?.point??near,'Recover the ladder with R',item.wallId);
    }
    const point=item.state==='bat'?game.run.bat.end:item.position;if(!point)return null;
    const c=region(point),lock=locks.get(c);
    if(lock?.inside&&game.ladder.wallId!==lock.id&&c!==region(sim.position)){
      const parent=locks.get(lock.parent);
      if(parent&&!gates[parent.id])return seek(parent.need,depth+1);
      if(game.has('ladder'))return target(lock.point,'Set the ladder against the low wall',lock.id);
      return seek('ladder',depth+1);
    }
    if(lock&&!lock.inside&&!gates[lock.id])return seek(lock.need,depth+1);
    return target(point,(item.state==='bat'?'Chase the bat · ':'Find ')+names[id]+' · '+zoneName(sim.geometry,point),id);
  };
  if(here?.inside&&game.ladder.wallId!==here.id){
    return game.has('ladder')?target(here.inside,'Set the ladder to climb out',here.id):seek('ladder');
  }
  if(want==='stars'){
    const star=remaining(game.run)[0];
    return game.run&&star?target(star,'Lantern star · '+star.label,'star-'+star.room):null;
  }
  // A chosen castle trail follows prerequisites (including other keys), then
  // continues the regular quest as soon as the selected gate opens.
  if(want.endsWith('-key')){
    const lock=[...locks.values()].find(l=>l.need===want);
    if(lock&&!gates[lock.id])return seek(want);
  }else if(want!=='quest')return seek(want);
  if(held?.id==='magic-dot'&&!gates['S-DOT'])return seek('magic-dot');
  if(held?.id.endsWith('-key')){
    const goal=seek(held.id);if(goal)return goal;
  }
  if(game.won)return gates['S-DOT']?(game.run?.discovered?null:target({x:258.5,y:0,z:247.5},'Enter the hidden chamber','plaque')):seek('magic-dot');
  if(!gates['G-Y'])return seek('yellow-key');
  return seek('chalice');
}
