// Fixed Milestone 2 fixture. Randomized placement starts in Milestone 4.
import { layoutPosition } from './layout.js';
import { MagnetPull } from './magnet.js';
import {compactPoint} from './surface-spacing.js';
export const ITEM_DEFS = Object.freeze({
  ladder: { name:'Folding ladder', color:0xa67c45 },
  sword: { name:'Sword', color:0xcbd6d9 },
  'yellow-key': { name:'Yellow key', color:0xf0c553 },
  'white-key': { name:'White key', color:0xe4e9e6 },
  'black-key': { name:'Black key', color:0x525d66 },
  chalice: { name:'Chalice', color:0xffd373 },
  'magic-dot': {name:'Magic Dot',color:0xdcecf4},
  magnet: {name:'Magnet',color:0x994d43},
});
const START = {
  ladder:{x:78.8,y:0,z:196.4}, sword:{x:79,y:0,z:198.6},
  'yellow-key':{x:83.5,y:0,z:197.5}, chalice:{x:83.2,y:0,z:198.7},
  'white-key':{x:230.5,y:0,z:244}, 'black-key':{x:231,y:0,z:222},
};
const copy=o=>JSON.parse(JSON.stringify(o));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t});
const itemPoints=item=>(['ladder','sword'].includes(item.id)?[.24,.64]:[.24]).map(y=>({...item.position,y:item.position.y+y}));
export class Interactions {
  constructor(sim) { this.sim=sim;this.magnet=new MagnetPull(this);this.reset(); }
  reset() {
    this.items=Object.fromEntries(Object.entries(START).map(([id,position])=>[id,{id,state:'loose',position:layoutPosition(position)}]));
    this.items['magic-dot']={id:'magic-dot',state:'loose',position:{x:15.5,y:0,z:65.5}};
    if(this.sim.geometry.layoutRevision==='surface-audit-10')for(const item of Object.values(this.items))item.position=compactPoint(item.position);
    this.items.magnet={id:'magnet',state:'loose',position:{...(this.sim.geometry.lowerTargets?.magnet??{x:220.5,y:0,z:440.5})}};
    this.gates=Object.fromEntries(this.sim.geometry.boxes.filter(b=>b.dynamic).map(b=>[b.id,false]));this.won=false;this.climb=null;this.preview=null;
    this.reclaimedKeys=[];this.magnet.clear();
    for(const id of Object.keys(this.gates))this.sim.setGate(id,false);
  }
  get held() { return Object.values(this.items).find(i=>i.state==='held')??null; }
  get ladder() { return this.items.ladder; }
  itemPosition(id){return this.magnet.flight?.id===id?this.magnet.flight.position:this.items[id]?.position;}
  landingSpots(id) {
    const p=this.sim.position,spots=[];
    for(const distance of [1.15,.85,1.5])for(const angle of [0,.5,-.5,1,-1,Math.PI]){
      const yaw=this.sim.yaw+angle,x=p.x-Math.sin(yaw)*distance,z=p.z-Math.cos(yaw)*distance;
      const y=this.sim.supportHeight(x,z,p.y+.2),spot={x,y,z};
      if(y===null||Math.abs(y-p.y)>.25||!this.validLoose(spot,id)||!this.sim.canOccupy({...spot,y:y+.035},.28,.95))continue;
      if(this.ladder.state==='deployed'&&this.ladderPath(this.ladder.wallId).some(q=>dist(q,spot)<.7))continue;
      if(!this.visible({...p,y:p.y+.7},{x,y:y+.3,z},2))continue;
      spots.push(spot);
    }
    return spots;
  }
  giveItem(id) {
    const item=this.items[id];if(!item)return 'Choose an item.';
    if(this.climb)return 'Finish the ladder crossing before moving equipment.';
    if(!this.sim.grounded)return 'Stand on safe footing before moving equipment.';
    if(this.held?.id===id)return `Already carrying ${ITEM_DEFS[id].name}.`;
    // Find somewhere for the old item before making any ownership changes.
    const old=this.held,spot=old?this.landingSpots(old.id)[0]:null;
    if(old&&!spot)return 'No clear floor for your carried item. Move to an open space first.';
    this.magnet.clear();
    if(old){old.state='loose';old.position=spot;}
    if(item.state==='seated')this.reclaimedKeys.push(id);
    if(item.state==='returned')this.won=false;
    item.state='held';delete item.position;delete item.wallId;delete item.gateId;this.preview=null;
    return `Moved ${ITEM_DEFS[id].name} to your hand.${old?` Put ${ITEM_DEFS[old.id].name} on the floor nearby.`:''} No copy created.`;
  }
  wall(id) {return this.sim.geometry.boxes.find(b=>b.id===id&&b.kind==='L');}
  // All current approved dividers run north/south. Reject unsupported shapes.
  ladderPath(id) {
    const b=this.wall(id);if(!b||(b.w!==1&&!['L-GOLD-BRIDGE','L-BLUE-ROUTE','L-01','L-02','L-03'].includes(id))||b.d<3)return null;
    const z=b.z+b.d/2,y=b.y+.03,top=b.y+b.height+.05;
    return [{x:b.x-.65,y,z},{x:b.x-.65,y:top,z},
      {x:b.x+b.w+.65,y:top,z},{x:b.x+b.w+.65,y,z}];
  }
  pathClear(path) {
    if(!path)return false;
    if(![path[0],path.at(-1)].every(p=>this.sim.canRestore({...p,yaw:0,pitch:0})))return false;
    for(let i=1;i<path.length;i++) {
      const n=Math.ceil(dist(path[i-1],path[i])/.08);
      for(let j=0;j<=n;j++)if(!this.sim.canOccupy(mix(path[i-1],path[i],j/n)))return false;
    }
    return true;
  }
  visible(origin,target,limit=3) {
    const d=dist(origin,target);if(d>limit||d<.001)return false;
    const dir={x:(target.x-origin.x)/d,y:(target.y-origin.y)/d,z:(target.z-origin.z)/d};
    const hit=this.sim.aim(origin,dir,d);
    return !hit||hit.distance>=d-.08;
  }
  target(origin,direction) {
    this.preview=null;
    if(this.climb)return {type:'climb',label:'W · continue crossing   S · reverse   Item secured to body'};
    if(this.held?.id==='magnet')return {type:'magnet',label:this.magnet.flight?`${this.magnet.flight.returning?'Returning':'Drawing'} ${ITEM_DEFS[this.magnet.flight.id].name} · settles on clear floor`:'Magnet active · look toward loose objects to draw them closer'};
    const hit=this.sim.aim(origin,direction), candidates=[];
    const sphere=(point,r)=>{
      const v={x:point.x-origin.x,y:point.y-origin.y,z:point.z-origin.z};
      const t=v.x*direction.x+v.y*direction.y+v.z*direction.z;
      if(t<0||t>3)return null;
      return Math.hypot(v.x-direction.x*t,v.y-direction.y*t,v.z-direction.z*t)<=r?t:null;
    };
    for(const item of Object.values(this.items))if(item.state==='loose'&&this.magnet.flight?.id!==item.id) {
      for(const p of itemPoints(item)) {
        const t=sphere(p,.28);
        if(t!==null&&this.visible(origin,p))candidates.push({type:'item',id:item.id,distance:t,label:`E · Pick up ${ITEM_DEFS[item.id].name}${this.held?' (put down your item first)':''}`});
      }
    }
    if(this.ladder.state==='deployed') {
      const path=this.ladderPath(this.ladder.wallId);
      for(const foot of [path[0],path.at(-1)]) {
        const p={...foot,y:foot.y+.85},t=sphere(p,.25);
        if(t!==null&&this.visible(origin,p))candidates.push({type:'ladder',id:this.ladder.wallId,distance:t,label:'W · Walk onto ladder to climb   R · Fold and recover'});
      }
    }
    if(hit?.box&&!hit.box.floor) {
      const b=hit.box;let label=b.title??'Stonework';
      if(b.kind==='L'&&this.held?.id==='ladder') {
        const path=this.ladderPath(b.id),valid=this.pathClear(path)&&this.sim.grounded;
        this.preview={wallId:b.id,path,valid};label=valid?'E · Deploy ladder at highlighted crossing':'No clearance for ladder and both landings';
      } else if(['G','S'].includes(b.kind))label=this.gates[b.id]?'Passage open':`E · Open ${b.title} with ${ITEM_DEFS[b.requires].name}`;
      else if(b.id==='home-pedestal')label=this.won?'Chalice returned · kingdom restored':'E · Place chalice on return pedestal';
      else if(b.kind==='F')label='Full wall · ladder cannot attach';
      else if(b.kind==='L')label='Approved ladder wall · bring the folding ladder';
      candidates.push({type:'box',id:b.id,box:b,distance:hit.distance,label});
    }
    return candidates.sort((a,b)=>a.distance-b.distance)[0]??null;
  }
  pickup(id) {
    if(this.climb)return 'Finish the climb first.';
    if(this.held)return 'One item at a time. Press Q to put down what you carry.';
    const item=this.items[id];if(!item||item.state!=='loose')return 'That item is unavailable.';
    if(this.magnet.flight?.id===id)return 'Wait for the object to settle.';
    const eye={...this.sim.position,y:this.sim.position.y+1.65};
    if(!itemPoints(item).some(p=>this.visible(eye,p)))return 'Move closer with a clear view of the item.';
    item.state='held';delete item.position;return `Carrying ${ITEM_DEFS[id].name}.`;
  }
  drop() {
    if(this.climb)return 'Your item is secured until you finish the climb.';
    if(!this.held)return 'Your hand is empty.';
    if(!this.sim.grounded)return 'Stand on safe footing to put down an item.';
    const p=this.sim.position,origin={...p,y:p.y+.7};
    for(const distance of [1.15,.85,.6]) {
      const x=p.x-Math.sin(this.sim.yaw)*distance,z=p.z-Math.cos(this.sim.yaw)*distance;
      const y=this.sim.supportHeight(x,z,p.y+.2),spot={x,y,z};
      if(y===null||Math.abs(y-p.y)>.25||!this.validLoose(spot,this.held.id))continue;
      if(this.ladder.state==='deployed'&&this.ladderPath(this.ladder.wallId).some(q=>Math.hypot(q.x-x,q.z-z)<.65))continue;
      if(!this.visible(origin,{x,y:y+.24,z},2))continue;
      const item=this.held;item.state='loose';item.position=spot;return `Put down ${ITEM_DEFS[item.id].name}.`;
    }
    return 'No clear floor ahead. Turn toward open floor and try again.';
  }
  validLoose(p,except,items=this.items,gates=this.gates) {
    if(!p||!['x','y','z'].every(k=>Number.isFinite(p[k])))return false;
    const floor=this.sim.supportHeight(p.x,p.z,p.y+.1);
    if(floor===null||Math.abs(floor-p.y)>.05||!this.sim.canOccupy({...p,y:p.y+.02},.28,.5,gates))return false;
    // Floor placement only: no stacking on masonry, pedestals, or other items.
    if(!(this.sim.geometry.levels??[0]).some(y=>Math.abs(p.y-y)<.05))return false;
    return Object.values(items).every(i=>i.id===except||i.state!=='loose'||dist(i.position,p)>.65);
  }
  deploy(id) {
    if(this.climb||this.held?.id!=='ladder')return 'Carry the folded ladder first.';
    const b=this.wall(id),path=this.ladderPath(id);
    if(!b||!this.sim.grounded||!this.pathClear(path))return 'Ladder placement needs a clear approved wall and both landings.';
    const p=this.sim.position,near=path.reduce((a,q)=>dist(q,p)<dist(a,p)?q:a,path[0]);
    if(dist(near,p)>2.8)return 'Move beside the highlighted ladder position.';
    if(Object.values(this.items).some(i=>i.state==='loose'&&path.some(q=>Math.hypot(q.x-i.position.x,q.z-i.position.z)<.6)))return 'Move loose items away from the ladder landings.';
    this.ladder.state='deployed';this.ladder.wallId=id;this.preview=null;
    return 'Ladder deployed. Walk toward it with W to climb; S reverses. R recovers it with an empty hand.';
  }
  startClimb() {
    if(this.climb)return 'Already climbing.';
    if(this.ladder.state!=='deployed'||!this.sim.grounded)return 'Stand beside a deployed ladder.';
    let path=this.ladderPath(this.ladder.wallId);const p=this.sim.position;
    if(dist(p,path.at(-1))<dist(p,path[0]))path=path.toReversed();
    if(dist(p,path[0])>2.4||!this.pathClear(path))return 'Move close to a clear ladder foot.';
    const approach=[{...p},path[0]];
    for(let i=0;i<=30;i++)if(!this.sim.canOccupy(mix(approach[0],approach[1],i/30)))return 'Approach the ladder from directly in front.';
    path=[{...p},...path];
    this.climb={path,progress:0,length:path.slice(1).reduce((s,q,i)=>s+dist(q,path[i]),0),safe:{...p,yaw:this.sim.yaw,pitch:this.sim.pitch}};
    return 'W climbs forward. S reverses. Your carried item is secured.';
  }
  step(input) {
    if(!this.sim.teleporting)this.magnet.step();
    // Walk onto either foot while facing into the wall; no separate attach key.
    if(!this.climb&&input.forward&&!input.back&&this.ladder.state==='deployed'&&this.sim.grounded) {
      const path=this.ladderPath(this.ladder.wallId),p=this.sim.position;
      for(const [index,sign] of [[0,1],[3,-1]]) {
        const foot=path[index];
        if(Math.abs(p.z-foot.z)<.55&&Math.abs(p.y-foot.y)<.12&&Math.abs(p.x-foot.x)<.85&&-Math.sin(this.sim.yaw)*sign>.65) {
          this.startClimb();break;
        }
      }
    }
    const c=this.climb;if(!c)return false;
    const dir=(input.forward?1:0)-(input.back?1:0),next=Math.max(0,Math.min(c.length,c.progress+dir*1.35/60));
    let left=next,point=c.path[0];
    for(let i=1;i<c.path.length;i++) {const length=dist(c.path[i-1],c.path[i]);if(left<=length){point=mix(c.path[i-1],c.path[i],length?left/length:1);break;}left-=length;point=c.path[i];}
    const moved=this.sim.moveClimber(point);
    if(moved)c.progress=next;
    if(moved&&((dir<0&&next===0)||(dir>0&&next===c.length))) {this.climb=null;this.sim.vy=0;}
    return true;
  }
  recover() {
    if(this.climb)return 'The ladder is occupied. Finish climbing before folding it.';
    if(this.held)return 'Put down your carried item before recovering the ladder.';
    if(this.ladder.state!=='deployed')return 'No ladder is deployed.';
    const path=this.ladderPath(this.ladder.wallId),p=this.sim.position;
    const eye={...p,y:p.y+1.65};
    if(!this.sim.grounded||!this.pathClear(path)||![path[0],path.at(-1)].some(q=>dist(p,q)<2.4&&this.visible(eye,{...q,y:q.y+.85})))return 'Stand at either ladder foot with clear folding space.';
    this.ladder.state='held';delete this.ladder.wallId;return 'Ladder folded and recovered.';
  }
  use(target) {
    if(this.climb)return 'W advances; S reverses. Finish the climb to interact.';
    if(!target)return 'Aim at an item, gate, ladder wall, or return pedestal.';
    if(target.type==='magnet')return 'The magnet works automatically while held. Press Q to put it down before picking up an attracted object.';
    if(target.type==='item')return this.pickup(target.id);
    if(target.type==='ladder')return this.startClimb();
    const b=target.box;if(!b)return 'Move closer.';
    if(b.kind==='L')return this.deploy(b.id);
    if(['G','S'].includes(b.kind)) {
      if(this.held?.id!==b.requires)return `This passage needs ${ITEM_DEFS[b.requires].name}.`;
      if(b.kind==='S'){this.gates[b.id]=true;this.sim.setGate(b.id,true);return 'The seal opens. You keep the Magic Dot; the chamber stays accessible.';}
      const item=this.held;item.state='seated';item.gateId=b.id;this.gates[b.id]=true;this.sim.setGate(b.id,true);
      this.reclaimedKeys=this.reclaimedKeys.filter(id=>id!==item.id);
      return `${b.title} opened. ${ITEM_DEFS[b.requires].name} stays in the opening; the passage stays clear.`;
    }
    if(b.id==='home-pedestal') {
      if(this.won)return 'The chalice is home. You can continue exploring.';
      if(this.held?.id!=='chalice')return 'Carry the chalice here and press E to place it.';
      this.held.state='returned';this.won=true;return 'The chalice is home! The kingdom is restored. Continue exploring or return to the menu.';
    }
    return b.kind==='F'?'The folding ladder only attaches to marked half walls.':b.title??'Stonework';
  }
  snapshot() {return copy({items:this.items,gates:this.gates,won:this.won,reclaimedKeys:this.reclaimedKeys});}
  validSnapshot(s) {
    if(!s||!s.items||!s.gates||typeof s.won!=='boolean')return false;
    const gates=this.sim.geometry.boxes.filter(b=>b.dynamic);
    const reclaimed=s.reclaimedKeys??[];
    if(!Array.isArray(reclaimed)||new Set(reclaimed).size!==reclaimed.length||reclaimed.some(id=>!gates.some(b=>b.kind==='G'&&b.requires===id&&s.gates[b.id])||!['held','loose'].includes(s.items[id]?.state)))return false;
    if(Object.keys(s.items).sort().join()!==Object.keys(ITEM_DEFS).sort().join()||Object.keys(s.gates).sort().join()!==gates.map(b=>b.id).sort().join()||gates.some(b=>typeof s.gates[b.id]!=='boolean'))return false;
    let held=0;
    for(const [id,item] of Object.entries(s.items)) {
      if(!item||item.id!==id||!['loose','held','deployed','seated','returned'].includes(item.state))return false;
      if(item.state==='held')held++;
      if(item.state==='loose'&&!this.validLoose(item.position,id,s.items,s.gates))return false;
      if(item.state!=='loose'&&item.position!==undefined)return false;
      if(item.state==='deployed'&&(id!=='ladder'||!this.pathClear(this.ladderPath(item.wallId))))return false;
      if(item.state!=='deployed'&&item.wallId!==undefined)return false;
      if(item.state==='seated'&&!gates.some(b=>b.kind==='G'&&b.id===item.gateId&&b.requires===id))return false;
      if(item.state!=='seated'&&item.gateId!==undefined)return false;
      if(item.state==='returned'&&id!=='chalice')return false;
    }
    return held<=1&&gates.filter(b=>b.kind==='G').every(b=>s.gates[b.id]===(s.items[b.requires].state==='seated'||reclaimed.includes(b.requires)))&&s.won===(s.items.chalice.state==='returned');
  }
  restore(s) {if(!this.validSnapshot(s))return false;this.items=copy(s.items);this.gates={...s.gates};this.won=s.won;this.reclaimedKeys=[...(s.reclaimedKeys??[])];this.magnet.clear();this.climb=null;this.preview=null;for(const [id,open] of Object.entries(this.gates))this.sim.setGate(id,open);return true;}
}

