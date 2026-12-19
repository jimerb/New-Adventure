import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DENS,STOMP_RADIUS} from './encounters.js';
import {hideDetail} from './hide.js';
const {lerp,smoothstep}=T.MathUtils;
function liveNeck(room,side,size){
  return smoothstep(room,.65,1.4)*(1-smoothstep(room,2*size,2.68*size))*(1-smoothstep(Math.abs(side),.48,1.04));
}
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
// Dust traces the edge of the stomp. Keep it on the floor so walls occlude it.
function tremor(scene){
  const ring=new T.Mesh(new T.RingGeometry(.972,1,72),new T.MeshBasicMaterial({
    color:0xffab4e,transparent:true,depthWrite:false,toneMapped:false,side:T.DoubleSide,
  }));
  ring.rotation.x=-Math.PI/2;scene.add(ring);
  return d=>{
    ring.visible=!!d&&(d.state==='rear'||d.shock>0);
    if(!ring.visible)return;
    const impact=d.shock>0,t=impact?1-d.shock/.45:1-d.time/d.duration;
    ring.position.set(d.x,d.y+.025,d.z);
    ring.scale.setScalar(STOMP_RADIUS*(impact?Math.min(1,.26+1.65*t):1));
    ring.material.opacity=impact ? .95*(1-t):.16+.56*t;
    ring.material.color.setHex(impact||d.time<.43?0xffdd8b:0xf68535);
  };
}
function sparks(scene){
  const geometry=new T.BufferGeometry(),positions=new T.BufferAttribute(new Float32Array(42),3);
  geometry.setAttribute('position',positions);
  const burst=new T.Points(geometry,new T.PointsMaterial({size:.042,transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending}));
  burst.frustumCulled=false;scene.add(burst);
  return (d,den,p)=>{
    burst.visible=!!d&&d.flash>0;
    if(!burst.visible)return;
    const blocked=d.impact==='guard',t=1-d.flash/(blocked ? .32:.48);
    const yaw=Math.atan2(p.x-d.x,p.z-d.z);
    // Contact stays on the visible surface whether the blow lands on
    // the snout or on the flank after a sidestep.
    const offset=Math.max(0,Math.cos(yaw-d.yaw))*den.size*1.25;
    burst.position.set(d.x+Math.sin(yaw)*.69+Math.sin(d.yaw)*offset,d.y+1.36+.27*offset,d.z+Math.cos(yaw)*.69+Math.cos(d.yaw)*offset);
    burst.material.color.setHex(blocked?0x99daff:d.impact==='counter'?0x96ffdc:0xffd06a);
    burst.material.opacity=1-t;
    for(let i=0;i<14;i++){
      const a=i*2.4,r=(.1+t)*(.4+i%5*.18);
      positions.setXYZ(i,Math.sin(a)*r,t*(1.8+i%7*.21-4*t),Math.cos(a)*r);
    }
    positions.needsUpdate=true;
  };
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
    const glint=materials.get('light'),eyeColor=eyes.color.clone(),ground=tremor(scene),burst=sparks(scene);
    let gait=0,lastStride=0;
    return (d,t,p,dt,snap)=>{
      const wasVisible=root.visible;
      root.visible=shade.visible=!!d&&Math.abs(p.y-d.y)<4&&Math.hypot(p.x-d.x,p.z-d.z)<64;
      ground(root.visible?d:null);burst(root.visible?d:null,den,p);
      if(!root.visible)return;
      const fallen=d.state==='slain',death=fallen?1-d.time/d.duration:0;
      // A bite can connect on its first tick. Follow through on the snap
      // during recovery even when there was no distance left to lunge.
      const snapTime=d.state==='recover'&&!d.shock?Math.max(0,1-(d.duration-d.time)/.31):0;
      const bite=d.state==='bite'?d.time/d.duration:snapTime;
      const wind=d.state==='windup'?1-d.time/d.duration:smoothstep(bite,.6,1);
      const alert=d.state==='notice'||d.state==='search';
      const rear=d.state==='rear'?smoothstep(1-d.time/d.duration,.05,.76)*smoothstep(d.time,0,.15):0;
      const slam=smoothstep(d.shock,.24,.45);
      const open=d.state==='exposed'?smoothstep(d.time,0,.35)*smoothstep(d.duration-d.time,0,.14):0;
      const recoil=d.state==='recoil'?Math.sin(Math.PI*d.time/d.duration):0;
      const flash=d.impact==='guard'?0:smoothstep(d.flash,.26,.48);
      const heat=Math.max(wind,bite);
      // Pull the head up and back if a player is passing the shoulder.
      const room=(p.x-d.x)*Math.sin(d.yaw)+(p.z-d.z)*Math.cos(d.yaw);
      const side=(p.x-d.x)*Math.cos(d.yaw)-(p.z-d.z)*Math.sin(d.yaw);
      const tuck=fallen?0:liveNeck(room,side,den.size);
      breath(t,heat);
      // The wet scales pick up the cool light of the lower passage.
      if(i===1)scales.emissive.setHex(flash?0xffbe78:0x469591);
      const sheen=i===1&&!fallen ? .044+.036*heat:0;
      scales.emissiveIntensity=flash?flash*.45:sheen;
      mouth.emissiveIntensity=heat*heat*.94;
      const fade=smoothstep(death,.06,.51);
      eyes.emissiveIntensity=(1-fade)*(.55+heat*1.6+rear);
      eyes.color.copy(eyeColor).multiplyScalar(1-.99*fade);
      glint.emissiveIntensity=(1-fade)*1.4;glint.color.setScalar(1-fade);
      // Roll around the ribcage, not the origin at the feet. The last
      // pose rests on one shoulder with the cheek and tail on the stones.
      const collapse=smoothstep(death,.08,.39),roll=smoothstep(death,.24,.72);
      const settle=Math.sin(smoothstep(death,.7,1)*Math.PI);
      const live=fallen?0:1,stride=d.stride;
      gait=live*lerp(gait,stride!==lastStride?1:0,Math.min(dt*11,1));
      lastStride=stride;
      root.position.set(d.x,d.y,d.z);
      const delta=d.yaw-root.rotation.y;
      if(snap||!wasVisible)root.rotation.y=d.yaw;
      else root.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*14);
      shade.position.set(d.x,d.y+.016,d.z);shade.rotation.y=root.rotation.y;
      shade.scale.x=1+.36*roll;shade.scale.y=1+.12*roll;
      thorax.rotation.z=roll*1.31-.048*settle+.09*recoil*d.dir;
      thorax.rotation.x=-.5*rear+.16*slam+.14*open-.15*recoil;
      thorax.position.x=roll*.98;
      thorax.position.y=.014*Math.sin(t*2.6)*live+Math.abs(Math.sin(stride))*gait*.037
        +.24*rear-.14*slam-.19*open-.39*collapse+.85*roll+.043*settle;
      head.rotation.x=-.42*wind-.18*Number(alert)+.029*Math.sin(t*2.7)*live+.39*Math.sin(bite*Math.PI)
        +.27*rear+.29*open+.48*collapse-.51*Math.sin(death*Math.PI*2)-.39*recoil-.85*tuck;
      head.position.z=.91-.39*tuck;
      head.rotation.y=live*.052*Math.sin(t*1.86)-.36*roll+recoil*d.dir*.34;
      head.rotation.z=-.26*roll+open*.12;
      jaw.rotation.x=.105+live*.045*Math.sin(t*2.81)+.7*wind+.2*Number(alert)
        +.11*death+.32*recoil+.31*rear+.18*open;
      tail.rotation.y=live*(.22*Math.sin(t*2+i)+.122*Math.sin(stride*.5)+.41*rear*d.dir)+.285*roll;
      tail.rotation.x=.51*rear-.1*roll;
      legs.forEach((leg,j)=>{
        const a=stride+(j<2?0:Math.PI),fore=j%2===0;
        leg.rotation.x=Math.sin(a)*.292*gait+collapse*(fore ? .89:-.78)+(fore?-.84:.54)*rear;
        leg.rotation.z=(j===0||j===3 ? .38:-.22)*roll;
        leg.position.y=1.15+Math.max(0,Math.cos(a))*.103*gait+(fore ? .26:.35)*rear+.1*roll
          +(fore ? .29:.068)*slam+(fore ? .32:.116)*open;
      });
    };
  });
  const bat=night.scene;bat.scale.setScalar(.76);scene.add(bat);
  bat.traverse(p=>{if(p.isMesh)hideDetail(p.material,p.material.name);});
  const wings=['WingL','WingR'].map(id=>bat.getObjectByName(id));
  return (run,t,p,dt,snap,restored)=>{
    models.forEach((f,i)=>{
      const d=run?.dragons[i];
      f(restored&&d?.state!=='slain'?null:d,t,p,dt,snap);
    });
    const b=run?.bat;bat.visible=!!b&&b.state!=='rest';
    if(!bat.visible)return;
    bat.scale.setScalar(.76*(b.state==='leave'?b.time/.55:1));
    bat.position.set(b.x,b.y,b.z);
    bat.rotation.y=Math.atan2(b.end.x-b.start.x,b.end.z-b.start.z)+(b.state==='swoop'?Math.PI:0);
    for(let i=0;i<2;i++)wings[i].rotation.z=(i===0?-1:1)*(.84*Math.sin(t*24)+.06);
  };
}
