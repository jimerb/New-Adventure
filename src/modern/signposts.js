import * as T from 'three';
import {CASTLES,signTurns} from './wayfinding.js';

// If a decision faces solid masonry, pin the sign to it. At an open
// junction hang it above the approach, clear of both the eye and the head.
// Each exception is a distance back from the marked turn, then a distance
// across to either support. Underground the ceiling carries the two chains.
const suspended={
  'black1-': [9,3.5,3.5], 'white1-':[3,3.5,0],
  'black2+':[4,3.5,3.5], 'white6+':[4,3.5,3.5],
  'black3-':[2.5,2,0], 'black5-':[1.6,2,0],
  'black8-':[2.5,1,1], 'black9+':[2.5,1,1],
  'black9-':[2,2,0], 'black10+':[3,0,2], 'black10-':[3,3.5,4.5],
  'white9-':[2.4], 'white12-':[2.4], 'white15+':[2.25],
  'white18+':[1], 'white18-':[1]
};
export function mountSigns(sim){
  const boards=signTurns().map(turn=>{
    const {x,z,dx,dz,walk,index,level,step}=turn;
    const mounting=suspended[walk+index+(step>0?'+':'-')];
    const floor=sim.geometry.levels[level],y=floor+(mounting?2.66:2.08);
    const offset=index===1&&step===1?turn.turn*1.35:0;
    const centre={x:x-dz*offset,y,z:z+dx*offset};
    const distance=mounting?-mounting[0]:sim.aim(centre,{x:dx,y:0,z:dz},4)?.distance;
    if(distance==null)throw Error('Missing sign wall at '+x+', '+z);
    const at={x:centre.x+dx*(distance-.054),y,z:centre.z+dz*(distance-.054)};
    return {...turn,at,mounting,width:turn.approach<6||distance<=1.1&&distance>0?1.5:1.84};
  });
  // Continue straight beyond the tempting side exits and the ladder.
  // The two faces share a beam. Only the approaching side is rendered.
  for(const [walk,x,z] of [['black',90,201.5],['black',90,177],['white',185,305],['white',185.5,337]]){
    const level=walk==='white'?1:0;
    for(const step of [1,-1]){
      boards.push({walk,id:step>0?walk:'yellow',level,step,dx:0,dz:level?step:-step,turn:0,
        at:{x,y:sim.geometry.levels[level]+2.66,z},mounting:level?[]:[0,2,2],width:1.65});
    }
  }
  return boards;
}

function enamel(id,turn){
  const canvas=document.createElement('canvas');
  canvas.width=640;canvas.height=154;
  const c=canvas.getContext('2d'),left=turn<0;
  const [base,ink]=({black:['#231929','#ffe1b1'],white:['#e8efec','#132d43'],yellow:['#ffcf65','#382414']})[id];
  c.fillStyle=base;c.fillRect(0,0,640,154);
  c.strokeStyle=ink;c.lineWidth=3;
  c.strokeRect(7,7,626,140);
  c.fillStyle=ink;
  for(const x of [21,619])for(const y of [21,133]){c.beginPath();c.arc(x,y,4,0,7);c.fill();}
  c.textAlign='center';c.textBaseline='middle';c.font='bold 69px Georgia,serif';
  c.fillText(CASTLES[id].name,left?388:252,80,424);
  c.translate(left?93:547,77);c.rotate(turn===0?-Math.PI/2:left?Math.PI:0);
  c.beginPath();c.moveTo(-48,-10);c.lineTo(5,-10);c.lineTo(5,-36);c.lineTo(49,0);
  c.lineTo(5,36);c.lineTo(5,10);c.lineTo(-48,10);c.closePath();c.fill();
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  return new T.MeshBasicMaterial({map:texture,toneMapped:false});
}

export function makeSigns(sim){
  const group=new T.Group(),boards=[],materials=new Map();
  const oak=new T.MeshStandardMaterial({color:0x492d21,roughness:.85});
  const gold=new T.MeshStandardMaterial({color:0xc19950,metalness:.36});
  const cube=new T.BoxGeometry(),face=new T.PlaneGeometry();
  for(const sign of mountSigns(sim)){
    const {at,dx,dz,width:w,mounting,level,turn,id}=sign;
    const board=new T.Group();board.position.copy(at);board.rotation.y=Math.atan2(-dx,-dz);
    const h=w*154/640,key=id+turn;
    if(!materials.has(key))materials.set(key,enamel(id,turn));
    const plate=new T.Mesh(face,materials.get(key));plate.scale.set(w,h,1);plate.position.z=.037;board.add(plate);
    function bar(mat,x,y,z,width,height,depth){
      const o=new T.Mesh(cube,mat);o.position.set(x,y,z);o.scale.set(width,height,depth);board.add(o);
    }
    bar(oak,0,0,-.018,w+.074,h+.075,.103);
    for(const side of [-1,1])bar(gold,0,side*(h/2+.01),.012,w+.066,.022,.052);
    if(mounting){
      const [,left,right]=mounting;
      const roof=level&&sim.geometry.boxes.find(b=>b.roof&&at.x>=b.x&&at.x<=b.x+b.w&&at.z>=b.z&&at.z<=b.z+b.d);
      const top=roof?roof.y-at.y:.63;
      if(!level){
        const a=left||1,b=right||1;
        bar(oak,(b-a)/2,top,0,a+b,.096,.098);
      }
      for(const side of [-1,1])bar(gold,side*w*.34,top/2,0,.025,top,.025);
    }
    boards.push({board,sign});group.add(board);
  }
  function update(p){
    for(const {board,sign:{at,dx,dz,level}} of boards){
      const x=at.x-p.x,z=at.z-p.z;
      board.visible=x*dx+z*dz>0&&x*x+z*z<24*24&&Math.abs(p.y-sim.geometry.levels[level])<3;
    }
  }
  return {group,update};
}
