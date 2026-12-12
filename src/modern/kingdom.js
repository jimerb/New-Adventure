// Runtime authoring adapter for the complete map. Physics, rendering, navigation
// and the review drawing consume this result, never separate hand-edited maps.
import { buildReviewSlice } from './world.js';
import {compactEasternWorld} from './eastern-layout.js';
import {authorGoldMaze} from './lower-audit-layout.js';
import {rebuildUndergroundRegion} from './underground-region.js';
import {joinBlueMaze} from './blue-layout.js';
import {compactSurfaceSpacing} from './surface-spacing.js';

export const KINGDOM_VERSION='kingdom-blockout-3';
export const LEVEL_Y=[0,-5.2];
const key=(x,z)=>`${x},${z}`;
const indoor=new Set(['yellow','white','black','dark','secret']);
const shifted=(group,x,z)=>group==='yellow'||(group==='surface'&&x>=227&&x<=233&&z>=231&&z<267);
// Merge grid cells into rectangles without changing their boundaries.
function rectangles(grid) {
  const rows=new Map();
  for(const [k,value] of grid){const [x,z]=k.split(',').map(Number);if(!rows.has(z))rows.set(z,[]);rows.get(z).push([x,value]);}
  const result=[],active=new Map();
  for(const [z,row] of [...rows].sort((a,b)=>a[0]-b[0])) {
    row.sort((a,b)=>a[0]-b[0]);
    for(let i=0;i<row.length;){const [x,value]=row[i];let w=1;i++;while(i<row.length&&row[i][0]===x+w&&row[i][1]===value){w++;i++;}
      const id=`${x}/${w}/${value}`,prev=active.get(id);
      if(prev&&prev.z+prev.d===z)prev.d++;else{const r={x,z,w,d:1,value};result.push(r);active.set(id,r);}
    }
  }
  return result;
}
export function buildWorld(map) {
  const floorGrids=[new Map(),new Map()],wallGrids=[new Map(),new Map()],roofGrids=[new Map(),new Map()];
  const boxes=[],floors=[],rooms=map.rooms.map(r=>({...r,x:r.x-(r.group==='yellow'?25:0)}));
  const add=(id,r,y,height,material,extra={})=>{const b={id,...r,y,height,material,...extra};boxes.push(b);return b;};
  for(const [records,grids] of [[map.floor_rects,floorGrids],[map.walls,wallGrids]])for(const r of records) {
    for(let x=r.x;x<r.x+r.w;x++)for(let z=r.y;z<r.y+r.h;z++)grids[r.level].set(key(x-(shifted(r.group,x,z)?25:0),z),r.group);
  }
  // Re-open the relocated T junction and close its former opening.
  for(const k of floorGrids[0].keys())wallGrids[0].delete(k);
  for(let x=227;x<=234;x++)wallGrids[0].set(key(x,266),'surface');
  // End the road just west of the second blue-maze entrance (L06).
  for(let x=0;x<60;x++)for(let z=266;z<=274;z++){floorGrids[0].delete(key(x,z));wallGrids[0].delete(key(x,z));}
  for(let z=266;z<=274;z++)wallGrids[0].set(key(59,z),'surface');
  // White castle is reached through the dark labyrinth, not a surface bypass.
  const removedCauseway=[{x:127,z:275,w:7,d:137},{x:127,z:412,w:87,d:7}];
  for(const r of removedCauseway)for(let x=r.x;x<r.x+r.w;x++)for(let z=r.z;z<r.z+r.d;z++){
    floorGrids[0].delete(key(x,z));wallGrids[0].delete(key(x,z));
  }
  for(let x=128;x<=132;x++){floorGrids[0].delete(key(x,274));wallGrids[0].set(key(x,274),'surface');}
  for(let z=412;z<=418;z++)wallGrids[0].set(key(213,z),'surface');
  // Break the long entrance sightline with staggered indoor maze dividers.
  // Keep the four reference quadrants and all their connecting doors intact.
  const whiteDividers=[{x:203,z:350,w:16,d:1},{x:215,z:343,w:12,d:1},{x:218,z:349,w:1,d:1}];
  for(const r of whiteDividers)for(let x=r.x;x<r.x+r.w;x++)for(let z=r.z;z<r.z+r.d;z++){
    floorGrids[0].delete(key(x,z));wallGrids[0].set(key(x,z),'white');
  }
  // The three simple southern rooms and two broad passages in the reference.
  // Coordinates here precede the accepted 50 m eastern compaction.
  const lowerSpaces=[
    {id:'GREEN',title:'Green passage · white castle approach',x:205,y:381,w:35,h:38,group:'green'},
    {id:'PURPLE',title:'Purple room',x:355,y:335,w:35,h:28,group:'purple'},
    {id:'EAST',title:'Blue passage · eastern rooms',x:355,y:363,w:35,h:68,group:'bluePassage'},
    {id:'ORANGE',title:'Orange room',x:355,y:431,w:35,h:19,group:'orange'}
  ];
  const paintFloor=(x,z,g)=>{floorGrids[0].set(key(x,z),g);wallGrids[0].delete(key(x,z));};
  for(const r of lowerSpaces){
    rooms.push({...r,level:0,ceiling_m:null});
    for(let x=r.x;x<r.x+r.w;x++)for(let z=r.y;z<r.y+r.h;z++)paintFloor(x,z,r.group);
  }
  // Short necks separate the rooms from the blue passage, as in the reference.
  for(const z of [363,430])for(let x=355;x<390;x++)if(x<370||x>374){floorGrids[0].delete(key(x,z));wallGrids[0].set(key(x,z),z===363?'purple':'orange');}
  for(let x=239;x<355;x++)for(let z=413;z<=417;z++)paintFloor(x,z,'bluePassage');
  // Build continuous outer walls only where there is no adjoining floor.
  for(const r of lowerSpaces)for(let x=r.x-1;x<=r.x+r.w;x++)for(let z=r.y-1;z<=r.y+r.h;z++){
    if((x===r.x-1||x===r.x+r.w||z===r.y-1||z===r.y+r.h)&&!floorGrids[0].has(key(x,z)))wallGrids[0].set(key(x,z),r.group);
  }
  for(let x=239;x<355;x++)for(const z of [412,418])if(!floorGrids[0].has(key(x,z)))wallGrids[0].set(key(x,z),'bluePassage');
  // Rejoin the existing magnet-room neck and remove obsolete road walls.
  for(const [k] of floorGrids[0])wallGrids[0].delete(k);
  const goldStairs=authorGoldMaze({floorGrids,wallGrids,rooms,add});
  for(let x=318;x<=322;x++)for(let z=375;z<413;z++){floorGrids[0].delete(key(x,z));wallGrids[0].delete(key(x,z));}
  for(let x=318;x<=322;x++)wallGrids[0].set(key(x,412),'surface');
  for(const [a,b] of [[239,298],[341,355]]){
    for(let x=a;x<=b;x++)for(let z=384;z<=386;z++)paintFloor(x,z,'surface');
    for(let x=a;x<=b;x++)for(const z of [383,387])if(!floorGrids[0].has(key(x,z)))wallGrids[0].set(key(x,z),'surface');
  }
  // B05 used to circle the outside of Black Castle for 150 m before
  // meeting the sealed back of the Dot recess. Take the B14–B15 return
  // across the middle instead. B06 passes independently 5.2 m below it.
  // Coordinates here are in the source grid, before the surface translation.
  for(let x=8;x<=92;x++)for(let z=8;z<=67;z++){
    if(z<20 || (x<=12&&z<61) || x<11){
      wallGrids[0].delete(key(x,z));floorGrids[0].delete(key(x,z));
    }
  }
  for(let z=61;z<=67;z++){
    floorGrids[0].delete(key(11,z));wallGrids[0].set(key(11,z),'black');
  }
  for(let x=89;x<=91;x++){
    floorGrids[0].delete(key(x,20));wallGrids[0].set(key(x,20),'black');
  }
  const gallery=[];
  for(const [left,right,top,bottom] of [[71,73,38,48],[49,73,46,48],[49,51,46,58]]){
    for(let z=top;z<=bottom;z++)for(let x=left;x<=right;x++){
      const k=key(x,z);floorGrids[0].set(k,'black');wallGrids[0].delete(k);
      gallery.push([x,z]);
    }
  }
  for(const [x,z] of gallery)for(const [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1]]){
    const k=key(x+dx,z+dz);if(!floorGrids[0].has(k))wallGrids[0].set(k,'black');
  }
  // All indoor corridors are roofed too, including the independent lower tunnel.
  const previousBlueRooms=joinBlueMaze({map,floor:floorGrids[0],wall:wallGrids[0],rooms,add});
  for(let level=0;level<2;level++)for(const [k,g] of floorGrids[level])if(level===1||indoor.has(g))roofGrids[level].set(k,g);
  for(const r of rooms)if(r.ceiling_m)for(let x=r.x;x<r.x+r.w;x++)for(let z=r.y;z<r.y+r.h;z++)roofGrids[r.level].set(key(x,z),r.group);
  for(const o of map.obstacles) {
    if(o.group==='dark'||o.group==='blue')continue; // superseded by source-derived mazes
    const cs=o.cells.map(([l,x,z])=>[l,x-(o.group==='yellow'||o.id==='H-01'?25:0),z]);
    const l=cs[0][0],xs=cs.map(c=>c[1]),zs=cs.map(c=>c[2]);
    for(const [,x,z]of cs){floorGrids[l].set(key(x,z),o.group);wallGrids[l].delete(key(x,z));if(indoor.has(o.group))roofGrids[l].set(key(x,z),o.group);}
    add(o.id,{x:Math.min(...xs),z:Math.min(...zs),w:Math.max(...xs)-Math.min(...xs)+1,d:Math.max(...zs)-Math.min(...zs)+1},LEVEL_Y[l],o.height_m,o.kind==='H'?'ledge':['G','S'].includes(o.kind)?'iron':'ladderWall',
      {kind:o.kind,dynamic:['G','S'].includes(o.kind),requires:o.requires,title:o.title,level:l});
  }
  add('L-WHITE-ENTRY',{x:218,z:346,w:1,d:3},0,1.8,'ladderWall',{kind:'L',level:0,title:'White entrance maze shortcut'});
  const stairs=[...(map.stairs??[]).filter(s=>s.id!=='ST-D2'),...goldStairs].map(s=>{
    const x=s.upper[1],sign=Math.sign(s.lower[2]-s.upper[2]);
    const start=s.upper[2]+(sign>0?1:0),end=start+sign*s.run_m,min=Math.min(start,end),max=Math.max(start,end);
    const upper={x:x+.5,y:.03,z:start-sign*.5,yaw:sign>0?Math.PI:0,pitch:-.35};
    const lower={x:x+.5,y:-5.17,z:end+sign*.5,yaw:sign>0?0:Math.PI};
    // Excavate the full flight and both landings in both layers. The lower roof
    // ends at the bottom opening; the upper floor ends at the top opening.
    for(let xx=x-1;xx<=x+1;xx++)for(let z=min-1;z<=max;z++)for(let l=0;l<2;l++){
      floorGrids[l].delete(key(xx,z));wallGrids[l].delete(key(xx,z));roofGrids[l].delete(key(xx,z));
    }
    const group=s.id.startsWith('ST-B')?'black':'dark';
    for(let xx=x-1;xx<=x+1;xx++){
      floorGrids[0].set(key(xx,Math.floor(upper.z)),group);
      floorGrids[1].set(key(xx,Math.floor(lower.z)),group);
    }
    for(let i=0;i<29;i++){
      const a=start+sign*i*s.run_m/29,b=start+sign*(i+1)*s.run_m/29,top=-(i+1)*s.rise_m/29;
      add(`${s.id}-tread-${i}`,{x:x-1,z:Math.min(a,b),w:3,d:Math.abs(b-a)},-5.5,top+5.5,'stair',{stair:true,level:1});
    }
    for(const xx of [x-2,x+2])add(`${s.id}-side-${xx}`,{x:xx,z:min,w:1,d:max-min},-5.5,12,'black',{kind:'F',level:0,stairShell:true});
    add(`${s.id}-roof`,{x:x-1,z:min-1,w:3,d:max-min+2},4.2,.35,'ceiling',{roof:true,level:0});
    // A slab and wall above the lower landing keep the surface from becoming
    // an accidental second entrance into the lower crossing.
    add(`${s.id}-lower-lintel`,{x:x-1,z:Math.floor(lower.z),w:3,d:1},-1,7.5,group,{kind:'F',level:0,stairShell:true});
    return {...s,upperEntry:upper,lowerEntry:lower,start,end,x:x+.5};
  });
  // The ST-B1 enclosure bisects one original east-side lane. Give that lane a
  // three-metre connection to the adjacent gallery rather than strand a pocket.
  for(let x=52;x<=53;x++)for(let z=35;z<=37;z++){
    floorGrids[0].set(key(x,z),'black');wallGrids[0].delete(key(x,z));roofGrids[0].set(key(x,z),'black');
  }
  for(let l=0;l<2;l++) {
    for(const r of rectangles(floorGrids[l])){const {value:group,...rect}=r;floors.push({...rect,group,level:l,y:LEVEL_Y[l]});add(`floor-${l}-${floors.length}`,rect,LEVEL_Y[l]-.3,.3,indoor.has(group)?'hallFloor':'floor',{floor:true,level:l});}
    for(const r of rectangles(wallGrids[l])){const {value:group,...rect}=r;add(`wall-${l}-${boxes.length}`,rect,LEVEL_Y[l],l===0&&indoor.has(group)?6.5:l===1?4.2:3.6,group,{kind:'F',level:l});}
    for(const r of rectangles(roofGrids[l])){const {value,...rect}=r;add(`roof-${l}-${boxes.length}`,rect,LEVEL_Y[l]+4.2,.35,'ceiling',{roof:true,level:l});}
  }
  // Keep the accepted interaction circuit and its saved checkpoints available.
  for(const b of buildReviewSlice(map).boxes)if((b.reviewOnly&&!b.id.startsWith('review-boundary'))||b.id==='home-pedestal')boxes.push({...b,level:0});
  const world=rebuildUndergroundRegion(compactEasternWorld({version:KINGDOM_VERSION,layoutRevision:'gold-audit-6',removedCauseway,migrationAreas:[...whiteDividers,{x:218,z:346,w:1,d:3}],boxes,floors,rooms,stairs,levels:LEVEL_Y,
    floorLayers:floorGrids.map(g=>new Set(g.keys())),floorCells:new Set(floorGrids[0].keys()),
    bounds:{x:0,z:0,w:400,d:460}}));
  world.previousBlueRooms=previousBlueRooms;
  world.placementSource={rooms:map.rooms,sockets:map.randomization.sockets,items:map.randomization.random_items};
  return compactSurfaceSpacing(world);
}
