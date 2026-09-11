// Remove empty space between yellow castle and the dark labyrinth as a unit.
export const easternX=x=>x-Math.min(50,Math.max(0,x-240));
export function compactEasternWorld(world){
  const rect=r=>({...r,x:easternX(r.x),w:easternX(r.x+r.w)-easternX(r.x)});
  world.boxes=world.boxes.map(rect).filter(r=>r.w>0);
  world.floors=world.floors.map(rect).filter(r=>r.w>0);
  world.rooms=world.rooms.map(rect);
  world.stairs=world.stairs.map(s=>({...s,x:easternX(s.x),upperEntry:{...s.upperEntry,x:easternX(s.upperEntry.x)},lowerEntry:{...s.lowerEntry,x:easternX(s.lowerEntry.x)}}));
  world.floorLayers=world.floorLayers.map(cells=>new Set([...cells].flatMap(k=>{
    const [x,z]=k.split(',').map(Number);return x>=240&&x<290?[]:[`${easternX(x)},${z}`];
  })));
  world.floorCells=world.floorLayers[0];world.bounds=rect(world.bounds);
  return world;
}
