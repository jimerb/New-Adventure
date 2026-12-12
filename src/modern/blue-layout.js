import {sourceCells} from './lower-audit-layout.js';
export const BLUE_MOVES={L04:[0,11],L07:[0,0],L06:[0,-11],L05:[10,-11],L08:[-10,0]};
export const BLUE_ROOMS=[['04',70,161],['07',70,185],['06',70,209],['05',30,209],['08',110,185]];
export function bluePosition(p,rooms){
  if(!p||Math.abs(p.y??0)>.2)return p;
  const r=rooms.find(r=>BLUE_MOVES[r.id]&&p.x>=r.x&&p.x<r.x+r.w&&p.z>=r.y&&p.z<r.y+r.h);
  if(!r)return p;const [dx,dz]=BLUE_MOVES[r.id];return {...p,x:p.x+dx,z:p.z+dz};
}
export function joinBlueMaze({map,floor,wall,rooms,add}){
  const key=(x,z)=>x+','+z,cells=new Map(),patches=[];
  for(const grid of [floor,wall])for(const [k,g] of grid)if(g==='blue')grid.delete(k);
  for(const [id,x,z] of BLUE_ROOMS){
    const r=rooms.find(r=>r.id==='L'+id);Object.assign(r,{x,y:z,w:40,h:24});delete r.doors;
    sourceCells(id).forEach((row,dz)=>[...row].forEach((c,dx)=>cells.set(key(x+dx,z+dz),c)));
  }
  const carve=(x,z,w,d,reason)=>{let changed=0;for(let xx=x;xx<x+w;xx++)for(let zz=z;zz<z+d;zz++){if(cells.get(key(xx,zz))==='#')changed++;cells.set(key(xx,zz),'.');}if(reason)patches.push({x,z,w,d,changed,reason});};
  const seals=[];
  for(const [k,v] of cells){if(v!=='.')continue;const [x,z]=k.split(',').map(Number);
    if(z===161&&x>=86&&x<94||z===208&&x>=126&&x<134)continue;
    if([[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dz])=>!cells.has(key(x+dx,z+dz))))seals.push([x,z]);
  }
  for(const [x,z] of seals)cells.set(key(x,z),'#');
  carve(96,215,2,4,'Ordinary route through L06 instead of a screen-edge return');
  const components=()=>{
    const unvisited=new Set([...cells].filter(([,v])=>v==='.').map(([k])=>k)),labels=new Map();let id=0;
    while(unvisited.size){const q=[unvisited.values().next().value];unvisited.delete(q[0]);labels.set(q[0],id);
      for(let i=0;i<q.length;i++){const [x,z]=q[i].split(',').map(Number);for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const k=key(x+dx,z+dz);if(unvisited.delete(k)){labels.set(k,id);q.push(k);}}}id++;
    }return {labels,count:id};
  };
  // Original wrap-only pockets receive a minimal two-metre local doorway.
  // Every removed wall cell is recorded for review.
  for(let iteration=0;iteration<20;iteration++){
    const {labels,count}=components();if(count===1)break;let best=null;
    for(const [,rx,rz] of BLUE_ROOMS)for(let x=rx+1;x<rx+38;x++)for(let z=rz+1;z<rz+22;z++)for(const horizontal of [true,false])for(let length=1;length<=4;length++){
      const w=horizontal?length:2,d=horizontal?2:length;if(x+w>=rx+40||z+d>=rz+24)continue;
      if(x<94&&x+w>86&&z<209&&z+d>175)continue;
      const a=labels.get(key(horizontal?x-1:x,horizontal?z:z-1)),b=labels.get(key(horizontal?x+w:x,horizontal?z:z+d));
      if(a===undefined||b===undefined||a===b)continue;
      let cost=0;for(let xx=x;xx<x+w;xx++)for(let zz=z;zz<z+d;zz++)if(cells.get(key(xx,zz))==='#')cost++;
      if(cost&&(!best||cost<best.cost))best={x,z,w,d,cost};
    }
    if(!best)throw new Error('Blue maze has an unresolved original wrap pocket');
    carve(best.x,best.z,best.w,best.d,'Local doorway for an original screen-wrap pocket');
  }
  const ladders=[['L-01',92,179,2,4,'Main L04 bridge shortcut'],['L-02',80,195,2,4,'L07 reviewed item crossing'],['L-03',138,195,2,4,'L08 optional crossing']];
  for(const [id,x,z,w,d,title] of ladders){carve(x,z,w,d);add(id,{x,z,w,d},0,1.8,'ladderWall',{kind:'L',level:0,title});}
  // Keep only geographical entrances; seal exterior wrap ports with masonry.
  carve(88,149,5,12);carve(128,209,5,58);
  for(const [k,v] of cells)(v==='.'?floor:wall).set(k,'blue');
  for(const x of [90,175])for(let xx=x-2;xx<=x+2;xx++){floor.delete(key(xx,266));wall.set(key(xx,266),'surface');}
  // Seal obsolete road mouths, retaining only approaches with floor to the north.
  for(let x=59;x<306;x++)if(floor.has(key(x,267))&&!floor.has(key(x,265))){floor.delete(key(x,266));wall.set(key(x,266),'surface');}
  for(const [k,g] of floor)if(g==='blue'){
    const [x,z]=k.split(',').map(Number);for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])if(!floor.has(key(x+dx,z+dz)))wall.set(key(x+dx,z+dz),'blue');
  }
  for(const r of rooms.filter(r=>r.group==='blue')){r.auditPatches=patches.filter(p=>p.x>=r.x&&p.x<r.x+r.w&&p.z>=r.y&&p.z<r.y+r.h);r.auditSeals=seals.filter(([x,z])=>x>=r.x&&x<r.x+r.w&&z>=r.y&&z<r.y+r.h);}
  return map.rooms.filter(r=>BLUE_MOVES[r.id]);
}
