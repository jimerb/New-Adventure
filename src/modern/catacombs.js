import * as T from 'three';
import {springs,dripAge,wetStep} from './springs.js';

const waterShader=`
uniform sampler2D stone;
uniform vec2 radii;
uniform float age,foot,clock,lantern,still;
uniform vec3 lightPos[4],lightTint[4];
varying vec3 world;
varying vec2 offset;
float wave(float r,float t) {
  float q=r-t*1.16;
  float width=.032+min(fwidth(r),.07);
  return exp(-abs(q)/width)*(1.-smoothstep(.18,1.62,t))*smoothstep(0.,.07,t);
}
void main(){
  vec2 v=world.xz;
  vec3 n=texture2D(stone,v*.54).rgb;
  float grain=texture2D(stone,v*1.41).r-.5;
  float rim=length(offset/radii)+.36*(n.r-.48)+.1*grain;
  if(rim>1.) discard;
  vec3 eye=cameraPosition-world;
  float dist=length(eye);
  vec3 ray=normalize(eye);
  float fade=1.-smoothstep(9.,23.,dist);
  float r=length(offset);
  float rings=wave(r,age)+.52*wave(r,age-.19)+.2*wave(r,age-.36);
  float heavy=wave(r*.57,foot)+.47*wave(r*.57,foot-.22);
  float crest=(rings+heavy*.64)*(1.-still);
  float rip=.013*sin(v.y*23.+clock*1.5)+.015*sin(v.x*12.+clock)+grain*.08;
  vec3 normal=normalize(vec3(rip+.12*crest,1.,rip*.56+.08*crest));
  vec3 refl=reflect(-ray,normal);
  float grazing=pow(1.-max(0.,ray.y),2.);
  vec3 color=mix(vec3(.004,.014,.018),vec3(.047,.124,.171),grazing+.22*n.r);
  for(int i=0;i<4;i++){
    vec3 delta=lightPos[i]-world;
    float spec=max(dot(refl,normalize(delta)),0.);
    color+=lightTint[i]*(pow(spec,42.)*.45+pow(spec,225.)*2.5+.009)/(1.+.039*dot(delta,delta));
  }
  color+=vec3(1.,.58,.19)*lantern*(.019+pow(max(dot(refl,ray),0.),16.));
  color+=vec3(.04,.078,.081)*smoothstep(.91,.99,rim)+vec3(.21,.53,.69)*crest;
  color+=vec3(.025,.19,.32)*still;
  gl_FragColor=vec4(color,(.54+.22*grazing+.18*crest)*fade*(1.-smoothstep(.91,1.,rim)));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Mirror the four active flame/crystal lights in the ripple normals. This
// uses one water surface per visible pool and no second scene render.
export function catacombs(scene,lights,noise){
  const lightPos=lights.map(l=>l.position),lightTint=lights.map(()=>new T.Color());
  const quad=new T.PlaneGeometry(2.3,2.3);
  quad.rotateX(-Math.PI/2);
  const drop=new T.OctahedronGeometry(1,1);
  const glimmer=new T.MeshBasicMaterial({color:0x9bdbed,transparent:true,opacity:.78});
  const shale=new T.MeshStandardMaterial({color:0x3a4644,roughness:.54});
  const pools=springs.map((pool,i)=>{
    const {x,z,w,h,height,still}=pool;
    const group=new T.Group();group.position.set(x,-5.192,z);scene.add(group);
    const uniforms={stone:{value:noise},radii:{value:new T.Vector2(w,h)},age:{value:0},foot:{value:3},
      clock:{value:0},still:{value:Number(still)},lantern:{value:0},lightPos:{value:lightPos},lightTint:{value:lightTint}};
    const water=new T.Mesh(quad,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
      vertexShader:`varying vec3 world; varying vec2 offset;
      void main(){world=(modelMatrix*vec4(position,1.)).xyz;offset=world.xz-modelMatrix[3].xz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,fragmentShader:waterShader}));
    water.scale.set(w,1,h);group.add(water);
    const top=height-.16;
    if(!still){
      const crack=new T.Mesh(drop,shale);
      crack.position.y=height-.035;crack.scale.set(.34,.117,.078);crack.rotation.y=i*2.41;group.add(crack);
    }
    const beads=new T.InstancedMesh(drop,glimmer,8),dummy=new T.Object3D();
    beads.frustumCulled=false;group.add(beads);
    let lastFoot=-1,lastRun,impact=-3;
    return (p,t,run,lantern,motion)=>{
      group.visible=p.y<-1.8&&Math.hypot(p.x-x,p.z-z)<23;
      if(!group.visible)return;
      const age=dripAge(pool,t),d=run?.dragons.find(dragon=>dragon.y<-2);
      if(run!==lastRun){lastRun=run;lastFoot=-1;impact=-3;}
      if(d&&d.state!=='slain'&&wetStep(d)!==lastFoot){
        if(lastFoot>=0&&Math.hypot(x-d.x,z-d.z)<7)impact=t;
        lastFoot=wetStep(d);
      }
      uniforms.age.value=age;uniforms.foot.value=t-impact;
      uniforms.clock.value=motion?t:0;uniforms.lantern.value=lantern;
      let count=0;
      function bead(x,y,z,r,length){
        dummy.position.set(x,y,z);dummy.scale.set(r,length,r);dummy.updateMatrix();beads.setMatrixAt(count++,dummy.matrix);
      }
      if(!still){
        const fall=Math.sqrt(2*top/9.81),dt=age-pool.period+fall;
        bead(0,top-4.905*Math.max(0,dt)**2,0,.027,dt>0?.078:.033);
        for(let j=0;j<7;j++){
          const v=1.3+.38*Math.sin(j*2.4),a=j*2.4,y=age*(v-4.905*age);
          if(y>0)bead(Math.sin(a)*age*.9,y,Math.cos(a)*age*.9,.017,.034);
        }
      }
      beads.count=count;beads.instanceMatrix.needsUpdate=true;
    };
  });
  return (p,sim,settings)=>{
    if(p.y<-1.8)lights.forEach((l,i)=>lightTint[i].copy(l.color).multiplyScalar(l.intensity/16));
    for(const pool of pools)pool(p,sim.ticks/60,sim.game.won?null:sim.game.run,Number(settings.lantern),settings.motion);
  };
}
