import * as T from 'three';
import {ITEM_DEFS} from './interactions.js';
import {STARS,completed} from './starlight.js';
import {SWING} from './encounters.js';
const material=(color,metalness=.36)=>new T.MeshStandardMaterial({color,metalness,roughness:.39});
const bronze=material(0xad6028),gold=material(0xffca61),iron=material(0x30323c),wood=material(0x82401d,.03);
const leather=material(0x593123,.08),stitch=material(0x9b623b,.08),silver=material(0xeaffff),gem=material(0x27beae);
const flame=new T.MeshBasicMaterial({color:0xffdc78});
const cube=new T.BoxGeometry(),orb=new T.SphereGeometry(1,16,10);
function parts(group){
  function piece(geo,mat,x,y,z,w=1,h=1,d=1){
    const mesh=new T.Mesh(geo,mat);mesh.scale.set(w,h,d);mesh.position.set(x,y,z);
    group.add(mesh);return mesh;
  }
  const box=(m,...p)=>piece(cube,m,...p);
  const ball=(m,...p)=>piece(orb,m,...p);
  const ring=(mat,x,y,z,r,thick=.009)=>piece(new T.TorusGeometry(r,thick,7,24),mat,x,y,z);
  const shaft=(mat,height,rad,y,x=0,z=0,radB=rad,n=14)=>piece(new T.CylinderGeometry(rad,radB,height,n),mat,x,y,z);
  return {piece,box,ball,ring,shaft};
}
export function relic(id){
  const g=new T.Group(),{box,ball,piece,shaft,ring}=parts(g);
  if(id.endsWith('key')){
    const a=material(ITEM_DEFS[id].color,.25);
    shaft(a,.356,.033,.217);shaft(gold,.019,.044,.304);shaft(gold,.028,.05,.37);
    box(a,.071,.069,0,.142,.064,.059);box(a,.119,.126,0,.046,.091,.059);
    if(id==='yellow-key'){
      ring(a,0,.492,0,.115,.029);
      for(let j=0;j<8;j++)box(a,.15*Math.sin(j*Math.PI/4),.492+.15*Math.cos(j*Math.PI/4),0,.024,.055,.029).rotation.z=-j*Math.PI/4;
    }else{
      const rot=id==='white-key'?Math.PI/4:0;
      const frame=new T.Group();g.add(frame);frame.position.y=.496;frame.rotation.z=rot;
      const p=parts(frame);
      for(const k of [-1,1]){
        p.box(a,k*.09,0,0,.044,.22,.042);p.box(a,0,k*.09,0,.22,.044,.042);
      }
    }
    ball(id==='black-key'?gold:gem,0,.493,0,.046,.046,.034);
  }else if(id==='sword'){
    shaft(leather,.3,.039,.19);
    for(let j=0;j<10;j++)shaft(j%3?iron:gold,.009,.041,.078+.026*j);
    ball(gold,0,.04,0,.061,.069,.061);
    for(const k of [-1,1]){
      box(gold,k*.115,.337,0,.217,.047,.054).rotation.z=k*.25;
      ball(bronze,k*.22,.37,0,.035,.043,.032);
    }
    box(bronze,0,.34,0,.116,.116,.085).rotation.z=Math.PI/4;
    ball(gem,0,.34,.049,.044,.044,.019);
    const vertices=[],indices=[];
    for(const [y,r] of [[.342,.058],[.45,.066],[1.075,.042],[1.29,.001]]){
      const n=vertices.length/3;
      vertices.push(-r,y,0,0,y,r*.39,r,y,0,0,y,-r*.39);
      if(n)for(let i=0;i<4;i++){const j=(i+1)%4;indices.push(n+i-4,n+j-4,n+i,n+i,n+j-4,n+j);}
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(indices);
    const faceted=geo.toNonIndexed();faceted.computeVertexNormals();
    piece(faceted,silver,0,0,0);box(iron,0,.511,.024,.009,.21,.004);
  }else if(id==='ladder'){
    for(const k of [-1,1]){
      box(wood,k*.18,.46,0,.065,.9,.108);
      for(const y of [.06,.46,.86]){
        box(bronze,k*.18,y,0,.075,.081,.121);ball(gold,k*.18,y,.063,.017,.017,.013);
      }
    }
    for(let y=.11;y<.92;y+=.18)box(wood,0,y,0,.32,.043,.064);
    box(leather,0,.46,.073,.434,.075,.041);box(gold,0,.46,.098,.075,.075,.016);
  }else if(id==='magnet'){
    piece(new T.TorusGeometry(.144,.057,9,22,Math.PI),material(0xc63627,.14),0,.309,0);
    for(const k of [-1,1]){
      shaft(material(0xc63627,.18),.22,.057,.207,k*.144);
      shaft(silver,.078,.057,.061,k*.144);
    }
  }else if(id==='chalice'){
    shaft(gold,.045,.128,.048,0,0,.155);
    shaft(gold,.063,.041,.096,0,0,.117);shaft(gold,.25,.033,.2);
    ball(gold,0,.221,0,.07,.063,.07);
    const profile=[[0,.289],[.07,.31],[.14,.364],[.17,.524],[.19,.56],[.18,.57],[.16,.56],[.135,.408],[.088,.36],[0,.35]];
    piece(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),32),gold,0,0,0);
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6;ball(j%2?bronze:gem,.172*Math.sin(a),.496,.172*Math.cos(a),.016,.032,.016);
    }
    for(const k of [-1,1])ring(gold,k*.177,.45,0,.071,.017);
  }else ball(new T.MeshBasicMaterial({color:0xc9f6ff}),0,.127,0,.048,.048,.048);
  return g;
}
// Hand and glint sample the same curve. The blade crosses the reticle
// during the contact window even if a frame is skipped between poses.
function cut(hand,elapsed,side,direction){
  const {smoothstep,lerp}=T.MathUtils;
  const raise=smoothstep(elapsed,0,.115)*(1-smoothstep(elapsed,.32,SWING));
  const across=smoothstep(elapsed,.095,.337),u=direction===1?across:1-across;
  const extend=Math.sin(u*Math.PI);
  hand.position.set(
    side*lerp(.95,1.02-.91*u,raise)-.056*extend,
    lerp(-.263,-.097-.236*u,raise),
    lerp(-.638,-.626-.103*u,raise)-.123*extend
  );
  hand.rotation.set(
    lerp(-.89,-.54-.85*u,raise),
    lerp(.085,.19-.34*u,raise),
    lerp(-.28,-.45+1.58*u,raise)+.22*extend
  );
}
function bladeTrail(scene){
  const steps=9,segments=[],colors=[],positions=new T.BufferAttribute(new Float32Array(6*(steps+1)),3);
  for(let i=0;i<=steps;i++){
    const j=2*i;
    if(i)segments.push(j-2,j-1,j,j,j-1,j+1);
    const alpha=.32*(1-i/steps)**2;
    colors.push(.36,.73,1,0,.96,.96,1,alpha);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',positions);
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,4));
  geometry.setIndex(segments);
  const trail=new T.Mesh(geometry,new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,vertexColors:true,depthWrite:false,blending:T.AdditiveBlending}));
  trail.frustumCulled=false;scene.add(trail);
  const sample=new T.Object3D(),point=new T.Vector3();
  return (elapsed,side,dir,visible)=>{
    trail.visible=visible&&elapsed>.105&&elapsed<.41;
    if(!trail.visible)return;
    for(let i=0;i<=steps;i++){
      cut(sample,T.MathUtils.clamp(elapsed-i*.011,.095,.337),side,dir);
      for(let j=0;j<2;j++){
        point.set(0,j ? .864:.29,0).applyQuaternion(sample.quaternion).add(sample.position);
        positions.setXYZ(i*2+j,point.x,point.y,point.z);
      }
    }
    positions.needsUpdate=true;
  };
}
export function equipment(){
  // Render hands and their props after the world so masonry never slices through them.
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(62,1,.016,8);
  const hand=new T.Group(),lamp=new T.Group();scene.add(hand,lamp);
  const trail=bladeTrail(scene);
  const key=new T.DirectionalLight(0xffe7ba,2.5);key.position.set(-2,3,2);
  scene.add(key,new T.HemisphereLight(0xfff1da,0x7c5446,1.22));
  const warm=new T.PointLight(0xff9e3a,.35,1.6);scene.add(warm);
  const {shaft,box,ring,ball}=parts(lamp);
  shaft(bronze,.045,.109,-.109,0,0,.091,8);
  shaft(gold,.016,.102,-.077,0,0,.102,8);
  shaft(iron,.034,.09,-.136,0,0,.083,8);
  shaft(bronze,.034,.107,.106,0,0,.107,8);
  shaft(gold,.013,.11,.089,0,0,.11,8);
  shaft(bronze,.058,.038,.152,0,0,.11,8);
  // Three jewel settings make the side quest visible without an extra HUD.
  const stones=STARS.map(({room,color},i)=>{
    const angle=(i-1)*.45+.58,x=.095*Math.sin(angle),z=.095*Math.cos(angle);
    ball(gold,x,.124,z,.017,.017,.017);
    const lit=new T.MeshBasicMaterial({color});
    const stone=ball(iron,x*1.115,.124,z*1.115,.011,.011,.011);
    return {room,lit,stone};
  });
  shaft(iron,.038,.049,.184,0,0,.05,8);ring(bronze,0,.236,0,.051,.01);
  const wick=ball(flame,0,.004,0,.031,.076,.031);
  const glass=shaft(new T.MeshBasicMaterial({color:0xffb534,transparent:true,opacity:.52}),.17,.081,.005,0,0,.081,8);
  for(let i=0;i<8;i++)box(bronze,Math.sin(i*.785)*.084,.005,Math.cos(i*.785)*.084,.012,.183,.012);
  const glove=new T.Group();hand.add(glove);
  const h=parts(glove);
  h.ball(leather,.028,0,0,.077,.093,.069);
  for(let i=0;i<4;i++)h.ball(i%2?leather:stitch,-.005,.052-i*.031,.037,.065,.022,.036);
  h.ball(stitch,.037,.049,.068,.069,.029,.036).rotation.z=-.61;
  h.shaft(leather,.82,.074,-.42,.168,.074,.111).rotation.z=.41;
  h.shaft(bronze,.038,.086,-.106,.037,.04).rotation.z=.41;
  let pace=0,rise=0,lastHeld,draw=0;
  return {scene,camera,hand,lamp,glove,update(game,settings,t,aspect,dt,snap){
    if(camera.aspect!==aspect){camera.aspect=aspect;camera.updateProjectionMatrix();}
    const side=Math.min(aspect,1.8)*.24;
    const s=game.sim,walking=s.grounded?Math.min(1,Math.hypot(s.position.x-s.previous.x,s.position.z-s.previous.z)*13):0;
    const blend=1-Math.exp(-11*dt),phase=s.distance*2.08;
    pace=snap||!settings.motion?0:T.MathUtils.lerp(pace,walking,blend);
    rise=snap||!settings.motion?0:T.MathUtils.lerp(rise,T.MathUtils.clamp(s.vy*.005,-.019,.018),blend);
    const swingX=Math.sin(phase)*pace*.012,bob=Math.sin(phase*2)*pace*.009;
    // Let the carried gear absorb the footfalls. The horizon stays level.
    lamp.position.set(-side+swingX,-.235+bob+rise,-.55);lamp.scale.setScalar(.62);
    lamp.rotation.z=.075+(settings.motion ? .016*Math.sin(t*2)+4*swingX:0);warm.position.copy(lamp.position);warm.position.z+=.15;
    for(const {room,stone,lit} of stones)stone.material=game.run?.stars?.includes(room)?lit:iron;
    const bright=completed(game.run);
    glass.material.color.setHex(bright?0xffedab:0xffb534);
    wick.visible=glass.visible=settings.lantern;
    warm.intensity=settings.lantern?(bright ? .5 : .35):0;
    wick.scale.y=.073+Math.sin(t*17)*.007;
    const id=game.held?.id,elapsed=SWING-(game.run?.thrust??0),dir=game.run?.swingSide??1;
    hand.visible=!!id&&!game.climb;
    if(lastHeld!==id){lastHeld=id;draw=.21;}
    draw=snap||!settings.motion?0:draw*Math.exp(-dt*14);
    if(id==='sword')cut(hand,elapsed,side,dir);
    else {hand.position.set(side*.95,-.263,-.638);hand.rotation.set(-.29,.085,-.12);}
    const flinch=settings.motion?Math.max(0,(game.run?.hurt??0)-.72)*.29:0;
    hand.position.x-=swingX;hand.position.y+=bob+rise-draw-flinch;
    lamp.position.y-=flinch*.65;
    trail(elapsed,side,dir,settings.motion&&hand.visible&&id==='sword');
    hand.scale.setScalar(id==='ladder' ? .49:id==='sword' ? .79:.69);
    glove.position.set(id==='ladder' ? .18:id==='magnet' ? .14:0,0,0);
    if(id)hand.children.at(-1).position.y=-(id==='ladder' ? .39:id==='magic-dot' ? .05:.18);
  }};
}
