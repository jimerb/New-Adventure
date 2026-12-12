// Build a complete reference graph directly from the collision world.
export function navigationGraph(sim,{radius=.3,height=1.75,ladder=true,gates=sim.game?.gates}={}) {
  const nodes=new Map(),edges=new Map(),key=(l,x,z)=>`${l},${Math.floor(x)},${Math.floor(z)}`;
  for(const [level,cells] of sim.geometry.floorLayers.entries())for(const cell of cells){
    const [x,z]=cell.split(',').map(Number),p={x:x+.5,y:sim.geometry.levels[level]+.03,z:z+.5};
    if(sim.canOccupy(p,radius,height,gates))nodes.set(key(level,x,z),p);
  }
  for(const k of nodes.keys()){
    const [l,x,z]=k.split(',').map(Number);edges.set(k,[]);
    for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1]]){const n=key(l,x+dx,z+dz);if(nodes.has(n))edges.get(k).push({to:n});}
  }
  const link=(a,b,via)=>{if(nodes.has(a)&&nodes.has(b)){edges.get(a).push({to:b,...via});edges.get(b).push({to:a,...via});}};
  for(const s of sim.geometry.stairs)link(key(0,s.upperEntry.x,s.upperEntry.z),key(1,s.lowerEntry.x,s.lowerEntry.z),{stair:s.id});
  return addLadders(sim,{nodes,edges,key},ladder);
}
function addLadders(sim,graph,ladder){
  if(!ladder)return graph;
  const {nodes,edges,key}=graph;
  for(const b of sim.geometry.boxes){
    if(b.kind!=='L'||(ladder!==true&&b.id!==ladder))continue;
    const path=sim.game.ladderPath(b.id);
    if(!sim.game.pathClear(path))continue;
    const a=key(b.level??0,path[0].x,path[0].z),d=key(b.level??0,path[3].x,path[3].z);
    if(!nodes.has(a)||!nodes.has(d))continue;
    // The maps belong to this route, but the unmodified edge arrays can
    // be shared across routes. Do not push into those arrays.
    edges.set(a,[...edges.get(a),{to:d,ladder:b.id}]);
    edges.set(d,[...edges.get(d),{to:a,ladder:b.id}]);
  }
  return graph;
}
// The player graph is reused in play. Only the cells within a capsule radius
// of a closed gate can change. Validation still uses the full builder above.
const floors=new WeakMap();
export function trailGraph(sim,ladder=false){
  const boxes=sim.geometry.boxes;
  let floor=floors.get(sim);
  if(!floor||floor.count!==boxes.length){
    const gates=boxes.filter(b=>b.dynamic);
    const open=Object.fromEntries(gates.map(b=>[b.id,true]));
    const graph=navigationGraph(sim,{gates:open,ladder:false});
    const affected=new Set();
    for(const gate of gates){
      for(let x=Math.floor(gate.x-.3);x<gate.x+gate.w+.3;x++)
        for(let z=Math.floor(gate.z-.3);z<gate.z+gate.d+.3;z++)
          affected.add(graph.key(gate.level??0,x,z));
    }
    floor={...graph,count:boxes.length,affected};
    floors.set(sim,floor);
  }
  const nodes=new Map(floor.nodes),edges=new Map(floor.edges);
  for(const k of floor.affected){
    if(!nodes.has(k)||sim.canOccupy(nodes.get(k)))continue;
    nodes.delete(k);
    for(const {to} of edges.get(k))edges.set(to,edges.get(to).filter(edge=>edge.to!==k));
    edges.delete(k);
  }
  return addLadders(sim,{nodes,edges,key:floor.key},ladder);
}
export function findRoutes(graph,start) {
  const parents=new Map([[start,null]]),queue=[start];
  for(let i=0;i<queue.length;i++)for(const edge of graph.edges.get(queue[i])??[])if(!parents.has(edge.to)){parents.set(edge.to,{from:queue[i],...edge});queue.push(edge.to);}
  return parents;
}
