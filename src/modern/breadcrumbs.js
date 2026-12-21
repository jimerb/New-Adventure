import {trailGraph,findRoutes} from './navigation.js';
import {objective} from './quests.js';
const adaptiveTargets={
  quest:'Current quest',stars:'Optional · lantern stars',
  'black-key':'Unlock Black Castle','white-key':'Unlock White Castle','yellow-key':'Unlock Yellow Castle',
  sword:'Find the sword',ladder:'Find the ladder',magnet:'Find the magnet',
};
export const BREADCRUMB_TARGETS={...adaptiveTargets,blue:'Black Castle · blue maze walk', 'blue-ladder':'Blue maze · ladder shortcut',white:'White castle entrance',maze:'White castle labyrinth',yellow:'Yellow castle entrance',surface:'Nearest surface exit'};
export class Breadcrumbs {
  constructor(sim){this.sim=sim;this.signature='';this.routeKey='';this.points=[];this.status='';}
  configure(destination) {
    const s=this.sim,adaptive=Object.hasOwn(adaptiveTargets,destination);
    const goal=adaptive?objective(s.game,destination):null;
    const ladder=destination==='blue-ladder'||(adaptive?s.game.ladder.wallId:false);
    const geometry=JSON.stringify([s.game.gates,ladder]);
    const item=adaptive?s.game.items[destination]:null;
    const signature=JSON.stringify([destination,geometry,goal,item?.state,item?.slot]);
    if(signature===this.signature)return;
    this.signature=signature;this.routeKey='';
    if(geometry!==this.geometry){this.geometry=geometry;this.graph=trailGraph(s,ladder);}
    let goals=[];this.label=BREADCRUMB_TARGETS[destination];
    if(adaptive){
      if(goal){
        const p=goal.point;
        goals=[this.graph.key(p.y<-2?1:0,p.x,p.z)];this.label=goal.label;
      }else if(destination==='stars')this.label=s.game.run?'Lantern fully lit':'Start a new adventure to find stars';
      else this.label=destination==='quest'?'The kingdom is restored':
        s.game.items[destination]?.state==='packed'?'Carried · Slot '+s.game.items[destination].slot:'Already in hand';
    }else if(destination==='blue'||destination==='blue-ladder')goals=[this.graph.key(...s.geometry.blueTrail.goal)];
    else if(destination==='surface')goals=s.geometry.stairs.map(st=>this.graph.key(0,st.upperEntry.x,st.upperEntry.z));
    else {
      const p=destination==='yellow'?[0,171,230]:destination==='maze'&&s.game.gates['G-W']?s.geometry.lowerTargets.maze:s.geometry.lowerTargets.white;
      goals=[this.graph.key(...p)];
      if(destination==='maze'&&!s.game.gates['G-W'])this.label='White gate · unlock it to enter the labyrinth';
    }
    this.routes=goals.map(goal=>({goal,parents:findRoutes(this.graph,goal)}));
  }
  stairPoints(stair,from,to) {
    return this.sim.geometry.boxes.filter(b=>b.stair&&b.id.startsWith(stair.id+'-')&&b.z+b.d/2>=Math.min(from,to)&&b.z+b.d/2<=Math.max(from,to))
      .sort((a,b)=>(to>from?1:-1)*(a.z-b.z)).map(b=>({x:stair.x,y:b.y+b.height+.012,z:b.z+b.d/2}));
  }
  update(settings) {
    if(!settings.breadcrumbs){if(this.points.length)this.points=[];this.status='';this.routeKey='';return;}
    // Keep the trail intact until the climber is back on a navigable floor.
    if(this.sim.game.climb)return;
    this.configure(settings.breadcrumbDestination??'white');
    const blue=['blue','blue-ladder'].includes(settings.breadcrumbDestination),fixed=blue||['white','maze'].includes(settings.breadcrumbDestination??'white');
    const s=this.sim,p=s.position,key=this.graph.key(p.y<-2?1:0,p.x,p.z);
    const stair=s.geometry.stairs.find(st=>Math.abs(p.x-st.x)<1.5&&p.z>=Math.min(st.start,st.end)&&p.z<=Math.max(st.start,st.end));
    const routeKey=fixed?'fixed-dark-labyrinth':key+(stair?Math.round(p.z*3):'');if(routeKey===this.routeKey)return;this.routeKey=routeKey;
    const entrance=s.geometry.stairs.find(st=>st.id==='ST-D1').upperEntry;
    let starts=blue?[this.graph.key(...s.geometry.blueTrail.start)]:fixed?[this.graph.key(0,entrance.x,entrance.z)]:stair?[this.graph.key(0,stair.upperEntry.x,stair.upperEntry.z),this.graph.key(1,stair.lowerEntry.x,stair.lowerEntry.z)]:[key];
    if(!starts.some(k=>this.graph.nodes.has(k)))starts=[...this.graph.nodes].filter(([,q])=>Math.abs(q.y-p.y)<.2&&Math.hypot(q.x-p.x,q.z-p.z)<1.4).sort((a,b)=>Math.hypot(a[1].x-p.x,a[1].z-p.z)-Math.hypot(b[1].x-p.x,b[1].z-p.z)).slice(0,1).map(([k])=>k);
    const candidates=[];
    for(const start of starts)for(const route of this.routes)if(route.parents.has(start)){
      const nodes=[start],edges=[];let k=start;
      while(route.parents.get(k)){const edge=route.parents.get(k);edges.push(edge);k=edge.from;nodes.push(k);}
      candidates.push({start,nodes,edges});
    }
    candidates.sort((a,b)=>a.nodes.length-b.nodes.length);const chosen=candidates[0];
    if(!chosen){this.points=[];this.status=!this.routes.length?this.label:'No walking route to this destination with the current gates. Choose another trail.';return;}
    const points=[],first=this.graph.nodes.get(chosen.start);
    if(stair&&!fixed)points.push(...this.stairPoints(stair,p.z,first.z));
    chosen.nodes.forEach((node,i)=>{
      const q=this.graph.nodes.get(node);
      if(i&&chosen.edges[i-1].ladder){
        let path=s.game.ladderPath(chosen.edges[i-1].ladder);
        const prev=this.graph.nodes.get(chosen.nodes[i-1]);if(Math.hypot(prev.x-path[0].x,prev.z-path[0].z)>Math.hypot(prev.x-path[3].x,prev.z-path[3].z))path=[...path].reverse();
        for(let j=1;j<path.length;j++){const a=path[j-1],b=path[j],n=Math.ceil(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)*2);for(let t=0;t<n;t++)points.push({x:a.x+(b.x-a.x)*t/n,y:a.y+(b.y-a.y)*t/n,z:a.z+(b.z-a.z)*t/n});}
      }
      if(i&&chosen.edges[i-1].stair){const st=s.geometry.stairs.find(st=>st.id===chosen.edges[i-1].stair);points.push(...this.stairPoints(st,this.graph.nodes.get(chosen.nodes[i-1]).z,q.z));}
      points.push({...q,y:q.y-.018});
    });
    this.metres=0;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      this.metres+=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
    }
    this.points=points;this.status=chosen.nodes.length<3?`Arrived · ${this.label}`:`Trail → ${this.label}`;
  }
  guidance(destination) {
    if(this.sim.game.climb)return 'W to climb · S to reverse';
    if(!this.points.length||!Object.hasOwn(adaptiveTargets,destination))return this.status;
    const s=this.sim,p=s.position;
    const q=this.points.find(a=>Math.hypot(a.x-p.x,a.z-p.z)>=1.6)??this.points.at(-1);
    const label=destination==='quest'?'Trail':this.label;
    const end=this.points.at(-1),near=Math.hypot(p.x-end.x,p.z-end.z);
    if(this.metres<3&&near<2.2){
      const goal=objective(s.game,destination);
      const item=s.game.items[goal?.id];
      if(goal?.id.startsWith('star-'))return 'Walk through the star to light your lantern';
      if(item?.state==='loose'){
        const label=item.id.replace('-',' ');
        if(Math.hypot(p.x-item.position.x,p.z-item.position.z)<.56)return 'At your feet · E to take the '+label;
        return 'Look down · Aim at the '+label+' and press E';
      }
      if(s.game.ladder.wallId&&goal?.id===s.game.ladder.wallId)return s.game.recoveryHint();
      if(goal?.id==='home-pedestal')return 'Aim down at the pedestal · E to return the chalice';
      if(goal?.id==='S-DOT')return 'Face the eastern seal · E to reveal the passage';
      if(goal?.id.startsWith('G-'))return 'Face the gate · E to unlock it';
      if(goal?.id.startsWith('L-')&&s.game.has('ladder'))return s.game.ladder.state==='packed'?'Select the ladder in slot '+s.game.ladder.slot:'Aim at the low wall · E to set the ladder · W to climb';
      return 'Arrived · '+this.label;
    }
    // Use the next few metres of the legal path, even when the destination
    // itself is directly behind a wall. Heading is relative to the camera.
    const delta=Math.atan2(p.x-q.x,p.z-q.z)-s.yaw;
    const arrows=['↑','↖','←','↙','↓','↘','→','↗'];
    const direction=arrows[((Math.round(delta*4/Math.PI)%8)+8)%8];
    return label+'   '+direction+'   '+Math.round(this.metres)+' m';
  }
}
