import {trailGraph,findRoutes} from './navigation.js';
import {hearts} from './encounters.js';

// The destination is always in front of the portcullis. The test view is
// farther back so the towers (or the underground arch) fit in the frame.
export const CASTLES={
  black:{name:'Black Castle',gate:'G-B',back:14.5,pitch:.27},
  yellow:{name:'Yellow Castle',gate:'G-Y',back:15,pitch:.27},
  white:{name:'White Castle',gate:'G-W',back:8.5,pitch:.06},
};
export function castlePoint(world,id,practice=false){
  const castle=CASTLES[id],gate=world.boxes.find(b=>b.id===castle.gate);
  return {x:gate.x+gate.w/2,y:gate.y+.03,z:gate.z+(practice?castle.back:gate.d+1.5),
    yaw:0,pitch:practice?castle.pitch:0};
}
export function visitCastle(sim,id){
  const p=castlePoint(sim.geometry,id,true);
  if(!sim.canRestore(p))return false;
  const game=sim.game;
  if(game.run){
    game.run.assisted=true;
    game.run.grace=5;
    game.run.caught=game.run.thrust=game.run.hurt=0;
    game.run.health=hearts(game.run.mode);
  }
  game.events=[];game.preview=null;
  sim.teleport(p);
  return true;
}

export const floorOf=p=>p.y<-2?1:0;
export function stairAt(world,p){
  return world.stairs.find(st=>Math.abs(p.x-st.x)<=1.5&&p.z>=Math.min(st.start,st.end)&&p.z<=Math.max(st.start,st.end));
}
function cellAt(sim,graph,p){
  const level=floorOf(p),key=graph.key(level,p.x,p.z);
  if(graph.nodes.has(key))return key;
  // During a hop or a climb the player's cell can be a solid ledge.
  // Only attach to the immediate landing, never across a wall.
  let closest=1.7,result;
  for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++){
    const k=graph.key(level,p.x+x,p.z+z),n=graph.nodes.get(k);
    if(!n)continue;
    const d=Math.hypot(p.x-n.x,p.z-n.z);
    if(d<closest&&sim.game.visible({...p,y:p.y+.5},{...n,y:n.y+.55},3)){
      closest=d;result=k;
    }
  }
  return result;
}

// Reuse the collision graph while the gates stay put. Atlas routes always
// exclude ladder links, including a ladder the player has already deployed.
const cache=new WeakMap();
export function walkingMap(sim){
  const signature=JSON.stringify(sim.game.gates);
  let data=cache.get(sim);
  if(data?.signature!==signature){
    data={signature,graph:trailGraph(sim,false)};
    cache.set(sim,data);
  }
  const p=sim.position,stair=stairAt(sim.geometry,p);
  const anchor=stair?(floorOf(p)?stair.lowerEntry:stair.upperEntry):p;
  const start=cellAt(sim,data.graph,anchor);
  if(data.start!==start||!data.reachable){
    data.start=start;
    data.reachable=start?findRoutes(data.graph,start):new Map();
  }
  return {...data,stair};
}

const length=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);
export function castleRoute(sim,id,map=walkingMap(sim)){
  const goal=castlePoint(sim.geometry,id),{graph,reachable,stair}=map;
  let key=graph.key(floorOf(goal),goal.x,goal.z);
  if(!reachable.has(key))return null;
  const steps=[];
  while(key){
    steps.push(graph.nodes.get(key));
    key=reachable.get(key)?.from;
  }
  steps.reverse();
  const p=sim.position;
  // A stair is one edge between landings. When opened mid-flight, begin
  // on the current tread instead of directing the player back up and down.
  if(stair&&steps[1]&&floorOf(steps[1])!==floorOf(steps[0]))steps.shift();
  const points=[p,...steps],stairs={};
  let metres=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    metres+=length(a,b);
    // The first step can be a partial stair. Both points may already
    // fall on the same side of the threshold used to choose the floor.
    const flight=i===1?stair:floorOf(a)!==floorOf(b)&&stairAt(sim.geometry,{x:a.x,z:(a.z+b.z)/2});
    if(flight)stairs[flight.id]=floorOf(b)?'Down':'Up';
  }
  return {id,points,metres,goal,stairs};
}

// Centre lines through the two mazes, in metres. Read in either direction
// to place signs facing the traveller. The only change of floor is ST-D1.
// The small jog on Kingdom Road passes south of the hop ledge.
export const WALKS={
  black:[[171.5,229.5],[171.5,247.5],[130.5,247.5],[130.5,205],
    [105,205],[105,197],[101,197],[101,213],[97,213],[97,221],
    [90.5,221],[90.5,148.5]],
  white:[[171.5,229.5],[171.5,247.5],[178.5,247.5],[178.5,249.5],
    [185.5,249.5],[185.5,247.5],[208.5,247.5],[208.5,259.5],[208.5,268.5],
    [208.5,281],[197,281],[197,297],[185,297],[185,321],[193,321],
    [193,329],[185.5,329],[185.5,354],[163.5,354],[163.5,340.5]]
};

// Choose only the decisions that need a direction. A turn is relative
// to the traveller, so approaching the same bend in reverse swaps the arrow.
export function signTurns(){
  const turns=[];
  for(const [id,walk] of Object.entries(WALKS)){
    const indices=id==='black'?[1,2,3,4,5,6,7,8,9,10]:[1,6,9,10,11,12,13,14,15,16,17,18];
    for(const i of indices)for(const step of [1,-1]){
      const [x,z]=walk[i],before=walk[i-step],after=walk[i+step];
      const dx=Math.sign(x-before[0]),dz=Math.sign(z-before[1]);
      const turn=dx*Math.sign(after[1]-z)-dz*Math.sign(after[0]-x);
      turns.push({x,z,level:z>268?1:0,dx,dz,turn,id:step>0?id:'yellow',
        approach:Math.hypot(x-before[0],z-before[1]),index:i,walk:id,step});
    }
  }
  return turns;
}
