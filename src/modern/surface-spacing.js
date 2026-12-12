// Remove empty travel bands without shrinking any room or stair flight.
export const compactZ=z=>z+27-Math.min(27,Math.max(0,z-124))-Math.min(23,Math.max(0,z-243));
export const compactPoint=p=>p?{...p,z:p.z>243&&p.z<266?242.5:compactZ(p.z)}:p;
export function compactSurfaceSpacing(world){
  const rect=b=>({...b,z:compactZ(b.z),d:compactZ(b.z+b.d)-compactZ(b.z)});
  world.boxes=world.boxes.map(rect).filter(b=>b.d>0);
  world.floors=world.floors.map(rect).filter(b=>b.d>0);
  world.rooms=world.rooms.map(r=>({...r,y:compactZ(r.y),h:compactZ(r.y+r.h)-compactZ(r.y)}));
  world.stairs=world.stairs.map(s=>({...s,start:compactZ(s.start),end:compactZ(s.end),upperEntry:compactPoint(s.upperEntry),lowerEntry:compactPoint(s.lowerEntry)}));
  world.floorLayers=world.floorLayers.map(cells=>new Set([...cells].flatMap(k=>{
    const [x,z]=k.split(',').map(Number);return compactZ(z+1)>compactZ(z)?[`${x},${compactZ(z)}`]:[];
  })));
  world.floorCells=world.floorLayers[0];
  for(const id of ['white','maze'])world.lowerTargets[id][2]=compactZ(world.lowerTargets[id][2]);
  world.lowerTargets.magnet=compactPoint(world.lowerTargets.magnet);
  world.blueTrail={start:[0,130,243],goal:[0,90,160]};
  world.bounds=rect(world.bounds);world.layoutRevision='surface-audit-10';
  return world;
}
