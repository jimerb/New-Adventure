import RAPIER from '@dimforge/rapier3d-compat';
import { ENTRIES } from './world.js';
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
    this.world = new RAPIER.World({x:0,y:-PLAYER.gravity,z:0});
    this.world.timestep = STEP;
    this.colliderInfo = new Map();
    // Weld coplanar source floor cells so rectangle seams aren't physical edges.
    if(geometry.floorCells) {
      const vertices=[],indices=[],vertexIds=new Map();
      const vertex=(x,z)=>{const key=`${x},${z}`;if(!vertexIds.has(key)){vertexIds.set(key,vertices.length/3);vertices.push(x-ORIGIN.x,0,z-ORIGIN.z);}return vertexIds.get(key);};
      for(const key of geometry.floorCells){const [x,z]=key.split(',').map(Number);const a=vertex(x,z),b=vertex(x,z+1),c=vertex(x+1,z+1),d=vertex(x+1,z);indices.push(a,b,c,a,c,d);}
      const c=this.world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(vertices),new Uint32Array(indices),RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES));
      this.colliderInfo.set(c.handle,{id:'authored-floor',floor:true});
    }
    for (const b of geometry.boxes) {
      if(b.floor&&geometry.floorCells)continue;
      const shape=RAPIER.ColliderDesc.cuboid(b.w/2,b.height/2,b.d/2);
      const c = this.world.createCollider(shape.setTranslation(b.x+b.w/2-ORIGIN.x,b.y+b.height/2,b.z+b.d/2-ORIGIN.z));
      this.colliderInfo.set(c.handle,b);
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
  }
  get position() {
    const p = this.body.translation(); return { x:p.x+ORIGIN.x, y:p.y-PLAYER.height/2, z:p.z+ORIGIN.z };
  }
  teleport(p) {
    this.body.setTranslation({x:p.x-ORIGIN.x,y:p.y+PLAYER.height/2,z:p.z-ORIGIN.z},true);
    this.body.setNextKinematicTranslation({x:p.x-ORIGIN.x,y:p.y+PLAYER.height/2,z:p.z-ORIGIN.z});
    this.vy=0; this.grounded=false; this.yaw=p.yaw??0; this.pitch=p.pitch??0;
    this.world.step();
    for(let i=0;i<6;i++) this.step({});
  }
  step(input) {
    this.previous=this.position;
    const before=this.body.translation();
    let forward=(input.forward?1:0)-(input.back?1:0), side=(input.right?1:0)-(input.left?1:0);
    const norm=Math.hypot(forward,side)||1; forward/=norm; side/=norm;
    const speed=input.run?PLAYER.run:PLAYER.walk;
    if(input.jump && this.grounded) {this.vy=PLAYER.jump; this.grounded=false;}
    this.vy=this.grounded ? -0.5 : Math.max(-25,this.vy-PLAYER.gravity*STEP);
    const desired={x:(side*Math.cos(this.yaw)-forward*Math.sin(this.yaw))*speed*STEP,
      y:this.vy*STEP,z:(-forward*Math.cos(this.yaw)-side*Math.sin(this.yaw))*speed*STEP};
    this.controller.computeColliderMovement(this.collider,desired);
    const movement=this.controller.computedMovement();
    this.grounded=this.controller.computedGrounded();
    if(this.vy>0 && movement.y<desired.y-0.001) this.vy=0;
    this.body.setNextKinematicTranslation({x:before.x+movement.x,y:before.y+movement.y,z:before.z+movement.z});
    this.world.step(); this.ticks++;
    this.distance+=Math.hypot(movement.x,movement.z);
    if(this.position.y < -8) this.teleport(ENTRIES.approach);
  }
  aim(origin,direction,distance=3) {
    const ray = new RAPIER.Ray({x:origin.x-ORIGIN.x,y:origin.y,z:origin.z-ORIGIN.z},direction);
    const hit=this.world.castRay(ray,distance,true,undefined,undefined,this.collider,this.body);
    return hit ? { box:this.colliderInfo.get(hit.collider.handle), distance:hit.timeOfImpact } : null;
  }
  canRestore(p) {
    if(!p || !['x','y','z','yaw','pitch'].every(k=>Number.isFinite(p[k])) || Math.abs(p.pitch)>1.5) return false;
    // Position must have authored support and room for the complete capsule.
    const r=PLAYER.radius;
    const supports=this.geometry.boxes.some(b=>!b.roof && p.x>=b.x && p.x<=b.x+b.w && p.z>=b.z && p.z<=b.z+b.d && Math.abs(p.y-(b.y+b.height))<0.08);
    const overlaps=this.geometry.boxes.some(b=>b.y+b.height>p.y+0.05 && b.y<p.y+PLAYER.height && p.x+r>b.x && p.x-r<b.x+b.w && p.z+r>b.z && p.z-r<b.z+b.d);
    return supports && !overlaps;
  }
  dispose() { this.world.free(); }
}

