import * as T from 'three';
import {dice} from './quests.js';
import {STARS} from './starlight.js';
import {wayside} from './wayside.js';
import {catacombs} from './catacombs.js';
import {grove} from './grove.js';
import {homecoming} from './homecoming.js';

function inscription(scene,text,width,height,x,y,z,rot=0,plaque=false){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=Math.round(1024*height/width);
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  const fill=c.createLinearGradient(0,0,w*.55,h);
  const tones=plaque?['#96602b','#f4d47b','#b37830','#f9dc89','#ae7429']:['#101e25','#304041','#12282e','#162f37','#101c24'];
  tones.forEach((tone,i)=>fill.addColorStop(i/4,tone));
  c.fillStyle=fill;c.fillRect(0,0,w,h);
  for(let i=0;i<h*2;i++){c.fillStyle=i%2?'#0000000b':'#ffffff11';c.fillRect(0,Math.random()*h,w,1);}
  for(const a of [10,21,28]){
    c.strokeStyle=plaque?(a===21?'#ffed99':'#583114'):'#bd9c59';
    c.lineWidth=a===10?7:2;c.strokeRect(a,a,w-2*a,h-2*a);
  }
  for(const i of [47,w-47])for(const j of [47,h-47]){
    c.beginPath();c.arc(i,j,9,0,7);c.fillStyle='#482810';c.fill();
    c.beginPath();c.arc(i-2,j-3,6,0,7);c.fillStyle='#ffe29d';c.fill();
  }
  c.textAlign='center';c.textBaseline='middle';
  function line(s,sz,py){
    c.font='bold '+sz+'px Georgia,serif';c.fillStyle='#fff8c6';c.fillText(s,w/2,py+3,w-136);
    c.fillStyle=plaque?'#472815':'#ffdc87';c.fillText(s,w/2,py,w-136);
  }
  if(plaque){
    line('✦',73,h*.23);line('C R E A T E D   B Y',43,h*.42);line('Jim Berry',149,h*.67);
    c.strokeStyle='#703f1a';c.lineWidth=3;
    for(const [x1,x2] of [[135,432],[592,889]]){c.beginPath();c.moveTo(x1,h*.23);c.lineTo(x2,h*.23);c.stroke();}
  }else if(Array.isArray(text)){
    line('✦',73,h*.20);
    text.forEach((s,i)=>line(s,54,h*(.39+i*.18)));
  }else line(text,86,h*.52);
  const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  const plane=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshStandardMaterial({map:t,metalness:plaque ? .34:.09,roughness:.47,emissiveMap:t,emissive:0xffffff,emissiveIntensity:.22}));
  plane.position.set(x,y,z);plane.rotation.y=rot;scene.add(plane);
}
export function decorate(scene,world,m,texture){
  const rand=dice('Thornwood'),groups=new Map(),lamps=[];
  const brass=new T.MeshStandardMaterial({color:0xe8aa47,metalness:.48,roughness:.36});
  const jet=new T.MeshStandardMaterial({color:0x211d22,metalness:.5,roughness:.46});
  const ember=new T.MeshBasicMaterial({color:0xffc667}),lit=new T.MeshBasicMaterial({color:0xffedb1});
  const leaf=new T.MeshStandardMaterial({color:0xffffff,flatShading:true,roughness:.91,side:T.DoubleSide});
  const cube=new T.BoxGeometry(),gem=new T.IcosahedronGeometry(1,0),disc=new T.CylinderGeometry(1,1,1,24),blade=new T.ConeGeometry(1,1,3);
  const obj=new T.Object3D();
  function put(geo,mat,x,y,z,w,h,d,rz=0,rx=0,ry=0,tint=0xffffff){
    const key=geo.id+'-'+mat.id+(mat===leaf||mat===trees.leaves?'-'+Math.floor(x/40)+'-'+Math.floor(z/40):'');
    if(!groups.has(key))groups.set(key,{geo,mat,parts:[]});
    obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz);obj.scale.set(w,h,d);obj.updateMatrix();
    groups.get(key).parts.push([obj.matrix.clone(),new T.Color(tint)]);
  }
  const trees=grove(put,leaf);
  const box=(mat,...args)=>put(cube,mat,...args);
  const dot=(mat,x,y,z,r)=>put(gem,mat,x,y,z,r,r,r);
  function torch(x,y,z,lum=15){
    box(jet,x,y-.22,z,.115,.7,.11);
    put(disc,brass,x,y-.015,z,.165,.1,.165);
    put(gem,ember,x,y+.19,z,.126,.277,.126);
    dot(lit,x,y+.14,z+.064,.095);
    lamps.push({x,y:y+.31,z:z+.27,lum,torch:true});
  }
  function arch(x,y,z,r,material){
    for(let i=-6;i<=6;i++){
      const angle=i*Math.PI/13;
      box(i===0?brass:material,x+Math.sin(angle)*r,y+Math.cos(angle)*r,z,.24*r,i===0 ? .49:.32,.35,-angle);
    }
  }
  function emblem(x,y,z,castle,r,facing=1){
    const sun=castle==='yellow',sides=sun?20:4;
    if(sun)for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      box(brass,x+Math.sin(a)*r*1.18,y+Math.cos(a)*r*1.18,z,.08,r*(i%2 ? .43:.71),.13,-a);
    }
    const rot=castle==='white'?Math.PI/4:0;
    for(const [mat,b,dep] of [[brass,1,0],[jet,.86,.06],[brass,.6,.12]]){
      if(sun)put(disc,mat,x,y,z+dep,r*b,.147,r*b,0,Math.PI/2);
      else box(mat,x,y,z+dep*facing,1.58*r*b,1.58*r*b,.14,rot);
    }
    if(sides===4)dot(lit,x,y,z+.24*facing,r*.31);
  }
  for(const gate of world.boxes.filter(b=>b.kind==='G')){
    const x=gate.x+gate.w/2,y=gate.y,z=gate.z+4;
    const type=gate.id==='G-Y'?'yellow':gate.id==='G-W'?'white':'black',wall=m[type];
    const cloth=new T.MeshStandardMaterial({color:({yellow:0x962f21,white:0x306b8b,black:0x65223a})[type]});
    const outside=type!=='white';
    if(outside){
      box(wall,x,5.68,z-.23,12,3.32,.65);
      for(let i=-5;i<=5;i++)box(wall,x+i,7.75,z-.33,.61,.87,.83);
      box(wall,x,7,z-.04,13,.3,.77);box(brass,x,6.82,z+.24,12,.066,.13);
      emblem(x,5.08,z+(type==='black'?1.24:.35),type,.79);
      for(const k of [-1,1]){
        const a=x+k*5.62;
        // The lower tower is set into the wall. Keep the ground clear.
        box(wall,a,8.1,z-.41,3.8,3.84,3.34);
        box(wall,a,3.1,z-.04,3.8,6.2,.29);
        for(const [h,w] of [[.35,4.18],[1,4],[4.11,3.96],[8.43,3.99],[9,4.36],[9.51,4.5]]){
          box(wall,a,h,h<4.3?z+.12:z-.4,w,.29,h<4.3 ? .23:w-.28);
        }
        for(let j=-2;j<=2;j++){
          box(wall,a+j*.87,8.76,z+1.4,.5,.59,.62);
          if(j%2===0)for(const l of [-1,1]){
            box(wall,a+j*.86,10.37,z-.4+l*1.61,.93,1.24,.9);
            if(j===0)box(wall,a+l*1.71,10.37,z-.4,.86,1.24,.93);
          }
        }
        for(const j of [-1,1]){
          box(wall,a+j*1.72,4.46,z+.1,.37,7.99,.29);
          box(jet,a+j*.74,7.04,z+1.27,.27,1.29,.087);
          box(wall,a+j*.74,6.38,z+1.32,.55,.13,.25);
        }
        box(brass,a,5.78,z+.28,2.29,.096,.092);
        box(cloth,a,4.32,z+.26,1.65,2.84,.088);
        box(cloth,a,2.93,z+.26,1.16,1.16,.08,Math.PI/4);
        for(const j of [-1,1])box(brass,a+j*.737,4.32,z+.31,.035,2.84,.023);
        emblem(a,4.34,z+.367,type,.431);
        for(let j=0;j<7;j++)box(wall,x+k*1.77,.29+j*.59,z+.13,.52,.566,.59);
        torch(x+k*2.52,2.26,z+.42,19);
      }
      box(wall,x,3.83,z-.12,3.21,.79,.38);
      arch(x,2.13,z+.27,1.724,wall);
    }else{
      arch(x,y+1.35,z+.09,1.68,wall);
      for(const k of [-1,1]){
        box(wall,x+k*1.85,y+1.32,z+.09,.61,2.64,.41);
        box(wall,x+k*3.46,y+1.58,z+.09,2.8,3.14,.25);
        emblem(x+k*3.4,y+2.15,z+.26,type,.44);
        torch(x+k*2.5,y+1.67,z+.46,18);
      }
    }
    const room=world.rooms.find(r=>r.id===gate.id[2]+'G');
    for(const k of [-1,1])for(const j of (type==='black'?[3]:[3,10])){
      // The gate is half a metre off the room centre in the source plan.
      // Set the piers into the side walls with 12 cm of visible relief.
      const a=(k<0?room.x+1:room.x+room.w-1)+k*.12;
      box(wall,a,y+2.1,gate.z-j,.48,4.2,.9);
      box(brass,a,y+3.47,gate.z-j,.61,.12,1.05);
      torch(a-k*.41,y+2.03,gate.z-j+.27);
    }
  }
  // The vaulted space in White Castle is 6.5 m tall. The ribs spring from
  // above the doors and end in gold keystones over a clear, unbroken floor.
  const silver=new T.MeshStandardMaterial({color:0xccdae6,metalness:.34,roughness:.47});
  const azure=new T.MeshStandardMaterial({color:0x274772,roughness:.87});
  const ice=new T.MeshBasicMaterial({color:0xaeeeff});
  for(const z of [327.19,332.5,337.74]){
    for(const k of [-1,1]){
      const x=163+k*8.93;
      box(m.white,x,-2.7,z,.38,5,.78);
      for(const y of [-4.91,-1.83,-1.57])box(silver,x,y,z,.53,.14,1.01);
      box(brass,x,-1.69,z,.47,.062,.91);
      for(let j=0;j<11;j++){
        const a=(j+.5)*Math.PI/22,r=8.92;
        const tilt=Math.atan2(k*2.86*Math.sin(a),r*Math.cos(a));
        const w=Math.hypot(r*Math.cos(a),2.86*Math.sin(a))*.149;
        box(m.white,163+k*Math.sin(a)*r,.94-2.86*(1-Math.cos(a)),z,w,.38,.46,-tilt);
      }
    }
    put(disc,brass,163,.67,z,.37,.26,.37);
    put(gem,ice,163,.29,z,.29,.54,.29);
    lamps.push({x:163,y:-.26,z,lum:30,color:0xace3ff});
  }
  // Diamond pennants echo the white key. Group the lights in pairs so a
  // player entering the hall can identify the next opening immediately.
  for(const k of [-1,1]){
    const x=163.5+k*4.11;
    box(azure,x,-2.08,327.041,1.85,4,.07);
    box(azure,x,-4.05,327.041,1.306,1.306,.07,Math.PI/4);
    box(brass,x,-.13,327.115,2.22,.12,.14);
    for(const a of [-1,1])box(silver,x+a*.82,-2.06,327.09,.036,3.85,.03);
    emblem(x,-2,327.138,'white',.58);
    box(m.white,163.5+1.86*k,-3.22,327.12,.68,3.96,.41);
    torch(163.5+2.0*k,-2.98,327.54,21);
    for(const z of [328.5,331.5,334.5,337.5]){
      box(azure,163.5+k*1.15,-5.196,z,.19,.007,3);
      box(brass,163.5+k*1.15,-5.191,z,.052,.003,3);
    }
  }
  arch(163.5,-2.87,327.19,1.81,m.white);
  for(let j=0;j<4;j++)box(azure,163.5,-5.195,328.5+j*2.8,.54,.007,.54,0,0,Math.PI/4);

  // In Black Castle a line of bronze fire bowls lights the red dragon's
  // silhouette. Suspended hardware stays above even a fully extended jaw.
  const oxblood=new T.MeshStandardMaterial({color:0x792128,roughness:.88});
  for(const x of [76,83,90.5,98,105]){
    box(jet,x,4.1,127.5,.54,.31,15.02);
    for(const k of [-1,1]){
      const z=127.5+5.84*k;
      put(disc,brass,x,3.87,z,.069,.56,.069);
      put(disc,jet,x,3.61,z,.58,.21,.58);
      put(disc,brass,x,3.47,z,.47,.082,.47);
      put(gem,ember,x,3.35,z,.367,.181,.367);
      lamps.push({x,y:3.18,z,lum:17,color:0xff9146});
      if(x!==90.5){
        const wallZ=127.5+7.429*k;
        box(m.black,x,1.89,wallZ,.57,3.78,.193);
        box(brass,x,3.63,wallZ,.88,.157,.28);
        box(oxblood,x,2.2,wallZ-.111*k,1.48,2.62,.063);
        emblem(x,2.19,wallZ-.18*k,'black',.45,-k);
      }
    }
  }
  for(const x of [84,90.5,97]){
    put(disc,jet,x,3.96,127.5,.57,.18,.57);
    put(disc,brass,x,3.847,127.5,.42,.08,.42);
    put(gem,ice,x,3.753,127.5,.36,.167,.36);
    lamps.push({x,y:3.41,z:127.5,lum:8,color:0xe7c4ff});
  }
  // The northern route passes through three different spaces on one line.
  // Cross-beams and changing standards make each threshold visible at speed.
  const indigo=new T.MeshStandardMaterial({color:0x254b78,roughness:1});
  const welcome=homecoming(scene,lamps,brass);
  wayside(m,{put,box,gem,disc,leaf,brass,jet,indigo,oakTree:trees.oakTree,inlay:welcome.inlay});
  trees.pine(83,152);
  for(const [z,n] of [[177,4],[177.5,8],[178,6],[183.5,5],[184,8]])trees.vine(91.92,z,-Math.PI/2,n);
  for(const [x,z,rise,r,stone] of [[130.5,237,2.56,2.69,m.blue],[130.5,214,2.56,2.69,m.blue],
    [90,194,2.32,2.16,m.blue],[90,169,2.32,2.16,m.blue],[90.5,111,2.14,1.68,m.black]]){
    arch(x,rise,z,r,stone);
    for(const k of [-1,1]){
      box(stone,x+k*r,rise*.6,z,.33,rise*1.26,.59);
      box(brass,x+k*r,rise,z,.38,.104,.63);
      if(z!==111){
        box(indigo,x+k*(r-.33),3.57,z+.21,.58,1.28,.07);
        box(brass,x+k*(r-.33),3.37,z+.26,.26,.26,.07,Math.PI/4);
      }
    }
    dot(brass,x,rise+r,z+.23,.16);
  }
  for(const [x,y,z] of [[89.15,0,110],[91.85,0,110],[82,0,120.18],[98,0,120.18],
    [83,0,139.15],[97,0,139.15],[207.12,-5.2,273],[209.88,-5.2,273],[164,0,193.15],[179,0,193.15]]){
    torch(x,y+2.14,z,15);
  }
  // Paired lanterns mark the mouth of the descent, visible from the road.
  for(const k of [-1,1]){
    const x=208.5+k*1.88;
    box(m.dark,x,1.8,251.21,.73,3.6,.69);
    torch(x,2,250.82,14);
  }
  arch(208.5,2.22,251.22,1.78,m.dark);
  emblem(208.5,1.76,267.93,'white',.66,-1);
  for(const x of [209.66,207.34])torch(x,1.37,267.82,8);
  // Under Black Castle the crossing and return gallery are stacked.
  // Short spans of amber light below, a gilt border on the floor above.
  for(const [i,x] of [45,55,65,75,85].entries()){
    const z=i%2===0?74.14:76.86;
    torch(x,-3.26,z,11);
    box(m.black,x,-1.31,75.5,.52,.62,3);
    box(brass,x,-1.64,75.5,.11,.045,3);
  }
  for(const k of [-1,1])box(brass,61.5,.008,74.5+k*1.06,25,.012,.06);
  for(const [x,z] of [[50.5,73.16],[72.5,75.84]])torch(x,2.04,z,13);
  for(const k of [-1,1]){
    for(const z of [197,203,209,215,221]){
      const x=171.5+k*1.65;
      box(brass,x,.009,z,.048,.012,6);
      box(brass,x,.015,z,.234,.012,.234,0,0,Math.PI/4);
    }
  }
  box(indigo,171.5,2.08,193.052,3.92,4.2,.1);
  emblem(171.5,2.68,193.19,'yellow',.78);
  // An old inscription across the gallery is level with the landing.
  // The floor below it and the stair edges stay completely traversable.
  box(jet,165.1,2.37,212.05,4.92,2.82,.1);
  inscription(scene,['Over a wall of black stone','a single spark lies waiting.','Carry it to the eastern seal.'],
    4.82,2.72,165.1,2.37,212.107);
  for(const j of [-1,1]){
    torch(165.1+2.75*j,2.14,212.16,12);
    box(brass,165+1.31*j,1.087,219.25,.045,.012,2.38);
    for(let step=0;step<6;step++){
      box(brass,165+1.31*j,(step+1)*.18+.007,223.25-.5*step,.045,.012,.48);
    }
  }
  for(let step=0;step<6;step++){
    box(brass,165,(step+1)*.18+.007,223.45-.5*step,2.58,.012,.043);
  }
  // A pair of inlaid chevrons marks the crossing even when the ladder is gone.
  const arrow=new T.Shape();
  arrow.moveTo(-.5,-.5);arrow.lineTo(0,.16);arrow.lineTo(.5,-.5);
  arrow.lineTo(.5,-.16);arrow.lineTo(0,.5);arrow.lineTo(-.5,-.16);arrow.closePath();
  const chevron=new T.ExtrudeGeometry(arrow,{depth:1,bevelEnabled:false});
  for(const b of world.boxes.filter(b=>b.kind==='L')){
    for(const k of [-1,1]){
      const x=b.x+(k<0?0:b.w),z=b.z+b.d/2;
      for(const y of [1.285,1.515]){
        put(chevron,jet,x,b.y+y,z,.404,.196,.012,0,0,k*Math.PI/2);
        put(chevron,brass,x+k*.012,b.y+y,z,.345,.15,.008,0,0,k*Math.PI/2);
      }
    }
  }
  // Gate lanterns, road signs, the high altar and a private dedication.
  for(const [x,z,label,rot] of [[145,244.04,'←  BLUE MAZE',0],[199,244.04,'LOWER MAZE  →',0]]){
    inscription(scene,label,2.65,.52,x,2.24,z,rot);
  }
  for(const k of [-1,1])torch(171.5+k*2.45,2.17,193.18,26);
  const altar={x:171.5,y:3.7,z:196.5,lum:23};
  lamps.push(altar);
  // A lapis shaft, two courses of hammered brass, and a twelve-point sun.
  // The chalice rests on the raised centre of the inlay at 0.87 m.
  const lapis=new T.MeshStandardMaterial({color:0x224054,metalness:.23,roughness:.45});
  function altarCourse(mat,y,r,h){put(disc,mat,altar.x,y,altar.z,r,h,r);}
  altarCourse(jet,.07,.667,.14);
  altarCourse(brass,.158,.653,.045);
  altarCourse(lapis,.402,.521,.456);
  altarCourse(brass,.211,.539,.027);
  altarCourse(brass,.584,.539,.027);
  altarCourse(jet,.657,.596,.066);
  altarCourse(brass,.71,.64,.044);
  altarCourse(lapis,.769,.681,.075);
  altarCourse(brass,.81,.692,.026);
  altarCourse(lapis,.826,.646,.016);
  altarCourse(brass,.847,.246,.046);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,along=(radius)=>[altar.x+Math.sin(a)*radius,altar.z+Math.cos(a)*radius];
    const [x,z]=along(.4),[u,v]=along(.513);
    box(brass,x,.839,z,.035,.009,i%2 ? .193:.35,0,0,a);
    box(brass,u,.4,v,.035,.31,.045,0,0,a);
    const [jx,jz]=along(.526);
    put(gem,i%2?brass:ember,jx,.4,jz,.064,.091,.047,0,0,a);
  }
  box(m.secret,261.96,1.92,247.5,.09,1.84,3.74);
  box(brass,261.904,1.92,247.5,.043,1.734,3.63);
  inscription(scene,'',3.55,1.65,261.87,1.92,247.5,-Math.PI/2,true);
  lamps.push({x:260.45,y:2.9,z:247.5,lum:7});
  // Recessed star vaults. The mosaic is flush with the floor, even after
  // collection. Overhead bands divide the wide rooms into three short bays.
  const stars=STARS.map(({x,y,z,color,room,sign})=>{
    const glass=new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.78,roughness:.32});
    const lamp={x,y:y+1.6,z,color,lum:9};lamps.push(lamp);
    const centre=z-sign*3.5;
    if(room==='ORANGE'){
      const mineral=new T.MeshStandardMaterial({color:0xec7524,emissive:0xff6a16,emissiveIntensity:.68});
      for(const side of [-1,1])for(let j=0;j<32;j++){
        const a=x+side*(3.3+j*.081),h=y+.26+.04*j+.14*Math.sin(j*.63);
        put(gem,j%3?mineral:glass,a,h,387.96,.052,.19,.094,-side*(.32+.86*rand()),0,0);
      }
    }
    for(const k of [-1,1]){
      for(const j of [-1,0,1]){
        box(jet,x+k*10,y+3.12,centre+j*6,.37,.18,5.99);
        box(brass,x+k*10,y+3.015,centre+j*6,.048,.04,6);
      }
      torch(x+k*5,y+1.46,z+sign*6.32,10);
      lamps.at(-1).z=z+sign*6;
      for(const dx of [3,6,9]){
        box(jet,x+k*dx,y+1.6,z+sign*6.401,.42,3.2,.18);
        box(brass,x+k*dx,y+2.83,z+sign*6.355,.55,.098,.27);
      }
      box(brass,x+k*2.9,y+.01,centre,.04,.015,19.6);
    }
    for(const [size,mat,h] of [[1.83,brass,.008],[1.75,lapis,.012],[1.4,brass,.016],[1.37,jet,.02]]){
      put(disc,mat,x,y+h,z,size,.009,size);
    }
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8;
      box(j%2?glass:brass,x+.73*Math.sin(a),y+.03,z+.73*Math.cos(a),.051,.01,j%2 ? .63:1.09,0,0,a);
      put(gem,glass,x+1.568*Math.sin(a),y+.017,z+1.568*Math.cos(a),.072,.027,.072);
    }
    const star=new T.Group();
    for(let i=0;i<4;i++){
      const ray=new T.Mesh(new T.OctahedronGeometry(.49),i%2?glass:lit);
      ray.rotation.z=i*Math.PI/4;ray.scale.set(.21,i%2 ? .62:1,.28);star.add(ray);
    }
    const orbit=new T.Mesh(new T.TorusGeometry(.57,.014,6,48),brass);
    star.add(orbit);scene.add(star);
    return (p,t,run)=>{
      const found=run?.stars?.includes(room);
      star.visible=!!run&&!found&&p.y<-2&&Math.hypot(p.x-x,p.z-z)<28;
      lamp.lum=star.visible?15:4;
      glass.emissiveIntensity=found ? .13:.78;
      if(!star.visible)return;
      star.position.set(x,y+1.26+.1*Math.sin(t*2.5),z);
      star.rotation.set(.09*Math.sin(t*.91),Math.atan2(p.x-x,p.z-z),.11*Math.sin(t*1.6));
      orbit.rotation.set(.21,t*1.34,0);
    };
  });
  for(const k of [-1,1]){
    torch(261.83,1.81,247.5+k*2.48,10);
    for(let x=232;x<=259;x+=6){
      box(m.secret,x,2.1,k>0?261.22:242.78,.63,4.2,.68);
      box(brass,x,3.65,k>0?261.22:242.78,.86,.24,.88);
      torch(x,2.21,k>0?260.78:243.22,17);
    }
  }
  // Wall-bound sconces at intervals, with lamp selection limited to the
  // player's nearest four. Keep optional dark routes legible by lantern.
  const spaced=[];
  for(const b of world.boxes){
    if(b.kind!=='F'||b.height<3||b.w<3||b.z>241&&b.z<265||b.level===0&&b.z>=150||b.level===1&&b.z<=104)continue;
    const x=b.x+b.w/2,z=b.z+b.d;
    if(!world.floorLayers[b.level].has(Math.floor(x)+','+z)||spaced.some(p=>Math.hypot(p.x-x,p.z-z)<19))continue;
    torch(x,b.y+1.95,z+.105,9);spaced.push({x,z});
  }
  // A stylized comet marks the hidden seal on the far eastern road.
  const comet=new T.Mesh(new T.TorusGeometry(.31,.024,7,28),brass);comet.position.set(226.977,1.54,247.5);
  comet.rotation.y=-Math.PI/2;scene.add(comet);
  const core=new T.Mesh(gem,lit);core.scale.setScalar(.069);comet.add(core);
  // Set dressing uses the exposed sides of the actual surface masonry.
  const grass=[0x4f783f,0x8eaa4a,0x55752c,0xb2ad4d,0x547b45];
  for(const b of world.boxes){
    if(b.floor||b.roof||b.kind!=='F'||b.y!==0||b.height<3||b.height>4)continue;
    box(m[b.material],b.x+b.w/2,b.height+.1,b.z+b.d/2,b.w+.13,.22,b.d+.13);
    for(const side of [1,-1])for(const vertical of [true,false]){
      const len=vertical?b.d:b.w;
      for(let i=0;i<len;i++){
        const x=b.x+(vertical?(side>0?b.w:0):i+.5),z=b.z+(vertical?i+.5:(side>0?b.d:0));
        const dx=vertical?side:0,dz=vertical?0:side;
        if(!world.floorCells.has(Math.floor(x+dx*.5)+','+Math.floor(z+dz*.5)))continue;
        for(let j=0;j<7;j++){
          const a=x+dx*(.06+rand()*.23)+dz*(rand()-.5),c=z+dz*(.06+rand()*.23)+dx*(rand()-.5),h=.1+rand()*.38;
          put(blade,leaf,a,h*.44,c,.044,h,.042,rand()-.5,rand()-.5,0,grass[Math.floor(rand()*5)]);
          if(rand()<.048)put(gem,leaf,a,h*.8,c,.044,.042,.039,0,0,0,rand()<.5?0xf1d66d:0xb1a2ef);
        }
        if(rand()<.09)trees.vine(x+dx*.08,z+dz*.08,Math.atan2(dx,dz),2+Math.floor(rand()*4));
      }
    }
  }
  for(let i=0;i<162;i++){
    const x=26+rand()*211,z=149+rand()*111;
    let clear=true;
    for(let a=-4;a<=4;a+=2)for(let b=-4;b<=4;b+=2)if(world.floorCells.has(Math.floor(x+a)+','+Math.floor(z+b)))clear=false;
    if(!clear)continue;
    if(Math.hypot(x-183,z-238.5)>7)trees.oakTree(x,z,4+rand()*6);
  }
  for(const {geo,mat,parts} of groups.values()){
    const mesh=new T.InstancedMesh(geo,mat,parts.length);
    parts.forEach(([transform,color],i)=>{mesh.setMatrixAt(i,transform);if(mat===leaf||mat===trees.leaves)mesh.setColorAt(i,color);});
    mesh.castShadow=mat!==lit&&mat!==ember;mesh.receiveShadow=true;mesh.computeBoundingSphere();scene.add(mesh);
  }
  for(const x of [151,164,176])lamps.push({x,y:-2.36,z:355.9,color:0x72c9ee,lum:8});
  const lights=Array.from({length:4},()=>{const light=new T.PointLight(0xffad54,0,12,1.65);scene.add(light);return light;});
  const pools=catacombs(scene,lights,texture);
  const specks=Float32Array.from({length:630},()=>rand()*28-14);
  const cloud=new T.BufferGeometry();cloud.setAttribute('position',new T.BufferAttribute(specks,3));
  const dust=new T.Points(cloud,new T.PointsMaterial({color:0xffda8c,transparent:true,opacity:.66,size:.028,depthWrite:false}));
  scene.add(dust);
  // Ember trails above nearby flames and a shower of gold at the pedestal.
  // These share one draw call and use the depth buffer to respect walls.
  const fire=new T.BufferGeometry(),embers=new T.BufferAttribute(new Float32Array(3*128),3);
  fire.setAttribute('position',embers);
  const sparks=new T.Points(fire,new T.PointsMaterial({
    color:0xffb84d,transparent:true,opacity:.88,size:.026,depthWrite:false,blending:T.AdditiveBlending,
  }));
  sparks.frustumCulled=false;scene.add(sparks);
  const halo=new T.Mesh(new T.CylinderGeometry(.93,.29,2.74,48,1,true),
    new T.MeshBasicMaterial({color:0xffce78,transparent:true,opacity:.062,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}));
  halo.position.set(171.5,2.74,196.5);scene.add(halo);
  return (p,t,game,ceremony,settings,homeLight)=>{
    trees.wind.value=settings.motion?t:0;
    welcome.update(p,t,homeLight,settings.motion);
    for(const update of stars)update(p,t,game.run);
    comet.visible=!game.gates['S-DOT'];
    halo.visible=game.won&&Math.hypot(p.x-altar.x,p.z-altar.z)<35;
    const {light=0,flare=0,lift=0}=ceremony??{};
    altar.lum=game.won?38-12*light+4*flare:23+15*homeLight*(1-T.MathUtils.smoothstep(p.z,197,211));
    halo.position.y=2.74+lift;
    halo.material.opacity=.062+.035*light+.065*flare;
    halo.scale.x=halo.scale.z=1+.15*light+.36*flare;
    let count=0;
    if(halo.visible){
      for(let i=0;i<80;i++){
        const progress=(i*.618+t*(.19+(i%5)*.027))%1;
        const angle=i*2.39996+t*.86,r=.19+.55*progress+.084*Math.cos(i*t*.038);
        embers.setXYZ(count++,171.5+Math.sin(angle)*r,1.29+progress*2.71,196.5+Math.cos(angle)*r);
      }
    }
    const sorted=lamps.filter(a=>a.lum>0&&Math.abs(a.y-p.y-2)<3.4);
    const dist=a=>Math.hypot(a.x-p.x,a.z-p.z);
    sorted.sort((a,b)=>dist(a)-dist(b));
    lights.forEach((l,i)=>{
      const a=sorted[i];l.intensity=0;if(!a||dist(a)>24)return;
      l.color.setHex(a.color??0xffad54);
      l.position.copy(a);l.intensity=a.lum*(1+Math.sin(t*9+i)*.046+Math.cos(t*14+i)*.03);
      if(a.torch)for(let j=0;j<9;j++){
        const h=(j*.619+t*(.86+j*.042)+a.z)%1,w=.052+h*.11;
        embers.setXYZ(count++,a.x+Math.cos(j*2.2+t*3.1)*w,a.y+h*.64,a.z-.27+w*Math.sin(j+t*2));
      }
    });
    pools(p,game.sim,settings);
    fire.setDrawRange(0,count);embers.needsUpdate=true;sparks.visible=count>0;
    dust.position.set(Math.round(p.x/16)*16+Math.cos(t*.12),p.y+Math.sin(t*.5),Math.round(p.z/16)*16);
  };
}
