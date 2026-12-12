import * as T from 'three';
import {dice} from './quests.js';

// The road has three landmarks. Inlaid symbols lie below the trail dots,
// while overhead blocks leave room for the player, creatures and cargo.
export function wayside(m,{put,box,gem,blade,disc,leaf,brass,jet,indigo}){
  const rand=dice('lantern orchard');
  const red=new T.MeshStandardMaterial({color:0xa53424,roughness:.91});
  const ivory=new T.MeshStandardMaterial({color:0xeddfb3,roughness:.84});
  const olive=new T.MeshStandardMaterial({color:0x466445,roughness:.9});
  for(const [x,z,stone,pattern] of [[130.5,247.5,indigo,'maze'],[171.5,247.5,red,'sun'],[208.5,247.5,olive,'star']]){
    for(const [r,mat,y] of [[2.1,jet,.002],[2.04,brass,.004],[1.96,stone,.006],[1.73,jet,.008]]){
      put(disc,mat,x,y,z,r,.002,r);
    }
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8,dx=Math.sin(a),dz=Math.cos(a);
      box(j%4?brass:ivory,x+dx*1.84,.009,z+dz*1.84,.07,.002,j%4 ? .09:.2,0,0,a);
      if(pattern==='sun'){
        box(brass,x+dx*1.2,.011,z+dz*1.2,.12,.002,j%2 ? .44:.82,0,0,a);
      }else if(pattern==='star'&&j%2===0){
        box(ivory,x+dx*.9,.011,z+dz*.9,.12,.002,j%4 ? .61:1.3,0,0,a);
      }
    }
    if(pattern==='sun')put(disc,brass,x,.011,z,.69,.003,.69);
    else if(pattern==='star')box(ivory,x,.012,z,.87,.003,.87,0,0,Math.PI/4);
    else for(let i=0;i<4;i++)for(const [u,v,w,d] of [[-.5,1,1.17,.13],[-1,.56,.13,.83],[-.53,.54,.13,.96]]){
      const a=i*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
      box(i%2?ivory:brass,x+c*u+s*v,.011,z-s*u+c*v,w,.002,d,0,0,a);
    }
  }
  // Spans divide the two long vistas without adding any new collision.
  for(const [x,mat,cloth] of [[158,m.blue,indigo],[193,m.dark,olive]]){
    const z=247.5,r=3.7;
    for(let j=-8;j<=8;j++){
      const a=Math.PI*j/17;
      box(j===0?brass:mat,x,2.74+Math.cos(a)*r,z+Math.sin(a)*r,.65,j===0 ? .73:.54,.68,0,a);
    }
    for(const k of [-1,1]){
      const side=z+k*3.54;
      box(mat,x,1.91,side,.86,3.82,.46);
      for(const y of [.23,2.81,3.54])box(mat,x,y,side,1.15,.22,.61);
      box(brass,x,2.67,side,.92,.1,.53);
      box(cloth,x,4.5,z+k*2.56,.105,1.73,.79);
      box(cloth,x,3.64,z+k*2.56,.1,.56,.56,0,Math.PI/4);
      box(brass,x,5.32,z+k*2.56,.18,.09,1.58);
      box(brass,x,4.39,z+k*2.56,.13,.37,.37,0,Math.PI/4);
    }
  }
  // Standards and finials frame the gate on both sides of the court.
  for(const k of [-1,1]){
    const x=171.5+k*7.61;
    for(const z of [233,238,242.51]){
      box(m.yellow,x,2.07,z,.49,4.14,.76);
      for(const y of [.32,3.68,4.06])box(m.yellow,x,y,z,.59,.22,1.05);
      box(brass,x,3.41,z,.53,.06,.83);
      put(gem,brass,x,4.43,z,.23,.49,.23);
    }
    for(const z of [235.5,240.3]){
      box(m.yellow,x,3.06,z,.36,.14,4.5);
      box(red,x-k*.182,2.49,z,.044,1.36,.76);
      box(red,x-k*.182,1.808,z,.044,.53,.53,0,Math.PI/4);
      box(brass,x-k*.213,2.43,z,.043,.37,.37,0,Math.PI/4);
    }
  }
  // The canopies rise from unwalkable ground behind the walls. The tips
  // overlap the top edges, never a doorway, a pickup or a low crossing.
  const oak=[0x304c31,0x346334,0x488237,0x6b963e,0x95ad47];
  const amber=[0x7f3d20,0xb95026,0xd87824,0xe39928,0xe8bd45];
  const trees=[[159.8,237,8,oak],[184,237,8,amber],[152,239,7,oak],[119,238,9,oak],
    [123,231,8.5,oak],[139,234,9,oak],[150,257,7,oak],[164,256,7,amber],
    [187,256,8,oak],[201,237,8,oak],[220,235,10,amber],[216,259,8,oak],[137,254,8.6,oak]];
  for(const [x,z,h,colors] of trees){
    put(blade,leaf,x,h*.5,z,.73,h,.74,0,0,0,0x603a22);
    for(let n=0;n<86;n++){
      const a=n*2.4,r=Math.sqrt(rand()),dy=rand()*2.5-r*1.95,sz=(1.74-r*.94)*(.57+.6*rand());
      const tint=colors[T.MathUtils.clamp(Math.floor(dy+1+rand()*2.2),0,4)];
      put(gem,leaf,x+4.85*r*Math.cos(a),h+dy,z+4.51*r*Math.sin(a),
        sz*1.36,sz*.93,sz*1.31,rand(),rand(),rand(),tint);
    }
  }
  const flowers=[0xffd460,0xffede0,0xed6754,0xb6a0ff];
  function flowerBed(x,z,dx,dz,n,w){
    for(let j=0;j<n;j++){
      const u=rand()-.5,v=rand()*.26,a=x+u*dx*w+v*dz,b=z+u*dz*w-v*dx;
      const h=.12+rand()*.29+.14*(1-2*Math.abs(u)),c=oak[Math.floor(rand()*oak.length)];
      put(gem,leaf,a,h*.51,b,.16,h*.53,.123,rand()-.5,rand()-.5,rand(),c);
      if(rand()>.52)continue;
      const shade=flowers[Math.floor(rand()*4)];
      put(gem,leaf,a,h,b,.069,.055,.062,rand(),rand(),0,shade);
      put(gem,leaf,a,h+.035,b,.031,.029,.033,0,0,0,0xffbf49);
    }
  }
  for(const x of [121.5,137,151,162,185,199,214]){
    flowerBed(x,244.08,-1,0,80,4);
    flowerBed(x+2,250.92,1,0,80,5);
  }
  for(const z of [233.5,236.5,241.5]){
    flowerBed(164.05,z,0,1,48,2.86);flowerBed(178.95,z,0,-1,48,2.86);
  }
  for(const z of [218,225,235]){
    flowerBed(128.05,z,0,1,37,2.1);flowerBed(132.95,z,0,-1,37,2.1);
  }
}
