// Validation graph derived from the built collision world. This is also the
// basis for revalidating spawn candidates when runtime randomization is added.
export function navigationGraph(sim,{radius=.3,height=1.75,ladder=true}={}) {
  const nodes=new Map(),edges=new Map(),key=(l,x,z)=>`${l},${Math.floor(x)},${Math.floor(z)}`;
  for(const [level,cells] of sim.geometry.floorLayers.entries())for(const cell of cells){
    const [x,z]=cell.split(',').map(Number),p={x:x+.5,y:sim.geometry.levels[level]+.03,z:z+.5};
    if(sim.canOccupy(p,radius,height))nodes.set(key(level,x,z),p);
  }
  for(const k of nodes.keys()){
    const [l,x,z]=k.split(',').map(Number);edges.set(k,[]);
    for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1]]){const n=key(l,x+dx,z+dz);if(nodes.has(n))edges.get(k).push({to:n});}
  }
  const link=(a,b,via)=>{if(nodes.has(a)&&nodes.has(b)){edges.get(a).push({to:b,...via});edges.get(b).push({to:a,...via});}};
  for(const s of sim.geometry.stairs)link(key(0,s.upperEntry.x,s.upperEntry.z),key(1,s.lowerEntry.x,s.lowerEntry.z),{stair:s.id});
  if(ladder)for(const b of sim.geometry.boxes.filter(b=>b.kind==='L')){
    const path=sim.game.ladderPath(b.id);if(sim.game.pathClear(path))link(key(b.level??0,path[0].x,path[0].z),key(b.level??0,path[3].x,path[3].z),{ladder:b.id});
  }
  return {nodes,edges,key};
}
export function findRoutes(graph,start) {
  const parents=new Map([[start,null]]),queue=[start];
  for(let i=0;i<queue.length;i++)for(const edge of graph.edges.get(queue[i])??[])if(!parents.has(edge.to)){parents.set(edge.to,{from:queue[i],...edge});queue.push(edge.to);}
  return parents;
}
