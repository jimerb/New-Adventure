import RAPIER from '@dimforge/rapier3d-compat';
import { ENTRIES } from './world.js';
import {passDragons} from './encounters.js';
import { Interactions } from './interactions.js';
export const PLAYER = Object.freeze({ height:1.75, radius:0.3, eye:1.65, walk:3.5, run:5.5, gravity:18, jump:4.65 });
export const STEP = 1 / 60;
// Keep collision coordinates near the origin; public state remains map metres.
const ORIGIN={x:150,z:220};
let initialization;
export async function createSimulation(geometry) {
  await (initialization ??= RAPIER.init());
  return new Simulation(geometry);
}
class Simulation {
  constructor(geometry) {
    this.geometry = geometry;
    // Spatial bins keep frequent clearance queries independent of the total maze size.
    this.indexedCount=geometry.boxes.length;
    this.nearby=new Map();
    for(const b of geometry.boxes)for(let i=Math.floor((b.x-2)/8);i<=Math.floor((b.x+b.w+2)/8);i++)
      for(let j=Math.floor((b.z-2)/8);j<=Math.floor((b.z+b.d+2)/8);j++){
        const k=i+1024*j;
        if(!this.nearby.has(k))this.nearby.set(k,[]);
        this.nearby.get(k).push(b);
      }
    this.world = new RAPIER.World({x:0,y:-PLAYER.gravity,z:0});
    this.world.timestep = STEP;
    this.colliderInfo = new Map();
    this.gateColliders = new Map();
    // Weld coplanar source floor cells so rectangle seams aren't physical edges.
    if(geometry.floorCells) {
      const vertices=[],indices=[],vertexIds=new Map();
      const vertex=(x,y,z)=>{const key=`${x},${y},${z}`;if(!vertexIds.has(key)){vertexIds.set(key,vertices.length/3);vertices.push(x-ORIGIN.x,y,z-ORIGIN.z);}return vertexIds.get(key);};
      for(const [level,cells] of (geometry.floorLayers??[geometry.floorCells]).entries())for(const key of cells){const y=geometry.levels?.[level]??0,[x,z]=key.split(',').map(Number);const a=vertex(x,y,z),b=vertex(x,y,z+1),c=vertex(x+1,y,z+1),d=vertex(x+1,y,z);indices.push(a,b,c,a,c,d);}
      const c=this.world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(vertices),new Uint32Array(indices),RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES));
      this.colliderInfo.set(c.handle,{id:'authored-floor',floor:true});
    }
    for (const b of geometry.boxes) {
      if(b.floor&&geometry.floorCells)continue;
      const shape=RAPIER.ColliderDesc.cuboid(b.w/2,b.height/2,b.d/2);
      const c = this.world.createCollider(shape.setTranslation(b.x+b.w/2-ORIGIN.x,b.y+b.height/2,b.z+b.d/2-ORIGIN.z));
      this.colliderInfo.set(c.handle,b);
      if(b.dynamic)this.gateColliders.set(b.id,c);
    }
    this.body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    this.collider = this.world.createCollider(RAPIER.ColliderDesc.capsule(PLAYER.height/2-PLAYER.radius,PLAYER.radius),this.body);
    this.controller = this.world.createCharacterController(0.015);
    // Default tiny separation repeatedly re-hit a flat floor at run speed.
    // 1 cm contact nudge passes speed, diagonal, stair and wall-slide regressions.
    this.controller.setNormalNudgeFactor(0.01);
    this.controller.enableAutostep(0.22,0.18,false);
    this.controller.enableSnapToGround(0.25);
    this.controller.setMaxSlopeClimbAngle(40*Math.PI/180);
    this.controller.setMinSlopeSlideAngle(45*Math.PI/180);
    this.controller.setSlideEnabled(true);
    this.ticks = 0; this.distance = 0; this.vy = 0; this.grounded = false;
    this.teleport(ENTRIES.approach);
    if(geometry.version.startsWith('map-1.1-interactions-2')||geometry.version==='kingdom-blockout-3')this.game=new Interactions(this);
  }
  get position() {
    const p = this.body.translation(); return { x:p.x+ORIGIN.x, y:p.y-PLAYER.height/2, z:p.z+ORIGIN.z };
  }
  teleport(p) {
    if(this.game)this.game.climb=null;
    this.game?.magnet.clear();this.teleporting=true;
    this.safePosition=null;this.history=[];this.sprint=0;
    this.body.setTranslation({x:p.x-ORIGIN.x,y:p.y+PLAYER.height/2,z:p.z-ORIGIN.z},true);
    this.body.setNextKinematicTranslation({x:p.x-ORIGIN.x,y:p.y+PLAYER.height/2,z:p.z-ORIGIN.z});
    this.vy=0; this.grounded=false; this.yaw=p.yaw??0; this.pitch=p.pitch??0;
    this.world.step();
    for(let i=0;i<6;i++) this.step({});
    this.teleporting=false;
  }
  step(input) {
    this.previous=this.position;
    if(this.game?.step(input)){this.ticks++;return;}
    const before=this.body.translation();
    let forward=Number(input.forward||0)-Number(input.back||0),side=Number(input.right||0)-Number(input.left||0);
    const norm=Math.max(1,Math.hypot(forward,side)); forward/=norm; side/=norm;
    // Gain speed only after a clear straight stretch. Steer, release Shift
    // or approach a threat or stair to regain close control immediately.
    const run=this.game?.run,straight=Math.cos(this.yaw-this.lastYaw)>.9998;
    const free=run&&input.run&&straight&&forward>.93&&Math.abs(side)<.1&&this.grounded&&
      (this.game.won||!run.dragons.some(d=>d.state!=='slain'&&Math.abs(d.y-this.previous.y)<2&&Math.hypot(d.x-this.previous.x,d.z-this.previous.z)<14))&&
      !this.geometry.stairs.some(s=>Math.abs(s.x-this.previous.x)<2&&this.previous.z>Math.min(s.start,s.end)-2&&this.previous.z<Math.max(s.start,s.end)+2);
    this.sprint=free?Math.min(2,this.sprint+STEP):0;this.lastYaw=this.yaw;
    const speed=input.run?PLAYER.run+Math.max(0,this.sprint-1)*2.75:PLAYER.walk;
    if(input.jump && this.grounded) {this.vy=PLAYER.jump; this.grounded=false;}
    this.vy=this.grounded ? -0.5 : Math.max(-25,this.vy-PLAYER.gravity*STEP);
    const desired={x:(side*Math.cos(this.yaw)-forward*Math.sin(this.yaw))*speed*STEP,
      y:this.vy*STEP,z:(-forward*Math.cos(this.yaw)-side*Math.sin(this.yaw))*speed*STEP};
    if(!this.game?.won)passDragons(run,this.previous,desired);
    this.controller.computeColliderMovement(this.collider,desired);
    const movement=this.controller.computedMovement();
    this.grounded=this.controller.computedGrounded();
    if(this.vy>0 && movement.y<desired.y-0.001) this.vy=0;
    this.body.setNextKinematicTranslation({x:before.x+movement.x,y:before.y+movement.y,z:before.z+movement.z});
    this.world.step(); this.ticks++;
    if(this.grounded)this.safePosition={...this.position,yaw:this.yaw,pitch:this.pitch};
    const travelled=Math.hypot(movement.x,movement.z);
    this.blockedSteps=travelled<.04?(this.blockedSteps||0)+1:0;
    if(this.blockedSteps>=3)this.sprint=0;
    this.distance+=travelled;
    if(this.grounded&&!this.teleporting&&this.ticks%12===0){
      const last=this.history.at(-1),p=this.safePosition;
      if((!last||Math.hypot(last.x-p.x,last.z-p.z)>.75)&&this.canRestore(p)){
        this.history.push(p);if(this.history.length>12)this.history.shift();
      }
    }
    if(this.position.y < -8) this.unstick();
  }
  nearbyRefuge(p) {
    // After loading a checkpoint there may not be a single previous step.
    // Probe outward in short increments. Never hop a divider or a locked gate.
    let best=null,score=0;
    for(let i=0;i<16;i++){
      const angle=this.yaw+i*Math.PI/8;
      for(let step=1;step<=12;step++){
        const q={x:p.x+.2*step*Math.sin(angle),y:p.y,z:p.z+.2*step*Math.cos(angle),yaw:this.yaw,pitch:0};
        const floor=this.supportHeight(q.x,q.z,p.y+.08);
        if(floor===null||Math.abs(floor-p.y)>.09)break;
        q.y=floor+.03;
        if(!this.canRestore(q))break;
        const rank=step+(this.canOccupy(q,.67)?8:0);
        if(rank>score){best=q;score=rank;}
      }
    }
    return best;
  }
  unstick() {
    const p=this.position;
    const back=this.game?.climb?.safe??[...this.history].reverse().find(q=>Math.hypot(q.x-p.x,q.z-p.z)>2.5&&this.canRestore(q));
    const anchor=back??this.nearbyRefuge(p)??this.history.find(q=>this.canRestore(q))??this.safePosition;
    this.teleport(this.canRestore(anchor)?anchor:ENTRIES.approach);
    if(this.game?.run)this.game.run.grace=5;
    return 'Back on safe ground. Your belongings are unchanged.';
  }
  localBoxes(p) {
    if(this.indexedCount!==this.geometry.boxes.length)return this.geometry.boxes;
    return this.nearby.get(Math.floor(p.x/8)+1024*Math.floor(p.z/8))??[];
  }
  aim(origin,direction,distance=3) {
    const ray = new RAPIER.Ray({x:origin.x-ORIGIN.x,y:origin.y,z:origin.z-ORIGIN.z},direction);
    const hit=this.world.castRay(ray,distance,true,undefined,undefined,this.collider,this.body);
    return hit ? { box:this.colliderInfo.get(hit.collider.handle), distance:hit.timeOfImpact } : null;
  }
  setGate(id,open) {this.gateColliders.get(id)?.setEnabled(!open);this.world.step();}
  moveClimber(p) {
    const before=this.position;
    this.controller.disableSnapToGround();
    this.controller.disableAutostep();
    this.controller.computeColliderMovement(this.collider,{x:p.x-before.x,y:p.y-before.y,z:p.z-before.z});
    const m=this.controller.computedMovement();
    this.controller.enableSnapToGround(.25);
    this.controller.enableAutostep(.22,.18,false);
    if(!this.canOccupy(p)||Math.hypot(m.x-(p.x-before.x),m.z-(p.z-before.z))>.008||Math.abs(m.y-(p.y-before.y))>.025)return false;
    this.body.setNextKinematicTranslation({x:p.x-ORIGIN.x,y:p.y+PLAYER.height/2,z:p.z-ORIGIN.z});
    this.world.step();this.grounded=false;this.vy=0;return true;
  }
  canOccupy(p,r=PLAYER.radius,height=PLAYER.height,gates=this.game?.gates) {
    return !(r<=2?this.localBoxes(p):this.geometry.boxes).some(b=>{
      if((b.dynamic&&gates?.[b.id])||b.y+b.height<=p.y+.02||b.y>=p.y+height||p.x+r<=b.x||p.x-r>=b.x+b.w||p.z+r<=b.z||p.z-r>=b.z+b.d)return false;
      if(b.stair||b.floor){
        // A capsule's rounded foot can hang over a tread without penetrating it.
        const radius=Math.min(r,height/2),dx=Math.max(b.x-p.x,0,p.x-b.x-b.w),dz=Math.max(b.z-p.z,0,p.z-b.z-b.d);
        const dy=Math.max(b.y-(p.y+height-radius),0,p.y+radius-b.y-b.height);
        return dx*dx+dy*dy+dz*dz<(radius-.008)**2;
      }
      return true;
    });
  }
  supportHeight(x,z,maxY) {
    const supports=this.localBoxes({x,z}).filter(b=>!b.roof&&!b.dynamic&&x-.28>=b.x&&x+.28<=b.x+b.w&&z-.28>=b.z&&z+.28<=b.z+b.d&&b.y+b.height<=maxY);
    // Authored floor rectangles may meet beneath an item. Use the welded cells.
    for(const [level,cells] of (this.geometry.floorLayers??[this.geometry.floorCells]).entries()) {
      const y=this.geometry.levels?.[level]??0;
      if(cells&&maxY>=y&&[-.28,.28].every(dx=>[-.28,.28].every(dz=>cells.has(`${Math.floor(x+dx)},${Math.floor(z+dz)}`))))supports.push({y,height:0});
    }
    return supports.length?Math.max(...supports.map(b=>b.y+b.height)):null;
  }
  canRestore(p,gates=this.game?.gates) {
    if(!p || !['x','y','z','yaw','pitch'].every(k=>Number.isFinite(p[k])) || Math.abs(p.pitch)>1.5) return false;
    // Position must have authored support and room for the complete capsule.
    const r=PLAYER.radius;
    const supports=this.localBoxes(p).some(b=>!b.roof && p.x>=b.x && p.x<=b.x+b.w && p.z>=b.z && p.z<=b.z+b.d && Math.abs(p.y-(b.y+b.height))<0.08);
    return supports && this.canOccupy(p,r,PLAYER.height,gates);
  }
  dispose() { this.world.free(); }
}

