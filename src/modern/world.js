// Single source: map 1.1. Renderer and physics consume these same boxes.
// Coordinates: map x -> X, map y -> Z; metres throughout.
import { compactLayout, layoutPosition } from './layout.js';
import {compactPoint,roadPoint} from './surface-spacing.js';
export const SLICE = { x: 15, z: 145, w: 243, d: 130 };
export const ENTRIES = {
  approach: { title: 'Yellow approach', x: 230.5, y: 0.03, z: 247, yaw: 0 },
  gatehouse: { title: 'Roofed gatehouse · YG', x: 230.5, y: 0.03, z: 225, yaw: 0 },
  blue: { title: 'Blue labyrinth · L06', x: 90.5, y: 0.03, z: 225, yaw: 0 },
  corner: { title: 'Blue maze junction · L07', x: 90.5, y: 0.03, z: 204, yaw: 0 },
  stair: { title: 'Stair test · YG', x: 224, y: 0.03, z: 225, yaw: 0 },
  ledge: { title: 'Hop ledge · H-01', x: 237, y: 0.03, z: 270.5, yaw: -Math.PI / 2 },
  dark: { title: 'Lantern test · Y12', x: 215.5, y: 0.03, z: 205, yaw: 0 },
  ladder: { title: 'Outdoor ladder circuit · L-02', x: 79, y: 0.03, z: 197.5, yaw: -Math.PI/2 },
  indoor: { title: 'Indoor ladder clearance · test divider', x: 233, y: 0.03, z: 218.5, yaw: -Math.PI/2 },
};
for(const [id,p] of Object.entries(ENTRIES))ENTRIES[id]=roadPoint(compactPoint(layoutPosition(p)));
const cellKey = (x, z) => `${x},${z}`;
function clip(r) {
  const x = Math.max(r.x, SLICE.x), z = Math.max(r.y, SLICE.z);
  const w = Math.min(r.x + r.w, SLICE.x + SLICE.w) - x;
  const d = Math.min(r.y + r.h, SLICE.z + SLICE.d) - z;
  return w > 0 && d > 0 ? { x, z, w, d } : null;
}
export function buildReviewSlice(map) {
  const boxes = [], floors = [], floorCells = new Set(), solidCells = new Set();
  const add = (id, r, y, height, material, extra = {}) => {
    const b = { id, ...r, y, height, material, ...extra }; boxes.push(b); return b;
  };
  const cells = (r, set) => {
    for (let x = r.x; x < r.x + r.w; x++) for (let z = r.z; z < r.z + r.d; z++) set.add(cellKey(x, z));
  };
  const eligible = r => r.level === 0 && (['blue', 'yellow'].includes(r.group) || (r.group === 'surface' && ((r.y >= 266 && r.y < 274) || (r.x >= 228 && r.x <= 232 && r.y >= 231 && r.y < 267))));
  for (const [i, f] of map.floor_rects.entries()) {
    if (!eligible(f)) continue;
    const r = clip(f); if (!r) continue;
    floors.push({ ...r, group: f.group }); cells(r, floorCells);
    add(`floor-${i}`, r, -0.3, 0.3, f.group === 'yellow' ? 'hallFloor' : 'floor', { floor: true });
  }
  for (const w of map.walls) {
    if (!eligible(w)) continue;
    const r = clip(w); if (!r) continue;
    cells(r, solidCells);
    add(w.id, r, 0, w.group === 'yellow' ? 6.5 : w.height_m, w.group, { sourceId: w.id, kind: 'F' });
  }
  for (const o of map.obstacles) {
    const cs = o.cells.filter(([level,x,z]) => level === 0 && x >= SLICE.x && x < SLICE.x + SLICE.w && z >= SLICE.z && z < SLICE.z + SLICE.d);
    if (!cs.length) continue;
    for (const [, x, z] of cs) {
      const r = { x, z, w: 1, d: 1 }; cells(r, floorCells);
      add(`${o.id}-floor-${x}-${z}`, r, -0.3, 0.3, 'floor', { floor: true });
    }
    const xs = cs.map(c => c[1]), zs = cs.map(c => c[2]);
    const r = { x: Math.min(...xs), z: Math.min(...zs), w: Math.max(...xs)-Math.min(...xs)+1, d: Math.max(...zs)-Math.min(...zs)+1 };
    if (o.id === 'G-Y') add(o.id, r, 0, 4.2, 'iron', { kind: 'G', dynamic: true, title: 'Yellow gate', requires: 'yellow-key' });
    else add(o.id, r, 0, o.height_m, o.kind === 'H' ? 'ledge' : 'ladderWall', { kind: o.kind, title: o.title });
  }
  // Seal omitted-region exits and exposed floor edges. No invisible boundaries.
  const caps = new Map();
  for (const k of floorCells) {
    const [x,z] = k.split(',').map(Number);
    for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const n = cellKey(x+dx,z+dz);
      if (!floorCells.has(n) && !solidCells.has(n)) caps.set(n,{x:x+dx,z:z+dz,w:1,d:1});
    }
  }
  for (const [k,r] of caps) add(`review-boundary-${k}`, r, 0, 3.6, 'boundary', { kind: 'F', reviewOnly: true });
  const rooms = map.rooms.filter(r => ['yellow','blue'].includes(r.group));
  for (const r of rooms.filter(r => r.ceiling_m)) add(`roof-${r.id}`, {x:r.x,z:r.y,w:r.w,d:r.h}, 4.2, 0.35, 'ceiling', { roof:true });
  // Y01 is one metre long: close its roof as well as both adjoining rooms.
  add('roof-Y01',{x:229,z:210,w:3,d:2},4.2,0.35,'ceiling',{roof:true});
  // Physical six-riser test flight, in unused gatehouse floor, no teleport/ramp proxy.
  for (let i=0;i<6;i++) add(`test-stair-${i+1}`,{x:222.5,z:223-i*0.5,w:3,d:0.5},0,(i+1)*0.18,'stair',{reviewOnly:true});
  add('test-stair-landing',{x:222.5,z:218,w:3,d:2.5},0,1.08,'stair',{reviewOnly:true});
  // Small enclosed photometric bay inside the yellow hall, separate from future catacombs.
  add('light-bay-east',{x:218.5,z:194,w:0.5,d:13},0,4.2,'yellow',{reviewOnly:true});
  add('light-bay-south',{x:212,z:207,w:7,d:0.5},0,4.2,'yellow',{reviewOnly:true});
  // North entrance into this bay is open at z193; entry point is for quick light comparisons.
  add('home-pedestal',{x:230,z:196,w:1,d:1},0,0.85,'pedestal',{title:'Return pedestal'});
  add('L-review-indoor',{x:235,z:217,w:1,d:3},0,1.8,'ladderWall',{kind:'L',reviewOnly:true,title:'Indoor test divider'});
  return compactLayout({ version: 'map-1.1-interactions-2-short-road', boxes, floors, rooms, floorCells, bounds: SLICE });
}
export { buildWorld } from './kingdom.js';
