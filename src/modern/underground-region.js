import {sealLowerCeilings} from './lower-envelope.js';
import {sourceCells} from './lower-audit-layout.js';
export const LOWER_ROOMS=[
  {id:'GREEN',source_room:'0D',title:'Green passage',x:205,y:365,group:'green'},
  {id:'MAG',source_room:'0E',title:'Blue room · magnet',x:205,y:389,group:'blue'},
  {id:'PURPLE',source_room:'1C',title:'Purple room',x:300,y:341,group:'purple'},
  {id:'EAST',source_room:'0C',title:'Blue passage',x:300,y:365,group:'bluePassage'},
  {id:'ORANGE',source_room:'1D',title:'Orange room',x:300,y:389,group:'orange'}
];
export function rebuildUndergroundRegion(world){
  const whiteFloors=world.floors.filter(f=>f.group==='white');
  const whiteBox=b=>b.x>=135&&b.x+b.w<=236&&b.z>=299&&b.z+b.d<=382;
  const moved=[];
  world.boxes=world.boxes.filter(b=>{
    if(b.id.startsWith('ST-D2')||b.id.startsWith('ST-D3'))return false;
    if(b.level===0&&b.z>=290&&!b.stairShell){
      if(whiteBox(b))moved.push({...b,x:b.x+10,z:b.z-16,y:b.roof?1.3:b.y-5.2,level:1});
      return false;
    }
    return true;
  });
  world.boxes.push(...moved);
  world.floors=world.floors.filter(f=>!(f.level===0&&f.z>=290));
  for(const k of world.floorLayers[0])if(Number(k.split(',')[1])>=290)world.floorLayers[0].delete(k);
  for(const f of whiteFloors){
    const n={...f,x:f.x+10,z:f.z-16,y:-5.2,level:1};world.floors.push(n);
    for(let x=n.x;x<n.x+n.w;x++)for(let z=n.z;z<n.z+n.d;z++)world.floorLayers[1].add(`${x},${z}`);
  }
  world.rooms=world.rooms.filter(r=>!LOWER_ROOMS.some(n=>n.id===r.id)).map(r=>r.group==='white'?{...r,x:r.x+10,y:r.y-16,level:1,ceiling_m:6.5}:r);
  world.stairs=world.stairs.filter(s=>!['ST-D2','ST-D3'].includes(s.id));
  const grid=new Map(),key=(x,z)=>`${x},${z}`;
  for(const r of LOWER_ROOMS){
    world.rooms.push({...r,w:40,h:24,level:1,ceiling_m:3.2});
    sourceCells(r.source_room).forEach((row,dz)=>[...row].forEach((c,dx)=>{if(c==='.')grid.set(key(r.x+dx,r.y+dz),r.group);}));
  }
  // Direct, level connections to the original left/right exits of room 0B.
  for(const [a,b] of [[244,249],[290,300]])for(let x=a;x<=b;x++)for(let z=375;z<=378;z++)grid.set(key(x,z),'dark');
  for(const x0 of [245,290])for(let x=x0;x<x0+5;x++)for(let z=370;z<=378;z++)grid.set(key(x,z),'dark');
  // Adjacent gallery cells must not erase the passage's side wall.
  for(let z=365;z<389;z++)if(z<375||z>378)grid.delete(key(244,z));
  // Green and blue passages connect only through the labyrinth, never beneath it.
  // Remove walls crossed by the new connections, cell by cell (never whole runs).
  const overlapsGrid=b=>{for(let x=b.x;x<b.x+b.w;x++)for(let z=b.z;z<b.z+b.d;z++)if(grid.has(key(x,z)))return true;return false;};
  world.boxes=world.boxes.flatMap(b=>{
    if(b.level!==1||b.kind!=='F'||!overlapsGrid(b))return [b];
    const cells=[];for(let x=b.x;x<b.x+b.w;x++)for(let z=b.z;z<b.z+b.d;z++)if(!grid.has(key(x,z)))cells.push({...b,id:`${b.id}-${x}-${z}`,x,z,w:1,d:1});return cells;
  });
  // The same cells create physics support, visible floor meshes and roofs.
  let serial=0;const add=(r,extra)=>world.boxes.push({id:`lower-solid-${serial++}`,...r,...extra,level:1});
  const rows=new Map();for(const [k,g] of grid){const [x,z]=k.split(',').map(Number);world.floorLayers[1].add(k);const id=`${z}/${g}`;if(!rows.has(id))rows.set(id,{z,g,xs:[]});rows.get(id).xs.push(x);}
  for(const {z,g,xs} of rows.values()){
    xs.sort((a,b)=>a-b);for(let i=0;i<xs.length;){const x=xs[i];let w=1;i++;while(i<xs.length&&xs[i]===x+w){w++;i++;}
      const r={x,z,w,d:1};world.floors.push({...r,y:-5.2,level:1,group:g});
      add(r,{y:-5.5,height:.3,material:'hallFloor',floor:true});add(r,{y:-2,height:.35,material:'ceiling',roof:true});
    }
  }
  const walls=new Map();for(const [k,g] of grid){const [x,z]=k.split(',').map(Number);for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const n=key(x+dx,z+dz);if(!world.floorLayers[1].has(n))walls.set(n,g);
  }}
  for(const [k,g] of walls){const [x,z]=k.split(',').map(Number);add({x,z,w:1,d:1},{y:-5.2,height:3.2,material:g,kind:'F'});}
  world.floorCells=world.floorLayers[0];world.layoutRevision='lower-integrity-8';
  world.lowerTargets={white:[1,225,363],maze:[1,175,294],magnet:{x:225,y:-5.2,z:401}};
  sealLowerCeilings(world);
  return world;
}
