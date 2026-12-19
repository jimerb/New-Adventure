import * as T from 'three';

// These are the very same gold inlays and gate standards seen on the
// outward journey. Their light depends on distance, so it works on reload
// and when approaching Yellow from either side of the road.
export function homecoming(scene,lamps,brass){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [stop,colour] of [[0,'#fffdeb'],[.09,'#ffd474bf'],[.32,'#ff8c184d'],[1,'#ff730000']])g.addColorStop(stop,colour);
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const points=[];
  function beacon(x,y,z,size){
    const light=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    light.position.set(x,y,z);light.scale.setScalar(size);scene.add(light);
    return light;
  }
  const flames=new T.OctahedronGeometry(1,1);
  const fire=new T.MeshBasicMaterial({color:0xffdf73});
  for(const [j,z] of [242.51,238,233].entries())for(const k of [-1,1]){
    const x=171.5+k*7.61;
    const flame=new T.Mesh(flames,fire);flame.position.set(x,4.85,z);scene.add(flame);
    const halo=beacon(x,4.85,z,3.6);
    const lamp={x:x-k*.93,y:3.84,z,lum:0};
    lamps.push(lamp);
    points.push({flame,halo,lamp,j});
  }
  const seals=[];
  function inlay(x){
    const mat=brass.clone();mat.emissive.setHex(0xff9d17);mat.emissiveIntensity=0;
    const halo=beacon(x,.19,247.5,4.1);halo.scale.y=1.38;
    seals.push({x,mat,halo});
    return mat;
  }
  const sun=beacon(171.5,5.08,231.68,4.6);
  function update(p,time,level,motion){
    const approach=Math.hypot(p.x-171.5,Math.max(0,p.z-242));
    const surface=p.y>-.8&&p.z>222?level:0;
    const pulse=motion ? .94+.06*Math.sin(time*3):1;
    function shine(halo,amount){
      halo.visible=amount>.01;halo.material.opacity=amount*pulse;
    }
    for(const {x,mat,halo} of seals){
      const d=Math.hypot(p.x-x,p.z-247.5);
      const strength=surface*(1-T.MathUtils.smoothstep(d,7,x===171.5?48:20));
      mat.emissiveIntensity=strength*3.8*pulse;
      shine(halo,strength*.84);
    }
    shine(sun,surface*(1-T.MathUtils.smoothstep(approach,9,26)));
    for(const {flame,halo,lamp,j} of points){
      const strength=surface*(1-T.MathUtils.smoothstep(approach,11-j*3,15-j*3));
      const flicker=motion?Math.sin(time*11+j*5+lamp.x):0;
      flame.visible=strength>.01;
      flame.scale.set(.175,.44+.13*flicker,.175).multiplyScalar(strength);
      flame.rotation.z=.15*flicker;
      shine(halo,strength);
      lamp.lum=strength*29;
    }
  }
  return {inlay,update};
}
