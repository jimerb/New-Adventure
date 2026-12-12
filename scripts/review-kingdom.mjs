import {readFileSync,writeFileSync} from 'node:fs';
import {buildWorld} from '../src/modern/world.js';
import {createSimulation,PLAYER,STEP} from '../src/modern/simulation.js';
import {navigationGraph,findRoutes} from '../src/modern/navigation.js';
import {accessFor,GENERATOR,START} from '../src/modern/quests.js';
const map=JSON.parse(readFileSync('documentation/deliverables/adventure-map.json'));
const world=buildWorld(map),sim=await createSimulation(world);
try {
  const model=accessFor(sim);
  const locked=navigationGraph(sim,{ladder:false}),components=new Map();let count=0;
  for(const k of locked.nodes.keys())if(!components.has(k)){for(const n of findRoutes(locked,k).keys())components.set(n,count);count++;}
  for(const id in sim.game.gates){sim.game.gates[id]=true;sim.setGate(id,true);}
  const graph=navigationGraph(sim),reachable=findRoutes(graph,graph.key(0,START.x,START.z));
  if(reachable.size!==graph.nodes.size)throw Error('Disconnected floor cells found');
  const candidates=new Map(model.pool.map(t=>[t.id,t]));
  const socket=(id,room,source)=>{
    const spot=candidates.get(id);
    if(!spot)return {id,room,source,valid:false};
    const {x,y,z}=spot.p,level=y<0?1:0,k=graph.key(level,x,z);
    if(!reachable.has(k))throw Error('Unreachable placement '+id);
    return {id,room,source,valid:true,level,x,y,z,component:components.get(k),lock:model.locks.get(spot.c)?.id??null};
  };
  const original=new Set(map.randomization.sockets.map(t=>t.id));
  const sockets=[
    ...map.randomization.sockets.map(t=>socket(t.id,t.room,'map')),
    ...model.pool.filter(t=>!original.has(t.id)).map(t=>socket(t.id,t.room,'runtime')),
  ];
  const dragon=navigationGraph(sim,{radius:1.12,height:2.65,ladder:false});
  const walking=navigationGraph(sim,{ladder:false});
  const routes=findRoutes(walking,walking.key(0,START.x,START.z));
  const distances={};
  for(const [name,l,x,z] of [
    ['Yellow gate',0,171,229],['Black gate',0,90,148],['White gate',1,163,340],
    ['Lower stair entrance',0,208,259],['Blue maze entrance',0,130,208],
    ['Blue room',1,163,378],['Eastern seal',0,225,247],
  ]){
    let k=walking.key(l,x,z),metres=0;
    if(!routes.has(k))throw Error('Unreachable destination '+name);
    while(routes.get(k)){
      const edge=routes.get(k),a=walking.nodes.get(k),b=walking.nodes.get(edge.from);
      metres+=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);k=edge.from;
    }
    distances[name]={metres:Math.round(metres),walkSeconds:Math.round(metres/PLAYER.walk),runSeconds:Math.round(metres/PLAYER.run)};
  }
  // Use real controller steps, including acceleration, collision and live patrols.
  // Start each leg from rest. The west guard can nudge the player sideways.
  const measuredRuns={};
  for(const [name,x,z,tx,tz] of [
    ['Yellow gate',171.5,247.5,171.5,229.5],
    ['West junction',171.5,245.3,130.5,245.3],
    ['East junction',171.5,245.3,208.5,245.3],
    ['West junction to Blue maze',130.5,244,130.5,209],
    ['L04 to Black gate',90.5,160.5,90.5,147.5],
    ['East junction to stairs',208.5,247.5,208.5,259.5],
    ['East junction to seal',208.5,247.5,225.5,247.5],
  ]){
    sim.game.newAdventure(1,'adventure');
    sim.teleport({x,y:.03,z,yaw:Math.atan2(x-tx,z-tz)});
    const distanceLeft=()=>tx===x?Math.abs(sim.position.z-tz):Math.abs(sim.position.x-tx);
    let ticks=0;
    while(ticks*STEP<8&&distanceLeft()>.08){
      sim.step({forward:true,run:true});
      ticks++;
    }
    if(distanceLeft()>.08||Math.hypot(sim.position.x-tx,sim.position.z-tz)>1||sim.game.run.captures){
      throw Error('Could not run to '+name+' in eight seconds');
    }
    measuredRuns[name]={from:[x,z],to:[tx,tz],metres:Math.hypot(tx-x,tz-z),seconds:Number((ticks*STEP).toFixed(2))};
  }
  const report={version:world.version,layout:world.layoutRevision,generator:GENERATOR,
    source:'map 1.1 plus src/modern/kingdom.js and the runtime placement pool',
    walkableCells:graph.nodes.size,reachableCells:reachable.size,lockedComponents:count,
    stairs:world.stairs.length,rooms:world.rooms.length,eligibleSockets:model.pool.length,
    clearance:{playerWidth:2*PLAYER.radius,playerHeight:PLAYER.height,dragonProxyWidth:2.24,dragonProxyHeight:2.65,
      dragonClearCells:dragon.nodes.size,playerOnlyCells:graph.nodes.size-dragon.nodes.size,
      note:'Stationary body clearance. Dragon patrols occupy only a subset of the wider lanes.'},
    travelNote:'Shortest grid walks from Yellow forecourt without ladders or encounters. Times use steady walk and base run speeds. Straight sprint can be faster.',
    travelFromStart:distances,
    timingNote:'Independent straight sprints from rest in Adventure seed 1 with active dragons. Each leg must reach its junction within eight seconds.',
    measuredRuns,sockets};
  writeFileSync('documentation/reviews/kingdom-validation.json',JSON.stringify(report,null,2)+'\n');
  const color={yellow:'#bc9b5c',black:'#736081',blue:'#698bb0',white:'#c7bccb',dark:'#cd9b41',surface:'#829979',secret:'#ac729d',new:'#658582',green:'#437b66',bluePassage:'#456e94',purple:'#76518c',orange:'#a76f45'};
  let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 610 430"><rect width="610" height="430" fill="#132229"/><g font-family="sans-serif" fill="#e8dfcc"><text x="20" y="25" font-size="16">Surface · 0 m</text><text x="319" y="25" font-size="16">Underground · −5.2 m</text>';
  for(let l=0;l<2;l++){
    svg+=`<g transform="translate(${20+l*299} 20)">`;
    for(const f of world.floors.filter(f=>f.level===l))svg+=`<rect x="${f.x}" y="${f.z}" width="${f.w}" height="${f.d}" fill="${color[f.group]}"/>`;
    for(const b of world.boxes.filter(b=>!b.floor&&!b.roof&&b.level===l))svg+=`<rect x="${b.x}" y="${b.z}" width="${b.w}" height="${b.d}" fill="${b.stair?'#cfb77f':b.kind==='L'?'#de9d5d':b.dynamic?'#e8c26e':'#35484f'}"/>`;
    for(const r of world.rooms.filter(r=>r.level===l))svg+=`<text x="${r.x+r.w/2}" y="${r.y-2}" text-anchor="middle" font-size="7">${r.id}</text>`;
    for(const s of world.stairs){const p=l?s.lowerEntry:s.upperEntry;svg+=`<circle cx="${p.x}" cy="${p.z}" r="2" fill="#7de5ce"/><text x="${p.x+4}" y="${p.z}" font-size="5">${s.id}</text>`;}
    svg+='</g>';
  }
  writeFileSync('documentation/reviews/kingdom-overhead.svg',svg+'</g></svg>\n');
  console.log(JSON.stringify({...report,sockets:{valid:sockets.filter(s=>s.valid).length,rejected:sockets.filter(s=>!s.valid).length}},null,2));
} finally {sim.dispose();}
