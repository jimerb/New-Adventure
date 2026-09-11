// Approved review adjustment: remove 25 m of empty space between the blue
// galleries and yellow castle. Applied to this yellow/blue slice only.
// The full-kingdom authoring pass must retain this yellow placement.
export const ROAD_SHORTENING = 25;
export function layoutX(x) {return x-Math.min(ROAD_SHORTENING,Math.max(0,x-185));}
export function layoutPosition(p) {return {...p,x:layoutX(p.x)};}
export function compactLayout(world) {
  const rect=b=>({...b,x:layoutX(b.x),w:layoutX(b.x+b.w)-layoutX(b.x)});
  world.boxes=world.boxes.map(rect).filter(b=>b.w>0);
  world.floors=world.floors.map(rect).filter(b=>b.w>0);
  world.rooms=world.rooms.map(rect);
  world.bounds=rect(world.bounds);
  world.floorCells=new Set([...world.floorCells].flatMap(key=>{
    const [x,z]=key.split(',').map(Number);
    return x>=185&&x<210?[]:[`${layoutX(x)},${z}`];
  }));
  return world;
}
