import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DENS} from './encounters.js';
import {hideDetail} from './hide.js';
const {lerp,smoothstep}=T.MathUtils;
// A few cinders gathering at the lips telegraph the committed bite. They
// follow the animated head and never travel outside the short attack range.
function cinders(head,color){
  const geometry=new T.BufferGeometry(),positions=new T.BufferAttribute(new Float32Array(48),3);
  geometry.setAttribute('position',positions);
  const sparks=new T.Points(geometry,new T.PointsMaterial({
    color,size:.035,opacity:.9,transparent:true,depthWrite:false,
    toneMapped:false,blending:T.AdditiveBlending,
  }));
  sparks.frustumCulled=false;head.add(sparks);
  return (t,heat)=>{
    sparks.visible=heat>.05;
    if(!sparks.visible)return;
    sparks.material.opacity=heat;
    for(let i=0;i<16;i++){
      const u=(t*(1.19+i%3*.21)+i*.618)%1;
      const a=i*2.4+u*1.7;
      positions.setXYZ(i,Math.cos(a)*(.18+u*.24),-.32+u*.65+.154*Math.sin(a),.91+.49*u);
    }
    positions.needsUpdate=true;
  };
}
function shadow(scene){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const g=canvas.getContext('2d'),gradient=g.createRadialGradient(64,64,4,64,64,63);
  gradient.addColorStop(0,'#110900e0');gradient.addColorStop(1,'#11090000');
  g.fillStyle=gradient;g.fillRect(0,0,128,128);
  const plane=new T.Mesh(new T.PlaneGeometry(3,5),new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false}));
  plane.rotation.order='YXZ';plane.rotation.x=-Math.PI/2;scene.add(plane);return plane;
}
export async function cast(scene){
  const loader=new GLTFLoader();
  const [source,night]=await Promise.all(['warden','nightwing'].map(name=>loader.loadAsync(import.meta.env.BASE_URL+'models/'+name+'.glb')));
  const models=DENS.map((den,i)=>{
    const root=source.scene.clone(true),bone=name=>root.getObjectByName(name);
    const materials=new Map();
    root.traverse(p=>{
      if(!p.isMesh)return;
      const {name}=p.material;
      if(!materials.has(name)){
        const skin=p.material.clone();
        hideDetail(skin,name);
        materials.set(name,skin);
      }
      p.material=materials.get(name);p.receiveShadow=true;
    });
    const scales=materials.get('scale'),eyes=materials.get('amber'),mouth=materials.get('mouth');
    scales.color.set(den.color);
    scales.emissive.setHex(0xffbe78);
    eyes.emissive.setHex([0xffc658,0xb4ff76,0xff3810][i]);
    mouth.emissive.setHex(0xff5216);
    materials.get('horn').color.setHex([0xc19763,0xa2b4a6,0x543846][i]);
    root.scale.set(den.size*(i===0?1.07:.95),den.size,den.size);
    scene.add(root);
    const head=bone('Crown'),jaw=bone('Jaw'),tail=bone('Tail'),thorax=bone('Thorax');
    head.scale.setScalar(i===1?1.04:1);
    const legs=['ForeL','HindR','ForeR','HindL'].map(bone);
    const shade=shadow(scene),breath=cinders(head,[0xffda74,0xffffaa,0xff9558][i]);
    let gait=0,lastStride=0;
    return (d,t,p,dt,snap)=>{
      const wasVisible=root.visible;
      root.visible=shade.visible=!!d&&(d.state!=='slain'||d.time>0)&&Math.abs(p.y-d.y)<4&&Math.hypot(p.x-d.x,p.z-d.z)<64;
      if(!root.visible)return;
      const death=d.state==='slain'?1-d.time/d.duration:0;
      const wind=d.state==='windup'?1-d.time/d.duration:0;
      const bite=d.state==='bite'?d.time/d.duration:0;
      const alert=d.state==='notice'||d.state==='search';
      const stride=d.stride;
      const heat=wind||bite;
      breath(t,heat);
      scales.emissiveIntensity=d.state==='slain'?Math.max(0,1-death*8)*.82:0;
      mouth.emissiveIntensity=heat*heat*.94;
      eyes.emissiveIntensity=death?0:.55+heat*1.6;
      // Fold the legs under a recoiling body, then let it sink. A motionless
      // head at eye level would otherwise obscure the loot and the trail.
      const collapse=smoothstep(death,.085,.56);
      const sink=smoothstep(death,.43,1);
      gait=lerp(gait,stride!==lastStride?1:0,Math.min(dt*11,1));
      lastStride=stride;
      root.position.set(d.x,d.y+den.size*(collapse*.1-sink*2.92),d.z);
      const delta=d.yaw-root.rotation.y;
      if(snap||!wasVisible)root.rotation.y=d.yaw;
      else root.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*14);
      shade.position.set(d.x,d.y+.016,d.z);shade.rotation.y=root.rotation.y;
      shade.material.opacity=1-sink;
      thorax.rotation.z=collapse*.72;
      thorax.position.y=.017*Math.sin(t*2.6)+Math.abs(Math.sin(stride))*gait*.037;
      head.rotation.x=-.42*wind-.18*Number(alert)+.029*Math.sin(t*2.7)+.39*Math.sin(bite*Math.PI)+.47*collapse-.33*Math.sin(death*Math.PI*3);
      head.rotation.y=.052*Math.sin(t*1.86);
      jaw.rotation.x=.105+.045*Math.sin(t*2.81)+.7*wind+.83*smoothstep(bite,.5,1)+.2*Number(alert)+.28*death;
      tail.rotation.y=.22*Math.sin(t*2+i)+.122*Math.sin(stride*.5);
      legs.forEach((leg,j)=>{
        const a=stride+(j<2?0:Math.PI);
        leg.rotation.x=Math.sin(a)*.292*gait+collapse*(j%2?-.66:.56);
        leg.position.y=1.15+Math.max(0,Math.cos(a))*.103*gait;
      });
    };
  });
  const bat=night.scene;bat.scale.setScalar(.76);scene.add(bat);
  bat.traverse(p=>{if(p.isMesh)hideDetail(p.material,p.material.name);});
  const wings=['WingL','WingR'].map(id=>bat.getObjectByName(id));
  return (run,t,p,dt,snap,restored)=>{
    models.forEach((f,i)=>f(restored?null:run?.dragons[i],t,p,dt,snap));
    const b=run?.bat;bat.visible=!!b&&b.state!=='rest';
    if(!bat.visible)return;
    bat.scale.setScalar(.76*(b.state==='leave'?b.time/.55:1));
    bat.position.set(b.x,b.y,b.z);
    bat.rotation.y=Math.atan2(b.end.x-b.start.x,b.end.z-b.start.z)+(b.state==='swoop'?Math.PI:0);
    for(let i=0;i<2;i++)wings[i].rotation.z=(i===0?-1:1)*(.84*Math.sin(t*24)+.06);
  };
}
