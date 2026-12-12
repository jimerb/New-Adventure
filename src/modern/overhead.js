import {remaining} from './starlight.js';
import {CASTLES,floorOf} from './wayfinding.js';
export const MAP_VIEWS={
  local:{title:'Around me'},
  blue:{title:'Blue maze & Yellow castle',level:0,bounds:{x:25,z:138,w:244,d:130}},
  blueMaze:{title:'Blue maze · close up',level:0,bounds:{x:25,z:142,w:130,d:104}},
  south:{title:'Lower maze & rooms',level:1,combined:true,bounds:{x:136,z:254,w:149,d:143}},
  dark:{title:'Gold labyrinth',level:1,bounds:{x:180,z:257,w:70,d:128}},
  white:{title:'White castle',level:1,bounds:{x:78,z:254,w:112,d:96}},
  black:{title:'Black castle',level:0,bounds:{x:0,z:25,w:118,d:135}},
  crossing:{title:'Black castle · crossing',level:1,bounds:{x:5,z:32,w:110,d:110}},
  north:{title:'Northern region',level:0,bounds:{x:0,z:25,w:198,d:235}},
  surface:{title:'Whole surface',level:0,bounds:{x:0,z:25,w:269,d:240}},
  underground:{title:'All underground rooms',level:1,bounds:{x:10,z:37,w:279,d:360}},
};

// Always open on the player, with the same amount of floor visible on
// either side. A route overview instead fits the first and last bend too.
function frame(canvas,p,view,w,h){
  const route=canvas.fitRoute&&canvas.route;
  if(route){
    const xs=route.points.map(q=>q.x),zs=route.points.map(q=>q.z);
    const x=Math.min(...xs),z=Math.min(...zs),dx=Math.max(...xs)-x,dz=Math.max(...zs)-z;
    return {x:x+dx/2,z:z+dz/2,scale:Math.max(.5,Math.min((w-85)/Math.max(25,dx),(h-150)/Math.max(20,dz)))};
  }
  if(view==='local'){
    // Leave room to read the adjacent turns, even on ultrawide displays.
    const wide=p.z>=232&&p.z<=259;
    return {x:p.x,z:p.z,scale:Math.min(w/(wide?92:60),h/(wide?60:45))};
  }
  const b=MAP_VIEWS[view].bounds;
  return {x:b.x+b.w/2,z:b.z+b.d/2,scale:Math.max(.5,Math.min((w-42)/b.w,(h-92)/b.d))};
}

function bindCamera(canvas){
  canvas.zoomMap=(factor,x=0,z=0)=>{
    const cam=canvas.mapCamera,zoom=Math.max(.15,Math.min(12,cam.zoom*factor));
    // The place below the mouse stays there as the scale changes.
    const shift=(1-cam.zoom/zoom)/canvas.mapScale;
    cam.x+=x*shift;cam.z+=z*shift;
    cam.zoom=zoom;canvas.redrawMap();
  };
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    canvas.zoomMap(Math.exp(-e.deltaY*.002),e.offsetX-canvas.clientWidth/2,e.offsetY-canvas.clientHeight/2);
  },{passive:false});
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);canvas.mapDrag={x:e.clientX,y:e.clientY};
  });
  canvas.addEventListener('pointermove',e=>{
    if(!canvas.mapDrag||!e.isPrimary)return;
    canvas.mapCamera.x-=(e.clientX-canvas.mapDrag.x)/canvas.mapScale;
    canvas.mapCamera.z-=(e.clientY-canvas.mapDrag.y)/canvas.mapScale;
    canvas.mapDrag={x:e.clientX,y:e.clientY};canvas.redrawMap();
  });
  canvas.addEventListener('lostpointercapture',()=>{canvas.mapDrag=null;});
  canvas.addEventListener('dblclick',()=>{canvas.mapCamera={zoom:1,x:0,z:0};canvas.redrawMap();});
}

// Group adjacent cells of the same tint into runs once per walkable area.
// Do not decide reachability by room. A single room can have several sides.
const tints={yellow:'#ffdf93',white:'#e7e1f5',black:'#c5bce8',dark:'#efd89f',
  purple:'#d7b1f5',orange:'#f6bb84',blue:'#add6ed',green:'#96dcc1',bluePassage:'#98bfe8'};
const surfaces=new WeakMap();
function floorRuns(floors,walk){
  if(!walk)return floors.map(f=>({...f,tint:tints[f.group]??'#c2dfe2'}));
  if(surfaces.has(walk.reachable))return surfaces.get(walk.reachable);
  const spans=[];
  for(const f of floors)for(let z=f.z;z<f.z+f.d;z++){
    let last;
    for(let x=f.x;x<f.x+f.w;x++){
      const key=walk.graph.key(f.level,x,z);
      if(!walk.graph.nodes.has(key)){last=null;continue;}
      const tint=walk.reachable.has(key)?tints[f.group]??'#c2dfe2':'#495964';
      if(last?.tint===tint)last.w++;
      else{last={level:f.level,x,z,w:1,d:1,tint};spans.push(last);}
    }
  }
  surfaces.set(walk.reachable,spans);
  return spans;
}

const names={BG:'Black Castle',YG:'Yellow Castle',WG:'White Castle',MAG:'Blue room',
  PURPLE:'Purple room',ORANGE:'Orange room',GREEN:'Green passage',EAST:'Blue passage',SEC:'Gallery'};
const markerLetters={'yellow-key':'Y','white-key':'W','black-key':'B',magnet:'M',ladder:'L',sword:'S',chalice:'C'};

export function drawOverhead(canvas,geometry,sim,view='local') {
  if(canvas.mapView!==view){
    canvas.mapView=view;canvas.mapCamera={zoom:1,x:0,z:0};canvas.mapDrag=null;
  }
  if(!canvas.zoomMap)bindCamera(canvas);
  canvas.redrawMap=()=>drawOverhead(canvas,geometry,sim,view);
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const ratio=Math.min(2,window.devicePixelRatio||1);
  if(canvas.width!==Math.round(w*ratio))canvas.width=Math.round(w*ratio);
  if(canvas.height!==Math.round(h*ratio))canvas.height=Math.round(h*ratio);
  const ctx=canvas.getContext('2d');
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.fillStyle='#101c22';ctx.fillRect(0,0,w,h);
  const player=sim.position,level=floorOf(player),cam=canvas.mapCamera,base=frame(canvas,player,view,w,h);
  const scale=canvas.mapScale=base.scale*cam.zoom;
  const X=x=>w/2+(x-base.x-cam.x)*scale,Z=z=>h/2+(z-base.z-cam.z)*scale;
  const px=X(player.x),pz=Z(player.z),route=canvas.route;
  const selected=MAP_VIEWS[view],local=view==='local',outside=view==='blue'||view==='blueMaze';
  const crossing=level===1&&player.z<200;
  const sealed=sim.game.run&&!sim.game.gates['S-DOT']&&geometry.boxes.find(b=>b.id==='S-DOT');
  // The south stair joins two non-overlapping floor plans. Black Castle's
  // underpass, on the other hand, must be isolated from the rooms above.
  function visible(x,z,l){
    if(sealed&&!l&&x>=sealed.x&&z>=240)return false;
    if(local){
      if(crossing&&!canvas.fitRoute)return l===1&&z<200;
      return !l||z>=250;
    }
    if(selected.combined)return l===1&&(x>=183||z>=326);
    if(outside&&z<MAP_VIEWS.blue.bounds.z)return false;
    return selected.level===l;
  }
  const inMap=p=>p&&visible(p.x,p.z,floorOf(p));
  const tunnel=p=>floorOf(p)===1&&p.z<200;
  const fullRoute=local&&canvas.fitRoute;
  const onScreen=(x,z,margin=0)=>x>=-margin&&x<=w+margin&&z>=-margin&&z<=h+margin;
  const rect=(r,color)=>{
    const x=Math.round(X(r.x)),z=Math.round(Z(r.z));
    const right=Math.round(X(r.x+r.w)),bottom=Math.round(Z(r.z+r.d));
    if(right<=0||bottom<=0||x>w||z>h)return;
    ctx.fillStyle=color;ctx.fillRect(x,z,Math.max(1,right-x),Math.max(1,bottom-z));
  };
  const circle=(x,z,r,fill,stroke,line=1.4)=>{
    ctx.beginPath();ctx.arc(x,z,r,0,Math.PI*2);
    if(fill){ctx.fillStyle=fill;ctx.fill();}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke();}
  };
  const text=(label,x,z,size=13,color='#f6f0da')=>{
    ctx.font='600 '+size+'px Segoe UI, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.strokeStyle='#0d1c25';ctx.lineJoin='round';ctx.lineWidth=3.5;
    ctx.strokeText(label,x,z);ctx.fillStyle=color;ctx.fillText(label,x,z);
  };

  // A faint survey grid sits behind masonry. Adjacent walked cells use
  // identical rounded edges, so zooming never draws false hairline paths.
  const grid=Math.max(22,scale*(scale>=11?5:scale>=4?10:40));
  ctx.fillStyle='#203039';
  for(let x=X(0)%grid;x<w;x+=grid)for(let z=Z(0)%grid;z<h;z+=grid)ctx.fillRect(x,z,2,2);
  const specials=[];
  for(const b of geometry.boxes){
    if(b.floor||b.roof||b.stair||b.dynamic&&sim.game.gates[b.id])continue;
    if(!visible(b.x,b.z,b.level)&&!(b===sealed&&visible(b.x-1,b.z,b.level)))continue;
    if(b.kind==='L'||b.kind==='H'||b.dynamic)specials.push(b);
    rect(b,b.material==='dark'?'#443a29':b.material==='blue'?'#203548':'#26353e');
  }
  for(const r of floorRuns(geometry.floors,canvas.walk))if(visible(r.x,r.z,r.level))rect(r,r.tint);
  for(const b of specials){
    const x=X(b.x),z=Z(b.z),bw=b.w*scale,bh=b.d*scale;
    if(!onScreen(x+bw/2,z+bh/2,Math.max(bw,bh)))continue;
    ctx.save();
    rect(b,b.dynamic?'#fd706a':b.kind==='H'?'#e5b897':'#ffc567');
    ctx.beginPath();ctx.rect(x,z,bw,bh);ctx.strokeStyle='#251d1a';ctx.lineWidth=1.5;ctx.stroke();ctx.clip();
    if(b.kind==='L'){
      ctx.strokeStyle='#995119';ctx.lineWidth=2.5;ctx.beginPath();
      for(let t=0;t<=bw+bh;t+=7){ctx.moveTo(x+t,z);ctx.lineTo(x+t-bh,z+bh);}
      ctx.stroke();
    }
    ctx.restore();
    if(b.kind==='H'&&scale>=6)text('↟',x+bw/2,z+bh/2,15);
    if(b.dynamic&&scale>=4){
      const a=x+bw/2,c=z+bh/2;
      circle(a,c,9,'#fd706a','#291821');
      ctx.strokeStyle='#321d23';ctx.lineWidth=1.7;ctx.beginPath();ctx.arc(a,c-1,3,Math.PI,0);ctx.stroke();
      ctx.fillStyle='#321d23';ctx.fillRect(a-4,c-1,8,5);
    }
  }
  for(const st of geometry.stairs){
    if(!inMap(st.upperEntry)&&!inMap(st.lowerEntry))continue;
    const x=X(st.x),z=Z(Math.min(st.start,st.end)),depth=Math.abs(st.end-st.start)*scale;
    if(!onScreen(x,z+depth/2,depth))continue;
    const width=Math.max(6,st.width_m*scale);
    ctx.fillStyle='#115856';ctx.fillRect(x-width/2,z,width,depth);
    ctx.fillStyle='#60e7ce';
    for(let a=0;a<depth;a+=Math.max(4,scale*.42))ctx.fillRect(x-width/2,z+a,width,Math.max(2,scale*.18));
    if(scale>=2.6){
      const direction=route?.stairs[st.id]??(canvas.walk?.stair===st?'Stairs':(selected.level??level)?'Up':'Down');
      const side=x+width/2+90>w?-1:1;
      text(direction+' · '+st.id,x+side*(width/2+44),z+depth/2,12,'#a3fff0');
    }
  }

  // Keep names on the room edge and away from the heading arrow.
  const labels=[],routePixels=route?.points.map(q=>[X(q.x),Z(q.z)])??[];
  function label(name,x,z,size=13,color){
    if(!onScreen(x,z))return;
    const half=size*.3*name.length+4;
    if(z<12||z>h-12)return;
    for(const a of [x,x-half-15,x+half+15]){
      if(a<half||a>w-half||z<65&&a+half>w-280||z>h-48&&(a-half<134||a+half>w-235))continue;
      if(Math.abs(a-px)<half+22&&Math.abs(z-pz)<32)continue;
      if(labels.some(l=>Math.abs(l.x-a)<half+l.half&&Math.abs(l.z-z)<size+6))continue;
      if(routePixels.some(([rx,rz])=>Math.abs(rx-a)<half+6&&Math.abs(rz-z)<14))continue;
      labels.push({x:a,z,half});text(name,a,z,size,color);return true;
    }
  }
  const namedGates=new Set();
  for(const r of geometry.rooms){
    if(!visible(r.x,r.y,r.level)||view==='black'&&r.group==='blue'||sealed&&r.id==='SEC')continue;
    if(outside&&r.group==='black'&&r.id!=='BG')continue;
    const gate=/^(WG|BG|YG)$/.test(r.id),full=names[r.id];
    if(!gate&&scale<1.95||!full&&local&&scale<3)continue;
    const name=full??(local&&scale>=8?r.title:r.id);
    const y=gate?Z(r.y+r.h*.4):full?Z(r.y+r.h*.22):Z(r.y)+(scale>7?10:-6);
    const placed=label(name,X(r.x+r.w/2),y,gate?15:scale>=6?13:11,gate?'#ffe1a0':'#ecf5f7');
    if(gate&&placed)namedGates.add(name);
  }
  if(!route&&(selected.combined||view==='dark')){
    for(const id of ['D0A','D09']){
      const r=geometry.rooms.find(r=>r.id===id);
      for(const [n,dz] of [4,12,20].entries())for(const side of ['W','E']){
        const letter=(id==='D0A'?(side==='W'?'ABC':'DEF'):(side==='W'?'DEF':'ABC'))[n];
        label(letter,X(side==='W'?r.x-1:r.x+r.w+1),Z(r.y+dz),11,'#fff2c8');
      }
    }
  }
  for(const point of canvas.breadcrumbPoints??[])if(inMap(point)){
    const x=X(point.x),z=Z(point.z);
    if(onScreen(x,z))circle(x,z,Math.max(1.4,Math.min(scale*.16,4)),point.y>1?'#efad65':'#fff6a7','#795922',1);
  }
  const target=canvas.breadcrumbPoints?.at(-1);
  if(inMap(target))circle(X(target.x),Z(target.z),11,null,'#b88b27',2);

  if(route){
    const line=new Path2D(),underpass=new Path2D(),width=Math.min(8,Math.max(3,scale*.46));
    const arrows=[];
    let connected=false,previous,distance=0;
    for(const q of route.points){
      const x=X(q.x),z=Z(q.z);
      if(!inMap(q)&&!(fullRoute&&tunnel(q))){connected=false;continue;}
      if(!connected){line.moveTo(x,z);connected=true;}
      else if(fullRoute&&(tunnel(q)||previous.tunnel)){
        underpass.moveTo(previous.x,previous.z);underpass.lineTo(x,z);
        line.moveTo(x,z);
      }
      else{
        line.lineTo(x,z);
        distance+=Math.hypot(x-previous.x,z-previous.z);
        if(distance>70&&width>=5){
          arrows.push([x,z,Math.atan2(z-previous.z,x-previous.x)]);distance=0;
        }
      }
      previous={x,z,tunnel:tunnel(q)};
    }
    ctx.lineJoin=ctx.lineCap='round';
    ctx.strokeStyle='#102e56';ctx.lineWidth=width+3;ctx.stroke(line);
    ctx.strokeStyle='#0784e9';ctx.lineWidth=width;ctx.stroke(line);
    // Keep the tunnel distinguishable where it passes beneath other halls.
    if(fullRoute){
      ctx.strokeStyle='#092439';ctx.lineWidth=width+3;ctx.stroke(underpass);
      ctx.strokeStyle='#56e6e3';ctx.lineWidth=width;ctx.stroke(underpass);
    }
    ctx.strokeStyle='#ecffff';ctx.lineWidth=2;
    for(const [x,z,angle] of arrows){
      ctx.save();ctx.translate(x,z);ctx.rotate(angle);ctx.beginPath();
      ctx.moveTo(-3,-3);ctx.lineTo(1,0);ctx.lineTo(-3,3);ctx.stroke();ctx.restore();
    }
    if(inMap(route.goal)){
      const x=X(route.goal.x),z=Z(route.goal.z);
      circle(x,z,9,'#0077cf','#122c46',2);circle(x,z,4,'white');
      const name=CASTLES[route.id].name;
      if(!namedGates.has(name))label(name,x,z-24,14,'#beeaff');
    }
  }
  const marker=(p,color,r,icon)=>{
    if(!inMap(p))return;
    const x=X(p.x),z=Z(p.z);
    if(!onScreen(x,z,12))return;
    circle(x,z,r,color,'#101c22');
    if(icon){
      ctx.fillStyle='#101c22';ctx.font='bold 11px Segoe UI,sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(icon,x,z);
    }
  };
  const run=sim.game.run;
  if(run&&!sim.game.won)for(const d of run.dragons)if(d.state!=='slain')marker(d,'#ff8f6f',7.5,'!');
  if(run)for(const star of remaining(run))marker(star,'#cfefff',8,'✦');
  for(const item of Object.values(sim.game.items)){
    if(item.state==='deployed'){
      marker(sim.game.ladderPath(item.wallId)[0],'#97f0cd',7.5,'L');continue;
    }
    if(item.state!=='loose'&&item.state!=='bat')continue;
    if(run&&item.id==='magic-dot'&&player.x>23)continue;
    const violet=item.state==='bat'||run?.lastDrop===item.id;
    const icon=scale>=1.7?markerLetters[item.id]:null;
    marker(sim.game.itemPosition(item.id),violet?'#e0b0ff':item.id==='ladder'?'#97f0cd':'#ffd985',icon?8:3.5,icon);
  }
  if((inMap(player)||fullRoute)&&onScreen(px,pz)){
    ctx.save();ctx.translate(px,pz);ctx.rotate(-sim.yaw);
    circle(0,0,24,'#0186ff34','#0c74b989',1.5);
    circle(0,0,18,'#072238df','#ecfcff',2);
    ctx.fillStyle='#43bdff';ctx.strokeStyle='#ffffff';ctx.lineWidth=1.6;
    ctx.beginPath();ctx.moveTo(0,-13);ctx.lineTo(-9,10);ctx.lineTo(0,6);ctx.lineTo(9,10);
    ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
  }else text('Off map · Recenter',w/2,h-52,14,'#a7e2ff');

  // Map furniture is in screen pixels so it stays readable at any zoom.
  if(w>345){
    circle(33,38,22,'#0b1b25e8','#58717b');
    text('N',33,30,12);
    ctx.fillStyle='#ed886e';ctx.beginPath();ctx.moveTo(33,37);ctx.lineTo(27,51);
    ctx.lineTo(33,48);ctx.lineTo(39,51);ctx.fill();
  }
  const span=[100,50,20,10,5,2,1,.5,.2,.1].find(v=>v*scale<Math.min(w*.29,112))??.1;
  const len=span*scale;
  ctx.fillStyle='#0c1c26ea';ctx.fillRect(12,h-48,Math.max(64,len+20),37);
  ctx.fillStyle='#c4dde5';ctx.fillRect(22,h-21,len,2);
  for(const x of [22,21+len])ctx.fillRect(x,h-25,1.5,6);
  text(span+' m',22+Math.max(22,len/2),h-34,11);
  if(w>500){
    const pad=canvas.usingPad;
    text(pad?'RS Pan   ·   LB / RB Zoom   ·   Y Recenter   ·   B Back':'Drag to pan   ·   Scroll to zoom',w-(pad?174:120),h-25,13,'#bbd3db');
  }
}
