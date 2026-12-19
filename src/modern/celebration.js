import * as T from 'three';

// The ceremony runs on elapsed seconds, independent of both the simulation
// and browser audio. A dropped frame never delays the return of the controls.
export const CEREMONY_SECONDS=8;
const smooth=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
const tau=2*Math.PI;

export function ceremonyFrame(t,moving=true){
  const rise=smooth(t,.55,3.25)*(1-smooth(t,5.17,7.12));
  const light=smooth(t,0,1.2)*(1-smooth(t,5.3,7.43));
  const settle=smooth(t,6.78,CEREMONY_SECONDS);
  return {
    lift:moving ? .56*rise : 0,
    turn:moving ? .38*Math.sin(tau*rise) : 0,
    arc:moving ? .27*(1-smooth(t,0,5))-.235*settle : 0,
    distance:moving?1.91+1.18*smooth(t,0,4.65)-.32*settle:2.77,
    light,settle,
    message:smooth(t,2.18,3.12)*(1-smooth(t,6.1,6.95)),
    flare:moving?smooth(t,2.65,3.04)*(1-smooth(t,3.04,4.4)):0,
  };
}

// Two diffused layers of light, with the brighter star at the lip of the cup.
// Use an alpha texture instead of a full-screen bloom pass.
function gleam(star){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const c=canvas.getContext('2d'),gradient=c.createRadialGradient(64,64,0,64,64,64);
  for(const [r,a] of [[0,1],[.12,.68],[.36,.25],[.65,.072],[1,0]])gradient.addColorStop(r,'rgba(255,255,255,'+a+')');
  c.fillStyle=gradient;c.fillRect(0,0,128,128);
  if(star){
    c.fillStyle='white';c.translate(64,64);
    c.beginPath();c.moveTo(0,-64);
    for(let i=0;i<4;i++){c.quadraticCurveTo(4,-4,64,0);c.rotate(Math.PI/2);}
    c.fill();
  }
  return new T.CanvasTexture(canvas);
}

export function sunRite(scene){
  const group=new T.Group();
  group.position.set(171.5,0,196.5);group.visible=false;scene.add(group);
  const shine={transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending};
  const star=gleam(true),soft=gleam(false);
  function glow(color,map){
    const sprite=new T.Sprite(new T.SpriteMaterial({...shine,color,map}));
    group.add(sprite);return sprite;
  }
  const aura=glow(0xffb444,soft),rim=glow(0xfff3c9,star);
  const seal=new T.Group();
  group.add(seal);
  const gold=new T.MeshBasicMaterial({...shine,color:0xffdf87,side:T.DoubleSide});
  for(const r of [.54,.58,.76]){
    const band=new T.Mesh(new T.RingGeometry(r-.004,r,128),gold);
    seal.add(band);
  }
  // Twelve sun points and smaller interleaved diamonds echo the altar inlay.
  const shape=new T.Shape();
  shape.moveTo(0,.5);shape.lineTo(.5,0);shape.lineTo(0,-.5);shape.lineTo(-.5,0);
  const jewel=new T.ShapeGeometry(shape);
  for(let i=0;i<48;i++){
    const a=tau*i/48,major=i%4===0;
    const ray=new T.Mesh(jewel,gold);
    const r=major ? .78 : .66;
    ray.position.set(Math.sin(a)*r,Math.cos(a)*r,0);
    ray.rotation.z=-a;ray.scale.set(major ? .058 : .024,major ? .37 : i%2 ? .047 : .126,1);
    seal.add(ray);
  }
  const waves=[0,1].map(()=>{
    const wave=new T.Mesh(new T.RingGeometry(.977,1,128),gold.clone());
    wave.rotation.x=-Math.PI/2;wave.position.y=.026;group.add(wave);
    return wave;
  });
  // One dynamic particle buffer. The trails are sampled along real 3D
  // curves so the chalice hides the sparks passing behind its bowl.
  const geometry=new T.BufferGeometry();
  const points=new T.BufferAttribute(new Float32Array(3*640),3);
  const colors=new T.BufferAttribute(new Float32Array(3*640),3);
  geometry.setAttribute('position',points);geometry.setAttribute('color',colors);
  const sparks=new T.Points(geometry,new T.PointsMaterial({
    ...shine,vertexColors:true,size:.063,map:star,
  }));
  sparks.frustumCulled=false;group.add(sparks);
  const palette=[0xffce59,0xfff5c4,0x66ffeb,0xffa032].map(c=>new T.Color(c));
  let count=0;
  function spark(x,y,z,c,k){
    if(k<=0||y<.05)return;
    points.setXYZ(count,x,y,z);
    colors.setXYZ(count++,c.r*k,c.g*k,c.b*k);
  }
  return (age,frame,moving)=>{
    group.visible=!!frame;
    if(!frame)return;
    const {lift,light,flare,arc}=frame;
    const t=moving?age:3.4;
    seal.position.set(-Math.sin(arc)*.48,1.21+lift,-Math.cos(arc)*.48);
    seal.rotation.set(0,arc,t*.19,'YXZ');
    seal.scale.setScalar(moving ? .57+.32*smooth(t,.45,3.1)+flare*.08 : .83);
    gold.opacity=light*(.68+.12*flare);
    aura.position.set(0,1.39+lift,-.16);
    aura.scale.setScalar(1.26+flare*.45);aura.material.opacity=light*.54;
    rim.position.set(.133,1.435+lift,.134);
    rim.scale.setScalar(.115+.14*flare);rim.material.opacity=light*.93;
    waves.forEach((wave,i)=>{
      const f=(t-[.14,2.86][i])/1.9;
      wave.visible=moving&&f>=0&&f<1;
      wave.scale.setScalar(.7+3.1*(1-(1-f)**2));
      wave.material.opacity=.82*(1-f)**2;
    });
    count=0;
    for(let i=0;i<220;i++){
      const v=i/220,h=(i%2?1:-1);
      const a=t*2.41-v*4.6;
      const r=.44+v*.53+.06*Math.sin(i*11);
      spark(h*r*Math.cos(a),1.25+lift+.37*Math.sin(a)+.52*v+.056*Math.sin(i*21),
        h*r*Math.sin(a),palette[i%2],(1-v)*.94);
    }
    // Three showers fan outward, then fall back under gravity.
    for(let j=0;j<3;j++)for(let i=0;i<140;i++){
      const u=t-[.28,2.84,4.65][j]-.32*((i*.618)%1);
      if(u<0||u>2.34)continue;
      const a=i*2.39996+j,r=(.3+((i*.913)%1)*1.26)*u;
      spark(r*Math.cos(a),1.41+(j===1 ? .56 : 0)+u*(.65+((i*.754)%1)*2.83-1.85*u),
        .59*r*Math.sin(a),palette[i%4],1.4*(1-smooth(u,.77,2.34))*(.76+.24*Math.cos(i+t*9)));
    }
    geometry.setDrawRange(0,count);points.needsUpdate=colors.needsUpdate=true;
    sparks.material.opacity=light;
  };
}
