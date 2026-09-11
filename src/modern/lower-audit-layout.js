import original from '../../data/rooms.json' with {type:'json'};

// A source column is four Atari coordinate units. The 96-unit field has
// short first/last bands: 8,16,16,16,16,16,8, not seven equal-height rows.
export const SOURCE_BANDS=[2,4,4,4,4,4,2];
export const GOLD_ROOMS=['0A','09','0B'];
export const GOLD_ORIGIN={x:300,z:300}; // before eastern compaction
export const GOLD_PORTS=[
  {label:'A',from:['0A','W',1],to:['09','E',1]},
  {label:'B',from:['0A','W',3],to:['09','E',3]},
  {label:'C',from:['0A','W',5],to:['09','E',5]},
  {label:'D',from:['0A','E',1],to:['09','W',1]},
  {label:'E',from:['0A','E',3],to:['09','W',3]},
  {label:'F',from:['0A','E',5],to:['09','W',5]}
];
export function sourceCells(id){
  return original.rooms.find(r=>r.id===id).walls.flatMap((row,i)=>Array(SOURCE_BANDS[i]).fill(row));
}

export function authorGoldMaze({floorGrids,wallGrids,rooms,add}){
  const floor=floorGrids[1],walls=wallGrids[1],key=(x,z)=>`${x},${z}`;
  // Remove the earlier sealed/repaired copies and invented eastern bypass.
  for(const grid of [floor,walls])for(const k of grid.keys())if(Number(k.split(',')[0])>=280)grid.delete(k);
  for(let i=rooms.length-1;i>=0;i--)if(rooms[i].group==='dark')rooms.splice(i,1);
  const carve=(x,z,w,d)=>{for(let xx=x;xx<x+w;xx++)for(let zz=z;zz<z+d;zz++){floor.set(key(xx,zz),'dark');walls.delete(key(xx,zz));}};
  for(const [i,id] of GOLD_ROOMS.entries()){
    const z=GOLD_ORIGIN.z+i*24;
    rooms.push({id:`D${id}`,title:`Gold labyrinth ${id}`,source_room:id,level:1,group:'dark',x:300,y:z,w:40,h:24,ceiling_m:4.2});
    sourceCells(id).forEach((row,dz)=>[...row].forEach((c,dx)=>{
      (c==='#'?walls:floor).set(key(300+dx,z+dz),'dark');
    }));
  }
  carve(319,291,3,9); // original north doorway; no artificial doorway cuts
  // Opposite-screen-edge returns cannot be a flat, continuous embedding.
  // Two external return galleries expose every original side opening. They
  // intentionally add junction choices; the audit lists all six original pairs.
  for(const x of [295,340]){
    carve(x,302,5,44);
    // Preserve the band walls at the room edge, so ports remain distinguishable.
    for(let z=302;z<346;z++)if(walls.has(key(x===295?300:339,z)))walls.set(key(x===295?299:340,z),'dark');
  }
  // Room 0B leaves left/right into 0D/0C. Its original bottom wall stays solid.
  carve(295,350,5,26);carve(340,350,5,26);
  // One optional bridge-equivalent crossing, keeping the original wall footprint.
  for(let x=318;x<322;x++)for(let z=366;z<370;z++){walls.delete(key(x,z));floor.set(key(x,z),'dark');}
  add('L-GOLD-BRIDGE',{x:318,z:366,w:4,d:4},-5.2,1.8,'ladderWall',{kind:'L',level:1,title:'Original bridge crossing · gold labyrinth'});
  // Seal the exterior; source edges remain open only into explicit galleries.
  for(const k of floor.keys()){
    const [x,z]=k.split(',').map(Number);if(x<280)continue;
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])if(!floor.has(key(x+dx,z+dz))&&!walls.has(key(x+dx,z+dz)))walls.set(key(x+dx,z+dz),'dark');
  }
  // Two south-side ascents, instead of the non-original hole through 0B's bottom.
  return [
    {id:'ST-D2',upper:[0,297,384],lower:[1,297,376],rise_m:5.2,run_m:8,width_m:3},
    {id:'ST-D3',upper:[0,342,384],lower:[1,342,376],rise_m:5.2,run_m:8,width_m:3}
  ];
}
