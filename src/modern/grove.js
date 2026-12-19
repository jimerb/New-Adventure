import * as T from 'three';
import {dice} from './quests.js';

// A bough, with open sky between twigs. Instance colours supply the autumn
// palette and the shade under the tree, even on the back of each leaf.
function foliage(rand) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const c=canvas.getContext('2d');
  c.lineCap='round';
  function twig(x,y,dx,dy,size){
    c.lineWidth=size;c.strokeStyle='#4b3928';
    c.beginPath();c.moveTo(x,y);c.lineTo(x+dx,y+dy);c.stroke();
  }
  function leaf(x,y,a){
    c.save();c.translate(x,y);c.rotate(a);
    const l=17+rand()*26,b=l*(.32+rand()*.21);
    const light=54+rand()*40-y*.055;
    for(const k of [-1,1]){
      c.fillStyle='hsl(46,21%,'+(light+k*7)+'%)';
      c.beginPath();c.moveTo(0,0);
      c.quadraticCurveTo(l*.44,b*k,l,0);c.fill();
    }
    c.restore();
  }
  const bunches=[];
  for(let i=0;i<17;i++){
    const a=(i-8)*.179,r=128+rand()*71;
    const x=Math.sin(a)*r,y=-Math.cos(a)*r;
    twig(256,282,x,y,4);
    for(let j=0;j<6;j++){
      const f=.29+j*.121,b=a+(j%2?1:-1)*(.7+rand()*.74);
      const dx=Math.sin(b)*56,dy=-Math.cos(b)*56;
      twig(256+x*f,282+y*f,dx,dy,1.65);
      bunches.push([256+x*f+dx,282+y*f+dy]);
    }
  }
  for(const [x,y] of bunches)for(let j=0;j<9;j++)leaf(x+rand()*20-10,y+rand()*20-10,j*2.4+rand());
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;return map;
}

export function grove(put,wood){
  const rand=dice('sunlit boughs'),wind={value:0};
  const leaves=new T.MeshBasicMaterial({map:foliage(rand),alphaTest:.39,side:T.DoubleSide});
  leaves.onBeforeCompile=s=>{
    s.uniforms.breeze=wind;
    s.vertexShader='uniform float breeze;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float tip=length(position.xy);
      float phase=instanceMatrix[3].x*.54+instanceMatrix[3].z*.37;
      transformed.xy+=tip*vec2(.038*sin(breeze*1.43+phase),.025*sin(breeze*2.08+phase));`);
  };
  const spray=new T.PlaneGeometry(1,1,2,2);
  const bark=new T.CylinderGeometry(.58,1,1,7);
  const up=new T.Vector3(0,1,0),v=new T.Vector3(),q=new T.Quaternion(),e=new T.Euler();
  function limb(x,y,z,dx,dy,dz,width){
    v.set(dx,dy,dz);const h=v.length();
    e.setFromQuaternion(q.setFromUnitVectors(up,v.normalize()));
    put(bark,wood,x+dx/2,y+dy/2,z+dz/2,width,h+.05,width,e.z,e.x,e.y,0x644529);
  }
  const oak=[0x284126,0x3c632e,0x638431,0x86a737,0xb9ce58];
  const gold=[0x80331a,0xb94412,0xe87612,0xffa51a,0xffd459];
  function oakTree(x,z,h,amber=false,near=false){
    const palette=amber?gold:oak;
    const wide=near?4.35:3.1;
    limb(x,0,z,0,h*.74,0,.54);
    for(const side of [-1,1])limb(x,h*.46,z,side*1.55,h*.47,side*.45,.3);
    const n=near?16:10;
    for(let j=0;j<n;j++){
      const a=j*2.4+rand()*.4,r=Math.sqrt((j+1)/n);
      const dx=Math.sin(a)*r*wide,dz=Math.cos(a)*r*wide;
      const y=h+1.5-3.1*r*r+rand()*.9;
      const start=h*(.72-r*.31),size=near?3.6:3;
      limb(x,start,z,dx,y-start,dz,.115+.08*rand());
      for(let k=0;k<3;k++){
        const angle=a+2.09*k,tilt=rand()-.5;
        const shade=T.MathUtils.clamp(Math.floor(3.8-2.9*r*r+rand()*2-k*.7),0,4);
        put(spray,leaves,x+dx,y-.18*k,z+dz,size*1.26,size,1,tilt,k===2?1.27:tilt,angle,palette[shade]);
      }
    }
  }
  function pine(x,z){
    // Windswept, leaning east over the northern pass.
    limb(x,0,z,1.35,10,0,.53);
    for(let i=0;i<30;i++){
      const y=4.7+i*.19,a=i*2.4,r=3.1-i*.088;
      const dx=r*(Math.cos(a)+.46),dz=Math.sin(a)*r;
      const base=x+y*.135;
      limb(base,y,z,dx,-.52,dz,.095);
      put(spray,leaves,base+dx*.77,y-.4,z+dz*.77,1.1+r,.86+r*.49,1,.38,-.21,Math.PI/2-a,
        [0x264738,0x356849,0x4b805a][i%3]);
    }
  }
  function vine(x,z,angle,h){
    for(let j=0;j<h;j++)put(spray,leaves,x,3.93-j*.21,z,.68,.81,1,Math.PI+rand()-.5,0,angle,oak[1+j%3]);
  }
  return {leaves,oakTree,pine,vine,wind};
}
