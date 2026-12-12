import {readFileSync,writeFileSync} from 'node:fs';
import {buildWorld} from '../src/modern/world.js';
import {createSimulation} from '../src/modern/simulation.js';
import {navigationGraph,findRoutes} from '../src/modern/navigation.js';
import {easternX} from '../src/modern/eastern-layout.js';
import {bluePosition} from '../src/modern/blue-layout.js';
import {compactPoint,compactZ} from '../src/modern/surface-spacing.js';
const map=JSON.parse(readFileSync('documentation/deliverables/adventure-map.json'));
const world=buildWorld(map),sim=await createSimulation(world);
try {
  const locked=navigationGraph(sim,{ladder:false}),components=new Map();let count=0;
  for(const k of locked.nodes.keys())if(!components.has(k)){for(const n of findRoutes(locked,k).keys())components.set(n,count);count++;}
  for(const id in sim.game.gates){sim.game.gates[id]=true;sim.setGate(id,true);}
  const graph=navigationGraph(sim),reachable=findRoutes(graph,graph.key(0,79,197));
  const sockets=map.randomization.sockets.map(s=>{
    let x=easternX(s.x-(s.group==='yellow'||(s.level===0&&s.group==='surface'&&s.x>=227&&s.x<=233&&s.y>=231&&s.y<267)?25:0)+.5),z=s.y+.5,y=world.levels[s.level],level=s.level;
    if(s.group==='white'){x+=10;z-=16;y=-5.2;level=1;}
    if(s.group==='blue'){const p=bluePosition({x,y,z},world.previousBlueRooms);x=p.x;z=p.z;}
    ({x,y,z}=compactPoint({x,y,z}));
    const removedGap=s.group!=='yellow'&&s.x>=240&&s.x<290;
    const k=graph.key(level,x,z),valid=!removedGap&&reachable.has(k)&&sim.game.validLoose({x,y,z},null,{},sim.game.gates);
    return {id:s.id,level,x,y,z,room:s.room,valid,component:components.get(k)??null};
  });
  const dragon=navigationGraph(sim,{radius:.7,height:2.4,ladder:false});
  const distances={};
  for(const [name,l,x,z] of [['Yellow gate',0,205,230],['Black gate',0,90,124],['White gate',1,225,363],['North catacomb entrance',0,320,282],['Magnet vault',1,225,401]]){
    let k=graph.key(l,easternX(x),compactZ(z)),metres=0;while(reachable.get(k)){const e=reachable.get(k),a=graph.nodes.get(k),b=graph.nodes.get(e.from);metres+=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);k=e.from;}
    distances[name]={metres:Math.round(metres),walkSeconds:Math.round(metres/3.5),runSeconds:Math.round(metres/5.5)};
  }
  const report={version:world.version,source:'map 1.1 plus src/modern/kingdom.js',walkableCells:graph.nodes.size,reachableCells:reachable.size,lockedComponents:count,stairs:world.stairs.length,rooms:world.rooms.length,
    clearance:{playerWidth:.6,playerHeight:1.75,dragonProxyWidth:1.4,dragonProxyHeight:2.4,dragonClearCells:dragon.nodes.size,playerOnlyCells:graph.nodes.size-dragon.nodes.size,note:'Conservative stationary body-clearance proxy. Narrow retained lanes are player refuges. Creature turning, pursuit and animation remain Milestone 5.'},
    travelFromL02:distances,sockets};
  writeFileSync('documentation/reviews/kingdom-validation.json',JSON.stringify(report,null,2)+'\n');
  const color={yellow:'#bc9b5c',black:'#736081',blue:'#698bb0',white:'#c7bccb',dark:'#659084',surface:'#829979',secret:'#ac729d',new:'#658582',green:'#437b66',bluePassage:'#456e94',purple:'#76518c',orange:'#a76f45'};
  let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 510"><rect width="840" height="510" fill="#132229"/><g font-family="sans-serif" fill="#e8dfcc"><text x="20" y="25" font-size="16">Surface · 0 m</text><text x="440" y="25" font-size="16">Underground · −5.2 m</text>';
  for(let l=0;l<2;l++){
    svg+=`<g transform="translate(${20+l*420} 40)">`;
    for(const f of world.floors.filter(f=>f.level===l))svg+=`<rect x="${f.x}" y="${f.z}" width="${f.w}" height="${f.d}" fill="${color[f.group]}"/>`;
    for(const b of world.boxes.filter(b=>!b.floor&&!b.roof&&b.level===l))svg+=`<rect x="${b.x}" y="${b.z}" width="${b.w}" height="${b.d}" fill="${b.stair?'#cfb77f':b.kind==='L'?'#de9d5d':b.dynamic?'#e8c26e':'#35484f'}"/>`;
    for(const r of world.rooms.filter(r=>r.level===l))svg+=`<text x="${r.x+r.w/2}" y="${r.y-2}" text-anchor="middle" font-size="7">${r.id}</text>`;
    for(const s of world.stairs){const p=l?s.lowerEntry:s.upperEntry;svg+=`<circle cx="${p.x}" cy="${p.z}" r="2" fill="#7de5ce"/><text x="${p.x+4}" y="${p.z}" font-size="5">${s.id}</text>`;}
    svg+='</g>';
  }
  writeFileSync('documentation/reviews/kingdom-overhead.svg',svg+'</g></svg>\n');
  console.log(JSON.stringify({...report,sockets:{valid:sockets.filter(s=>s.valid).length,rejected:sockets.filter(s=>!s.valid).map(s=>s.id)}},null,2));
} finally {sim.dispose();}
