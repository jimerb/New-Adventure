import {findRoutes} from './navigation.js';

// Destinations have room to turn. No dragon can use a stair, ladder or the
// pedestal aisle. Build routes with the body's clearance, not the player's.
const circuits=[
  [[171.5,246.5],[130.5,246.5],[145.5,247.5],[170.5,237.5],[130.5,217.5]],
  [[176.5,349.5],[152.5,355.5],[162.5,374.5],[163.5,351.5],[163.5,331.5]],
  [[90.5,162.5],[90.5,206.5],[97.5,223.5],[90.5,162.5],[90.5,127.5],[80.5,127.5],[100.5,127.5]]
];
// The narrow arch east of Yellow separates two dragon-sized road networks.
const eastRoad=[[185.5,247.5],[206.5,247.5],[220.5,247.5],[198.5,247.5]];
const cache=new WeakMap(),memory=new WeakMap();
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function nearStairs(sim,p,pad=0){
  return sim.geometry.stairs.some(s=>Math.abs(s.x-p.x)<1.65+pad&&
    p.z>=Math.min(s.upperEntry.z,s.lowerEntry.z)-pad&&p.z<=Math.max(s.upperEntry.z,s.lowerEntry.z)+pad);
}
export function sanctuary(sim,p){
  return nearStairs(sim,p,.7)||(p.y>-1&&p.x>155&&p.z<228&&p.x<190&&p.z>190);
}
export function territory(i,p,gates){
  // Leave space at the two tight inner doors. The portcullis in the other
  // direction can be crossed once its key has been used.
  return i===0?p.z>=203&&(p.x<150||p.z>=231):
    i===1?p.z>=(gates['G-W']?326:345):p.z>=(gates['G-B']?97:121);
}
export function clearBody(sim,p,gates){
  return sim.supportHeight(p.x,p.z,p.y+.1)===p.y&&sim.canOccupy({...p,y:p.y+.03},1.12,2.65,gates);
}
function network(sim,i,den,gates){
  // Only visit the connected part of this den's floor. Opening a remote
  // gate mustn't rebuild the entire kingdom in the middle of a chase.
  if(!cache.has(sim))cache.set(sim,new Map());
  const east=i===0&&den.x>181;
  const maps=cache.get(sim),gate=['G-Y','G-W','G-B'][i],id=(east?'east':i)+':'+Boolean(gates[gate]);
  if(maps.has(id))return maps.get(id);
  const floor=sim.geometry.floorLayers[den.y<0?1:0];
  const key=p=>Math.floor(p.x)+','+Math.floor(p.z);
  const nodes=new Map(),edges=new Map(),seen=new Set();
  function visit(x,z){
    const p={x,y:den.y,z},k=key(p);
    if(!seen.has(k)){
      seen.add(k);
      if(floor.has(k)&&territory(i,p,gates)&&!nearStairs(sim,p,1.4)&&clearBody(sim,p,gates))nodes.set(k,p);
    }
    return nodes.has(k)?k:null;
  }
  visit(Math.floor(den.x)+.5,den.z);
  // Map iteration includes the neighbours added by visit.
  for(const [k,{x,z}] of nodes){
    const links=[visit(x+1,z),visit(x-1,z),visit(x,z+1),visit(x,z-1)];
    edges.set(k,links.filter(Boolean).map(to=>({to})));
  }
  const stops=(east?eastRoad:circuits[i]).map(([x,z])=>nodes.get(key({x,z}))).filter(Boolean);
  const area={nodes,edges,key,stops};
  maps.set(id,area);
  return area;
}
function closest(area,p){
  const cell=area.key(p);
  if(area.nodes.has(cell))return cell;
  let best,dist=2.2;
  for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++){
    const k=area.key({x:p.x+x,z:p.z+z}),n=area.nodes.get(k);
    if(n&&distance(n,p)<dist){best=k;dist=distance(n,p);}
  }
  return best;
}
export function legalDragon(sim,d,i,den,gates){
  if(!clearBody(sim,d,gates))return false;
  if(distance(d,den)<=den.range+.1&&(!den.north||d.z>=den.north&&d.z<=den.south))return true;
  return territory(i,d,gates)&&!!closest(network(sim,i,den,gates),d);
}
export function intent(d){
  if(!memory.has(d))memory.set(d,{stop:0,until:0,route:[],rethink:0});
  return memory.get(d);
}
// Only the last sighting drives search. After reaching it, check the next
// corner along the player's last heading. Reacquisition still needs sight.
export function observe(d,p,now,role){
  const m=intent(d);
  if(!m.last||distance(m.last,p)>.55){
    const old=m.last??d;
    m.heading=Math.atan2(p.x-old.x,p.z-old.z);
    m.last={x:p.x,z:p.z};
  }
  m.until=role?now+[0,2.6,8,12][role]:0;
}
function path(area,from,to,heading){
  const start=closest(area,from),end=closest(area,to);
  if(!start||!end)return [];
  const tree=findRoutes(area,start);
  if(!tree.has(end))return [];
  const steps=[];
  for(let k=end;k;k=tree.get(k)?.from)steps.unshift(area.nodes.get(k));
  if(heading!==undefined){
    // Look a few metres beyond the corner rather than reading the hidden player.
    let last=end;
    const seen=new Set(steps);
    for(let n=0;n<5;n++){
      const cur=area.nodes.get(last);
      const score=q=>(q.x-cur.x)*Math.sin(heading)+(q.z-cur.z)*Math.cos(heading);
      const next=area.edges.get(last).map(e=>area.nodes.get(e.to)).filter(q=>!seen.has(q)&&score(q)>-.7)
        .sort((a,b)=>score(b)-score(a))[0];
      if(!next)break;
      steps.push(next);seen.add(next);last=area.key(next);
    }
  }
  return steps;
}
export function roam(game,d,i,den,role,speed,move,detour=false){
  const {sim,run:r}=game,m=intent(d),now=r.elapsed;
  const area=network(sim,i,den,game.gates);
  if(m.area!==area||m.role!==role){
    m.area=area;m.role=role;m.stop=0;m.route=[];m.rethink=0;m.destination=null;
  }
  const searching=m.last&&m.until>now;
  const dest=detour?m.detour:searching?m.last:role?area.stops[m.stop%area.stops.length]:den;
  if(!dest)return;
  if(dest!==m.destination){
    m.destination=dest;m.route=path(area,d,dest,!detour&&searching&&role>=2?m.heading:undefined);
  }
  if(now<m.rethink)return;
  while(m.route.length&&distance(m.route[0],d)<.065)m.route.shift();
  const next=m.route[0];
  if(!next){
    if(searching){d.yaw+=Math.sin(now*3)*.014;return;}
    m.stop++;m.destination=null;m.rethink=now+.64;return;
  }
  d.yaw=Math.atan2(next.x-d.x,next.z-d.z);
  if(!move(Math.min(speed/60,distance(d,next)))){
    m.destination=null;m.rethink=now+.23;m.stop++;
  }
}
// Narrow doors and ladder feet must be passable even when a warden turns
// around. Tuck the snout and let a sidestep slide past either shoulder.
export function bottleneck(sim,p){
  return !sim.canOccupy({...p,y:p.y+.03},1.83,2.65);
}
