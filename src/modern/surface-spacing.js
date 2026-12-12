// Remove empty travel bands without shrinking any room or stair flight.
export const compactZ=z=>z+27-Math.min(27,Math.max(0,z-124))-Math.min(23,Math.max(0,z-243));
export const compactPoint=p=>p?{...p,z:p.z>243&&p.z<266?242.5:compactZ(p.z)}:p;
export const ROAD_REVISION='gallery-12';
// After the outdoor join, only the L08 junction on the west road is used.
// Translate complete regions at their boundaries. Never scale their contents.
const roadX=x=>Math.max(118,x)-Math.min(34,Math.max(0,x-150))
  -Math.min(28,Math.max(0,x-217))-Math.min(16,Math.max(0,x-278));
export function roadPoint(p) {
  if(!p)return p;
  if(p.z>=243&&p.z<252&&p.y>-1) return {...p,x:Math.max(119.5,roadX(p.x))};
  const shift=p.z>=252?(p.x>=304&&p.y>-1?78:62):p.x>=185?34:0;
  return {...p,x:p.x-shift};
}
function shortenRoad(world){
  const project=r=>{
    if(r.z>=243&&r.z<252&&r.x<=304&&r.x+r.w<=305){
      if(r.x===59&&r.w===1)return {...r,x:118};
      const x=(r.floor||r.group)&&r.x===60?119:roadX(r.x);
      return {...r,x,w:roadX(r.x+r.w)-x};
    }
    if(r.level===0&&r.x>=304)return {...r,x:r.x-78};
    return roadPoint(r);
  };
  world.boxes=world.boxes.map(project).filter(r=>r.w>0);
  world.floors=world.floors.map(project).filter(r=>r.w>0);
  // A forecourt opens the last twelve metres to a full view of the gatehouse.
  // Keep the actual portcullis and the original 3 m throat inside the gate.
  for(const r of [...world.boxes,...world.floors]){
    if(r.z===231&&r.x===170&&r.w===3){r.x=164;r.w=15;}
    if(r.z===231&&r.d===12&&r.w===1&&r.material==='surface'){
      r.x+=r.x===169?-6:6;r.material='yellow';
    }
    if(r.z===243&&r.x===134&&r.w===36)r.w-=6;
    if(r.z===243&&r.x===173&&r.w===53){r.x+=6;r.w-=6;}
  }
  // The old gap compression also removed a north face of the secret room.
  // Close that face and the blind strip on the east of the lower gatehouse.
  world.boxes.push(
    {id:'secret-north',x:227,z:242,w:36,d:1,y:0,height:4.2,kind:'F',material:'secret',level:0},
    {id:'white-gate-return',x:167,z:341,w:6,d:1,y:-5.2,height:6.5,kind:'F',material:'white',level:1},
  );
  world.floorLayers=world.levels.map(()=>new Set());
  for(const r of world.floors)for(let x=r.x;x<r.x+r.w;x++)for(let z=r.z;z<r.z+r.d;z++)world.floorLayers[r.level].add(x+','+z);
  world.floorCells=world.floorLayers[0];
  world.rooms=world.rooms.map(r=>({...r,x:roadPoint({x:r.x,z:r.y,y:world.levels[r.level]}).x}));
  for(const s of world.stairs){
    s.upperEntry=roadPoint(s.upperEntry);s.lowerEntry=roadPoint(s.lowerEntry);s.x=s.upperEntry.x;
  }
  for(const k of ['white','maze'])world.lowerTargets[k][1]-=62;
  world.lowerTargets.magnet=roadPoint(world.lowerTargets.magnet);
  world.layoutRevision=ROAD_REVISION;
  return world;
}
export function compactSurfaceSpacing(world){
  const rect=b=>({...b,z:compactZ(b.z),d:compactZ(b.z+b.d)-compactZ(b.z)});
  world.boxes=world.boxes.map(rect).filter(b=>b.d>0);
  world.floors=world.floors.map(rect).filter(b=>b.d>0);
  world.rooms=world.rooms.map(r=>({...r,y:compactZ(r.y),h:compactZ(r.y+r.h)-compactZ(r.y)}));
  world.stairs=world.stairs.map(s=>({...s,start:compactZ(s.start),end:compactZ(s.end),upperEntry:compactPoint(s.upperEntry),lowerEntry:compactPoint(s.lowerEntry)}));
  for(const id of ['white','maze'])world.lowerTargets[id][2]=compactZ(world.lowerTargets[id][2]);
  world.lowerTargets.magnet=compactPoint(world.lowerTargets.magnet);
  const black=world.boxes.find(b=>b.id==='G-B');
  world.blueTrail={start:[0,130,243],goal:[0,Math.floor(black.x+black.w/2),black.z+black.d+1]};
  world.bounds=rect(world.bounds);
  return shortenRoad(world);
}
