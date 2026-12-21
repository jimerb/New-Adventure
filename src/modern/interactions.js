import {newRun,validRun,restoreCombat,encounterStep,attack,scareBat,cancelBat,roleFor,blackWarden} from './encounters.js';
import {generate,accessFor,randomSeed,generatorFor,START as ENTRY} from './quests.js';
import { layoutPosition } from './layout.js';
import { MagnetPull } from './magnet.js';
import {compactPoint,roadPoint,ROAD_REVISION} from './surface-spacing.js';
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
export const SLOT_COUNT=4;
const carried=item=>item?.state==='held'||item?.state==='packed';
// Pre-belt saves only recorded a single held item.
const slotOf=item=>item.slot??1;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t});
const itemPoints=item=>(item.id==='sword'?[.24,.64,1.12]:item.id==='ladder'?[.24,.64]:[.24]).map(y=>({...item.position,y:item.position.y+y}));
export class Interactions {
  multiCarry=true;
  constructor(sim) { this.sim=sim;this.magnet=new MagnetPull(this);this.reset(); }
  emit(sound,text,source){this.events.push({sound,text,source});}
  strike(){if(!scareBat(this))attack(this);}
  newAdventure(seed,mode='adventure',version){
    seed=String(seed??'').trim().slice(0,40)||randomSeed();
    version??=generatorFor(seed);
    const items=generate(this.sim,seed,version),run=newRun(seed,mode,version);
    if(!validRun(this.sim,run,{items,gates:{}}))throw Error('No safe encounter layout for this seed.');
    this.reset();this.items=items;this.run=run;
    this.sim.teleport(ENTRY);
  }
  // Stable fixture for the developer entries and the original review tour.
  reset() {
    this.events=[];this.run=null;
    this.items=Object.fromEntries(Object.entries(START).map(([id,position])=>[id,{id,state:'loose',position:layoutPosition(position)}]));
    this.items['magic-dot']={id:'magic-dot',state:'loose',position:{x:15.5,y:0,z:65.5}};
    if(this.sim.geometry.layoutRevision===ROAD_REVISION)for(const item of Object.values(this.items))item.position=roadPoint(compactPoint(item.position));
    this.items.magnet={id:'magnet',state:'loose',position:{...(this.sim.geometry.lowerTargets?.magnet??{x:220.5,y:0,z:440.5})}};
    this.gates=Object.fromEntries(this.sim.geometry.boxes.filter(b=>b.dynamic).map(b=>[b.id,false]));this.won=false;this.climb=null;this.preview=null;
    this.reclaimedKeys=[];this.magnet.clear();
    for(const id of Object.keys(this.gates))this.sim.setGate(id,false);
  }
  get held() { return Object.values(this.items).find(i=>i.state==='held')??null; }
  has(id){return carried(this.items[id]);}
  get slots(){
    const slots=Array(SLOT_COUNT).fill(null);
    for(const item of Object.values(this.items))if(carried(item))slots[slotOf(item)-1]=item.id;
    return slots;
  }
  get willSwap(){return this.held&&(!this.multiCarry||!this.slots.includes(null));}
  selectSlot(slot){
    if(this.climb||this.run?.caught)return false;
    const item=this.items[this.slots[slot-1]];
    if(!item||item.state==='held')return false;
    const old=this.held;
    old.slot=slotOf(old);old.state='packed';
    item.state='held';this.preview=null;
    return true;
  }
  cycleSlot(direction){
    const current=this.held;
    if(!current)return false;
    for(let i=1;i<SLOT_COUNT;i++){
      const slot=(slotOf(current)-1+direction*i+SLOT_COUNT)%SLOT_COUNT+1;
      if(this.selectSlot(slot))return true;
    }
    return false;
  }
  // Keep other items in their numbered slots through drops, captures and locks.
  release(item,state){
    if(item.state==='held')this.cycleSlot(1);
    delete item.slot;item.state=state;this.preview=null;
    if(!this.multiCarry&&this.held&&!Object.values(this.items).some(i=>i.state==='packed'))this.held.slot=1;
  }
  get ladder() { return this.items.ladder; }
  itemPosition(id){if(this.items[id]?.state==='bat'){const b=this.run.bat;return {x:b.x,y:b.y-.72,z:b.z};}return this.magnet.flight?.id===id?this.magnet.flight.position:this.items[id]?.position;}
  landingSpots(id,{drop=false}={}) {
    const p=this.sim.position,spots=[];
    // Against a wall, search the floor to either side before looking behind.
    const angles=drop?[0,.5,-.5,1,-1,Math.PI/2,-Math.PI/2,2,-2,2.6,-2.6,Math.PI]:[0,.5,-.5,1,-1,Math.PI];
    const path=this.ladder.state==='deployed'&&this.ladderPath(this.ladder.wallId);
    const distances=drop?[1.15,.85,.6,1.5]:[1.15,.85,1.5];
    for(const distance of distances)for(const angle of angles){
      const yaw=this.sim.yaw+angle,x=p.x-Math.sin(yaw)*distance,z=p.z-Math.cos(yaw)*distance;
      const y=this.sim.supportHeight(x,z,p.y+.2),spot={x,y,z};
      if(y===null||Math.abs(y-p.y)>.25||!this.validLoose(spot,id)||!this.sim.canOccupy({...spot,y:y+.035},.28,.95))continue;
      if(path&&path.some(q=>dist(q,spot)<.71))continue;
      if(!this.visible({...p,y:p.y+.7},{x,y:y+.3,z},2))continue;
      if(drop)return [spot];
      spots.push(spot);
    }
    return spots;
  }
  giveItem(id) {
    const item=this.items[id];if(!item)return 'Choose an item.';
    if(this.climb)return 'Finish the ladder crossing before moving equipment.';
    if(!this.sim.grounded)return 'Stand on safe footing before moving equipment.';
    if(this.held?.id===id)return `Already carrying ${ITEM_DEFS[id].name}.`;
    if(item.state==='packed'){
      return this.selectSlot(item.slot)?'Equipped '+ITEM_DEFS[id].name+'.':'Unable to switch right now.';
    }
    return this.#take(item,`Moved ${ITEM_DEFS[id].name} to your hand. No copy created.`);
  }
  #take(item,message) {
    const id=item.id;
    // Find somewhere for the old item before making any ownership changes.
    const old=this.willSwap?this.held:null;
    const slot=old?slotOf(old):this.slots.indexOf(null)+1;
    if(old&&!this.sim.grounded)return 'Land on solid ground to swap items.';
    const spot=old?this.landingSpots(old.id,{drop:true})[0]:null;
    if(old&&!spot)return 'No clear floor for a swap. Take a step back and try again.';
    this.magnet.clear();
    if(this.run?.lastDrop===id)delete this.run.lastDrop;
    cancelBat(this,id);
    if(old){delete old.slot;old.state='loose';old.position=spot;}
    else if(this.held){const current=this.held;current.slot=slotOf(current);current.state='packed';}
    if(item.state==='seated')this.reclaimedKeys.push(id);
    if(item.state==='returned')this.won=false;
    item.state='held';item.slot=slot;delete item.position;delete item.wallId;delete item.gateId;this.preview=null;
    return old?message+' '+ITEM_DEFS[old.id].name+' dropped '+this.dropDirection(old)+'.':message;
  }
  dropDirection(item) {
    const p=this.sim.position,dx=item.position.x-p.x,dz=item.position.z-p.z;
    const angle=Math.atan2(-dx,-dz)-this.sim.yaw;
    return Math.cos(angle)>.75?'in front of you':Math.cos(angle)<-.75?'behind you':Math.sin(angle)>0?'on your left':'on your right';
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
    const hit=this.sim.aim(origin,direction), candidates=[];
    const held=this.held?.id,player=this.sim.position;
    const placingLadder=held==='ladder'&&hit?.box?.kind==='L';
    const itemTarget=(id,distance)=>({type:'item',id,distance,label:`E · Take ${ITEM_DEFS[id].name}${this.willSwap?' and drop '+ITEM_DEFS[held].name:''}`});
    let nearby=null;
    const sphere=(point,r)=>{
      const v={x:point.x-origin.x,y:point.y-origin.y,z:point.z-origin.z};
      const t=v.x*direction.x+v.y*direction.y+v.z*direction.z;
      if(t<0||t>3)return null;
      return Math.hypot(v.x-direction.x*t,v.y-direction.y*t,v.z-direction.z*t)<=r?t:null;
    };
    for(const item of Object.values(this.items))if(item.state==='loose'&&this.magnet.flight?.id!==item.id) {
      const points=itemPoints(item);
      for(const p of points) {
        // An item directly under the crosshair wins over a ladder wall
        // behind it. Narrow the normal reach assist so the wall is usable too.
        const t=sphere(p,placingLadder ? .25 : this.run ? .5 : .28);
        if(t!==null&&this.visible(origin,p))candidates.push(itemTarget(item.id,t));
      }
      // A walking player can lose sight of a pickup below the camera. Offer
      // a close reach, always behind an aimed interaction in priority.
      if(this.sim.grounded&&Math.abs(item.position.y-player.y)<.25){
        const dx=item.position.x-origin.x,dz=item.position.z-origin.z,d=Math.hypot(dx,dz);
        const facing=dx*direction.x+dz*direction.z>.67*d;
        if((d<.56||d<1.28&&facing)&&(!nearby||d<nearby.distance)&&this.visible(origin,points[0])){
          nearby=itemTarget(item.id,d);
        }
      }
    }
    let ladderHint;
    if(this.ladder.state==='deployed') {
      const path=this.ladderPath(this.ladder.wallId);
      const label='W · Climb   '+this.recoveryHint();
      for(const foot of [path[0],path.at(-1)]) {
        const p={...foot,y:foot.y+.85},t=sphere(p,.25);
        const close=dist(player,foot)<2.4;
        if((close||t!==null)&&this.visible(origin,p)){
          if(close)ladderHint=label;
          if(t!==null)candidates.push({type:'ladder',id:this.ladder.wallId,distance:t,label});
        }
      }
    }
    if(hit?.box&&!hit.box.floor) {
      const b=hit.box;let label=b.title??'Stonework';
      if(placingLadder) {
        const direct=candidates.sort((a,b)=>a.distance-b.distance)[0];
        if(direct&&direct.distance<hit.distance)return direct;
        const path=this.ladderPath(b.id),valid=this.pathClear(path)&&this.sim.grounded;
        this.preview={wallId:b.id,path,valid};label=valid?'E · Deploy ladder at the brass arrows':'No clearance for ladder and both landings';
      } else if(['G','S'].includes(b.kind))label=this.gates[b.id]?'Passage open':`E · Open ${b.title} with ${ITEM_DEFS[b.requires].name}`;
      else if(b.id==='home-pedestal')label=this.won?'Chalice returned · kingdom restored':'E · Place chalice on return pedestal';
      else if(b.kind==='F')label='Full wall · ladder cannot attach';
      else if(b.kind==='L')label=b.id===this.ladder.wallId?ladderHint??'Move closer to the ladder to climb or fold it.':
        this.has('ladder')?'Select the ladder · Slot '+this.ladder.slot:'Approved ladder wall · bring the folding ladder';
      const boxTarget={type:'box',id:b.id,box:b,distance:hit.distance,label};
      // A loose item's generous pickup radius can overlap an intended use
      // of the object in hand. A direct match on stonework wins that tie.
      if(placingLadder||this.has(b.requires)||b.id==='home-pedestal'&&this.has('chalice'))return boxTarget;
      candidates.push(boxTarget);
    }
    const aimed=candidates.sort((a,b)=>a.distance-b.distance)[0];
    const target=nearby&&(!aimed||aimed.box?.kind==='F')?nearby:aimed;
    if(ladderHint&&(!target||target.box?.kind==='F'))return {type:'hint',label:this.recoveryHint()};
    if(held==='magnet'&&target?.type!=='item'&&target?.box?.kind!=='L'&&!(this.ladder.wallId&&target?.id===this.ladder.wallId))return {type:'magnet',label:this.magnet.flight?'Drawing '+ITEM_DEFS[this.magnet.flight.id].name:'Magnet active · face a loose object to draw it closer'};
    return target??null;
  }
  pickup(id) {
    if(this.climb)return 'Finish the climb first.';
    const item=this.items[id];if(!item||item.state!=='loose')return 'That item is unavailable.';
    if(this.magnet.flight?.id===id)return 'Wait for the object to settle.';
    const eye={...this.sim.position,y:this.sim.position.y+1.65};
    if(!itemPoints(item).some(p=>this.visible(eye,p)))return 'Move closer with a clear view of the item.';
    return this.#take(item,`Carrying ${ITEM_DEFS[id].name}.`);
  }
  drop() {
    if(this.climb)return 'Your item is secured until you finish the climb.';
    if(!this.held)return 'Your hand is empty.';
    if(!this.sim.grounded)return 'Stand on safe footing to put down an item.';
    const item=this.held,spot=this.landingSpots(item.id,{drop:true})[0];
    if(!spot)return 'No clear floor nearby. Take a step back and try again.';
    this.release(item,'loose');item.position=spot;return `Put down ${ITEM_DEFS[item.id].name} ${this.dropDirection(item)}.`;
  }
  validLoose(p,except,items=this.items,gates=this.gates) {
    if(!p||!['x','y','z'].every(k=>Number.isFinite(p[k])))return false;
    const floor=this.sim.supportHeight(p.x,p.z,p.y+.1);
    if(floor===null||Math.abs(floor-p.y)>.05||!this.sim.canOccupy({...p,y:p.y+.02},.28,.5,gates))return false;
    if(this.run&&items===this.items&&accessFor(this.sim).feet.some(q=>dist(q,p)<.71))return false;
    const bat=this.run?.bat;
    if(items===this.items&&bat?.state==='carry'&&except!==bat.id&&dist(bat.end,p)<.7)return false;
    // Floor placement only: no stacking on masonry, pedestals, or other items.
    if(!(this.sim.geometry.levels??[0]).some(y=>Math.abs(p.y-y)<.05))return false;
    return Object.values(items).every(i=>i.id===except||i.state!=='loose'||dist(i.position,p)>.65);
  }
  deploy(id) {
    if(this.ladder.state==='packed')return 'Select the ladder in slot '+this.ladder.slot+' first.';
    if(this.climb||this.held?.id!=='ladder')return 'Carry the folded ladder first.';
    const b=this.wall(id),path=this.ladderPath(id);
    if(!b||!this.sim.grounded||!this.pathClear(path))return 'Ladder placement needs a clear approved wall and both landings.';
    const p=this.sim.position,near=path.reduce((a,q)=>dist(q,p)<dist(a,p)?q:a,path[0]);
    if(dist(near,p)>2.8)return 'Move beside the highlighted ladder position.';
    if(Object.values(this.items).some(i=>i.state==='loose'&&path.some(q=>Math.hypot(q.x-i.position.x,q.z-i.position.z)<.6)))return 'Move loose items away from the ladder landings.';
    this.release(this.ladder,'deployed');this.ladder.wallId=id;
    return 'Ladder deployed. W to climb · S to reverse · R to fold and take.';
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
    if(!this.sim.teleporting){
      if(encounterStep(this))return true;
      this.magnet.step();
    }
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
    if(moved&&((dir<0&&next===0)||(dir>0&&next===c.length))) {this.climb=null;this.sim.vy=0;this.sim.history=[];this.sim.safePosition={...point,yaw:this.sim.yaw,pitch:this.sim.pitch};}
    return true;
  }
  recoveryHint() {
    return this.willSwap?'R · Take ladder and drop '+ITEM_DEFS[this.held.id].name:'R · Fold and take ladder';
  }
  recover() {
    if(this.climb)return 'The ladder is occupied. Finish climbing before folding it.';
    if(this.ladder.state!=='deployed')return 'No ladder is deployed.';
    const path=this.ladderPath(this.ladder.wallId),p=this.sim.position;
    const eye={...p,y:p.y+1.65};
    if(!this.sim.grounded||!this.pathClear(path)||![path[0],path.at(-1)].some(q=>dist(p,q)<2.4&&this.visible(eye,{...q,y:q.y+.85})))return 'Stand at either ladder foot with clear folding space.';
    return this.#take(this.ladder,'Ladder folded and recovered.');
  }
  use(target) {
    if(this.climb)return 'W advances; S reverses. Finish the climb to interact.';
    if(!target)return 'Aim at an item, gate, ladder wall, or return pedestal.';
    if(target.type==='hint')return target.label;
    if(target.type==='magnet')return 'The magnet pulls automatically. Aim at a settled item and press E to take it.';
    if(target.type==='item')return this.pickup(target.id);
    if(target.type==='ladder')return this.startClimb();
    const b=target.box;if(!b)return 'Move closer.';
    if(b.kind==='L')return b.id===this.ladder.wallId?target.label:this.deploy(b.id);
    if(['G','S'].includes(b.kind)) {
      if(!this.has(b.requires))return `This passage needs ${ITEM_DEFS[b.requires].name}.`;
      if(b.kind==='S'){this.gates[b.id]=true;this.sim.setGate(b.id,true);return 'The seal opens. You keep the Magic Dot; the chamber stays accessible.';}
      if(b.id==='G-B'&&!this.gates[b.id]&&!this.won&&this.run){
        const i=blackWarden(this.run),warden=this.run.dragons[i];
        if(warden.state==='patrol'&&roleFor(this,i))this.emit('gate-answer','',warden);
      }
      const item=this.items[b.requires];this.release(item,'seated');item.gateId=b.id;this.gates[b.id]=true;this.sim.setGate(b.id,true);
      this.reclaimedKeys=this.reclaimedKeys.filter(id=>id!==item.id);
      return `${b.title} opened. ${ITEM_DEFS[b.requires].name} stays in the opening; the passage stays clear.`;
    }
    if(b.id==='home-pedestal') {
      if(this.won)return 'The chalice is home. You can continue exploring.';
      if(!this.has('chalice'))return 'Carry the chalice here and press E to place it.';
      this.release(this.items.chalice,'returned');this.won=true;
      if(this.run)this.run.hunting=false;
      return 'The chalice is home! The kingdom is restored. Continue exploring or return to the menu.';
    }
    return b.kind==='F'?'The folding ladder only attaches to marked half walls.':b.title??'Stonework';
  }
  snapshot() {return copy({items:this.items,gates:this.gates,won:this.won,reclaimedKeys:this.reclaimedKeys,run:this.run});}
  validSnapshot(s) {
    if(!s||!s.items||!s.gates||typeof s.won!=='boolean')return false;
    const gates=this.sim.geometry.boxes.filter(b=>b.dynamic);
    const reclaimed=s.reclaimedKeys??[];
    if(!Array.isArray(reclaimed)||new Set(reclaimed).size!==reclaimed.length||reclaimed.some(id=>!gates.some(b=>b.kind==='G'&&b.requires===id&&s.gates[b.id])||!['held','packed','loose'].includes(s.items[id]?.state)))return false;
    if(Object.keys(s.items).sort().join()!==Object.keys(ITEM_DEFS).sort().join()||Object.keys(s.gates).sort().join()!==gates.map(b=>b.id).sort().join()||gates.some(b=>typeof s.gates[b.id]!=='boolean'))return false;
    let held=0;
    const slots=new Set();
    for(const [id,item] of Object.entries(s.items)) {
      if(!item||item.id!==id||!['bat','loose','held','packed','deployed','seated','returned'].includes(item.state))return false;
      if(carried(item)){
        const slot=item.slot===undefined&&item.state==='held'?1:item.slot;
        if(!Number.isInteger(slot)||slot<1||slot>SLOT_COUNT||slots.has(slot))return false;
        slots.add(slot);
      }else if(item.slot!==undefined)return false;
      if(item.state==='held')held++;
      if(item.state==='loose'&&!this.validLoose(item.position,id,s.items,s.gates))return false;
      if(item.state!=='loose'&&item.position!==undefined)return false;
      if(item.state==='deployed'&&(id!=='ladder'||!this.pathClear(this.ladderPath(item.wallId))))return false;
      if(item.state!=='deployed'&&item.wallId!==undefined)return false;
      if(item.state==='seated'&&!gates.some(b=>b.kind==='G'&&b.id===item.gateId&&b.requires===id))return false;
      if(item.state!=='seated'&&item.gateId!==undefined)return false;
      if(item.state==='returned'&&id!=='chalice')return false;
    }
    return held===(slots.size?1:0)&&validRun(this.sim,s.run,s)&&gates.filter(b=>b.kind==='G').every(b=>s.gates[b.id]===(s.items[b.requires].state==='seated'||reclaimed.includes(b.requires)))&&s.won===(s.items.chalice.state==='returned');
  }
  restore(s) {if(!this.validSnapshot(s))return false;this.events=[];this.run=s.run?restoreCombat(copy(s.run)):null;this.items=copy(s.items);this.gates={...s.gates};this.won=s.won;this.reclaimedKeys=[...(s.reclaimedKeys??[])];this.magnet.clear();this.climb=null;this.preview=null;for(const [id,open] of Object.entries(this.gates))this.sim.setGate(id,open);return true;}
}

