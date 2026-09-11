// Transient flight reserves the object's last safe resting position. Saving or
// reloading midway never strands it in a wall or creates a second object.
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
// Segment versus an expanded box: sweep the entire upright item volume.
function intersects(a,b,box,radius=.28,height=.95) {
  let lo=0,hi=1;
  for(const [axis,min,max] of [['x',box.x-radius,box.x+box.w+radius],['y',box.y-height,box.y+box.height],['z',box.z-radius,box.z+box.d+radius]]) {
    const delta=b[axis]-a[axis];
    if(Math.abs(delta)<1e-9){if(a[axis]<=min||a[axis]>=max)return false;continue;}
    const t1=(min-a[axis])/delta,t2=(max-a[axis])/delta;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));
    if(lo>=hi)return false;
  }
  return hi>0&&lo<1;
}
export class MagnetPull {
  constructor(game){this.game=game;this.flight=null;this.cooldown=0;this.view={fov:65,aspect:16/9};}
  clear(){this.flight=null;this.cooldown=0;}
  blocks(a,b,ignoreLow=false,radius=.28,height=.95,boxes=this.game.sim.geometry.boxes) {
    return boxes.some(box=>!(box.dynamic&&this.game.gates[box.id])&&!(ignoreLow&&['L','H'].includes(box.kind))&&intersects(a,b,box,radius,height));
  }
  inView(item) {
    const s=this.game.sim,p=s.position,yaw=s.yaw,pitch=s.pitch;
    const v={x:item.position.x-p.x,y:item.position.y+.4-p.y-1.65,z:item.position.z-p.z};
    const forward=-v.x*Math.sin(yaw)*Math.cos(pitch)+v.y*Math.sin(pitch)-v.z*Math.cos(yaw)*Math.cos(pitch);
    const right=v.x*Math.cos(yaw)-v.z*Math.sin(yaw),up=v.x*Math.sin(yaw)*Math.sin(pitch)+v.y*Math.cos(pitch)+v.z*Math.cos(yaw)*Math.sin(pitch);
    const tangent=Math.tan(this.view.fov*Math.PI/360),range=p.y<-2?26:230;
    if(forward<=0||Math.hypot(v.x,v.y,v.z)>range||Math.abs(right)>forward*tangent*this.view.aspect+.28||Math.abs(up)>forward*tangent+.5)return false;
    const eye={...p,y:p.y+1.65},target={...item.position,y:item.position.y+.4};
    // Half walls may obscure the bottom of a visible object; allow a pull over
    // them, but never sense or route through full masonry, roofs or shut gates.
    return !this.blocks(eye,target,true,0,0);
  }
  plan(item,end) {
    const start={...item.position,y:item.position.y+.035},finish={...end,y:end.y+.035};
    const boxes=this.game.sim.geometry.boxes.filter(b=>b.x<Math.max(start.x,finish.x)+.28&&b.x+b.w>Math.min(start.x,finish.x)-.28&&b.z<Math.max(start.z,finish.z)+.28&&b.z+b.d>Math.min(start.z,finish.z)-.28);
    if(this.blocks(start,finish,true,.28,.95,boxes))return null;
    for(let lift=0;lift<=2.401;lift+=.15) {
      const n=Math.max(32,Math.ceil((distance(start,finish)+lift*2)/.06)),path=[];
      let valid=true;
      for(let i=0;i<=n;i++){
        const t=i/n;
        // Lift at the source, travel above the divider, then visibly settle.
        // Vertical ends also work when the available landing hugs a half wall.
        const across=lift?Math.max(0,Math.min(1,(t-.25)*2)):t,p=mix(start,finish,across);
        p.y+=lift*Math.sin(Math.PI/2*Math.min(1,t*4,(1-t)*4));
        if(i&&this.blocks(path[i-1],p,false,.28,.95,boxes)){valid=false;break;}path.push(p);
      }
      if(valid){const lengths=[0];for(let i=1;i<path.length;i++)lengths.push(lengths.at(-1)+distance(path[i-1],path[i]));return {id:item.id,path,lengths,length:lengths.at(-1),progress:0,end,position:start,returning:false};}
    }
    return null;
  }
  point(f,d) {
    let i=1;while(i<f.lengths.length-1&&f.lengths[i]<d)i++;
    return mix(f.path[i-1],f.path[i],(d-f.lengths[i-1])/(f.lengths[i]-f.lengths[i-1]||1));
  }
  step() {
    const game=this.game,s=game.sim,f=this.flight;
    if(f) {
      if(game.held?.id!=='magnet'||game.climb||!game.validLoose(f.end,f.id))f.returning=true;
      const next=Math.max(0,Math.min(f.length,f.progress+(f.returning?-1:1)*4/60)),p=this.point(f,next);
      if(this.blocks(f.position,p)){this.clear();return;}
      f.progress=next;f.position=p;
      if(f.returning&&next===0){this.clear();this.cooldown=.3;}
      else if(!f.returning&&next===f.length){game.items[f.id].position={...f.end};this.clear();this.cooldown=.3;}
      return;
    }
    this.cooldown-=1/60;
    if(this.cooldown>0||game.held?.id!=='magnet'||game.climb||!s.grounded)return;
    this.cooldown=.2;
    const candidates=Object.values(game.items).filter(i=>i.state==='loose'&&distance(i.position,s.position)>1.6&&this.inView(i)).sort((a,b)=>distance(a.position,s.position)-distance(b.position,s.position));
    for(const item of candidates)for(const end of game.landingSpots(item.id)){
      const flight=this.plan(item,end);if(flight){this.flight=flight;return;}
    }
  }
}
