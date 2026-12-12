export const MAP_VIEWS={blue:{title:'Above ground · blue maze and yellow castle',level:0,bounds:{x:25,z:138,w:325,d:130}},surface:{title:'Whole kingdom · surface',level:0,bounds:{x:0,z:25,w:350,d:240}},north:{title:'North · black, blue and yellow',level:0,bounds:{x:0,z:25,w:240,d:235}},south:{title:'Lower region · maze, castle and adjoining rooms',level:1,combined:true,bounds:{x:198,z:254,w:149,d:143}},white:{title:'White castle · close up',level:1,bounds:{x:140,z:254,w:112,d:96}},black:{title:'Black castle · close up',level:0,bounds:{x:0,z:25,w:118,d:135}},underground:{title:'Underground · both regions',level:1},dark:{title:'Dark labyrinth · white castle route',level:1,bounds:{x:242,z:257,w:70,d:128}},crossing:{title:'Black castle · lower crossing',level:1,bounds:{x:5,z:32,w:110,d:110}}};
MAP_VIEWS.blueMaze={title:'Blue maze · close up',level:0,bounds:{x:25,z:156,w:130,d:84}};
export function drawOverhead(canvas,geometry,sim,view='surface') {
  if(canvas.mapView!==view){canvas.mapView=view;canvas.mapCamera={zoom:1,x:0,z:0};}
  const camera=canvas.mapCamera;
  if(!canvas.mapEvents){
    canvas.mapEvents=true;
    canvas.addEventListener('wheel',e=>{e.preventDefault();canvas.mapCamera.zoom=Math.max(1,Math.min(6,canvas.mapCamera.zoom*Math.exp(-e.deltaY*.002)));canvas.redrawMap();},{passive:false});
    canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);canvas.mapDrag={x:e.clientX,y:e.clientY};});
    canvas.addEventListener('pointermove',e=>{if(!canvas.mapDrag)return;canvas.mapCamera.x-=(e.clientX-canvas.mapDrag.x)/canvas.mapScale;canvas.mapCamera.z-=(e.clientY-canvas.mapDrag.y)/canvas.mapScale;canvas.mapDrag={x:e.clientX,y:e.clientY};canvas.redrawMap();});
    canvas.addEventListener('pointerup',()=>{canvas.mapDrag=null;});
    canvas.addEventListener('pointercancel',()=>{canvas.mapDrag=null;});
    canvas.addEventListener('dblclick',()=>{canvas.mapCamera={zoom:1,x:0,z:0};canvas.redrawMap();});
  }
  canvas.redrawMap=()=>drawOverhead(canvas,geometry,sim,view);
  const selected=MAP_VIEWS[view],level=selected.level,ctx=canvas.getContext('2d'), base=selected.bounds??geometry.bounds;
  const b={x:base.x+base.w*(1-1/camera.zoom)/2+camera.x,z:base.z+base.d*(1-1/camera.zoom)/2+camera.z,w:base.w/camera.zoom,d:base.d/camera.zoom};
  const w=canvas.width=Math.max(320,canvas.clientWidth),h=canvas.height=Math.max(260,innerHeight-210);
  canvas.style.height=`${h}px`;
  const scale=Math.min((w-50)/b.w,(h-75)/b.d), ox=(w-b.w*scale)/2-b.x*scale,oz=45-b.z*scale;
  canvas.mapScale=scale;
  ctx.fillStyle='#101c22';ctx.fillRect(0,0,w,h);
  const rect=(r,color)=>{ctx.fillStyle=color;ctx.fillRect(ox+r.x*scale,oz+r.z*scale,Math.max(1,r.w*scale),Math.max(1,r.d*scale));};
  ctx.save();ctx.beginPath();ctx.rect(25,40,w-50,h-65);ctx.clip();
  const colors={yellow:'#756849',white:'#aaa5aa',black:'#554b68',dark:'#76613a',purple:'#76518c',orange:'#a76f45',blue:'#5488a9',green:'#437b66',bluePassage:'#456e94'};
  const visible=(r,l=r.level,z=r.z)=>selected.combined?(l===1&&(r.x>=245||z>=326)):l===level;
  for(const f of geometry.floors)if(visible(f))rect(f,selected.combined&&f.group==='surface'&&f.z>=430?'#5488a9':colors[f.group]??'#52656b');
  for(const box of geometry.boxes)if(!box.floor&&!box.roof&&visible(box)&&!(box.dynamic&&sim.game?.gates[box.id])) {
    rect(box,box.kind==='L'?'#d2945c':selected.combined&&box.material==='dark'?'#c5a04c':box.kind==='H'?'#d5b35f':box.reviewOnly?'#82918a':selected.combined&&colors[box.material]?colors[box.material]:box.material==='yellow'?'#b49b66':'#90a7b2');
    ctx.strokeStyle='#0d1418';ctx.lineWidth=0.65;ctx.strokeRect(ox+box.x*scale,oz+box.z*scale,box.w*scale,box.d*scale);
  }
  for(const p of canvas.breadcrumbPoints??[])if(visible({x:p.x,z:p.z,level:p.y<-2?1:0})){
    ctx.fillStyle=p.y>1?'#efad65':'#f9e7a9';ctx.beginPath();ctx.arc(ox+p.x*scale,oz+p.z*scale,Math.max(1,scale*.13),0,Math.PI*2);ctx.fill();
  }
  ctx.font=`bold ${Math.max(9,Math.min(15,scale*5))}px monospace`;ctx.textAlign='center';
  for(const r of geometry.rooms)if(visible(r,r.level,r.y)){ctx.fillStyle='#f3ead7';ctx.fillText(selected.combined?({WG:'White castle',MAG:'Blue room',PURPLE:'Purple room',ORANGE:'Orange room',GREEN:'Green passage',EAST:'Blue passage'}[r.id]??r.id):r.id,ox+(r.x+r.w/2)*scale,oz+(r.y-1)*scale);}
  if(selected.combined||view==='dark'){
    ctx.font='bold 11px monospace';ctx.fillStyle='#fff2c8';
    for(const id of ['D0A','D09']){
      const r=geometry.rooms.find(r=>r.id===id);
      for(const [n,dz] of [4,12,20].entries())for(const side of ['W','E']){
        const label=(id==='D0A'?(side==='W'?'ABC':'DEF'):(side==='W'?'DEF':'ABC'))[n];
        ctx.fillText(label,ox+(side==='W'?r.x-1:r.x+r.w+1)*scale,oz+(r.y+dz)*scale+4);
      }
    }
  }
  for(const s of geometry.stairs){if(selected.combined&&!s.id.startsWith('ST-D'))continue;const p=level?s.lowerEntry:s.upperEntry;
    if(selected.combined){ctx.strokeStyle='#78d5c9';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(ox+s.upperEntry.x*scale,oz+s.upperEntry.z*scale);ctx.lineTo(ox+s.lowerEntry.x*scale,oz+s.lowerEntry.z*scale);ctx.stroke();}ctx.fillStyle='#78d5c9';ctx.fillRect(ox+p.x*scale-3,oz+p.z*scale-3,6,6);ctx.font='10px monospace';ctx.fillText(s.id,ox+p.x*scale+17,oz+p.z*scale-5);}
  for(const item of Object.values(sim.game?.items??{}))if(item.state==='loose'&&visible({x:item.position.x,z:item.position.z,level:item.position.y<-2?1:0})){
    ctx.fillStyle=item.id==='ladder'?'#8fefb0':'#ffd985';ctx.beginPath();ctx.arc(ox+item.position.x*scale,oz+item.position.z*scale,3,0,Math.PI*2);ctx.fill();
  }
  const p=sim.position,x=ox+p.x*scale,z=oz+p.z*scale;
  ctx.globalAlpha=selected.combined||(p.y<-2?1:0)===level?1:.25;
  ctx.save();ctx.translate(x,z);ctx.rotate(-sim.yaw);ctx.fillStyle='#ffdc87';ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(-6,7);ctx.lineTo(6,7);ctx.closePath();ctx.fill();ctx.restore();
  ctx.beginPath();ctx.arc(x,z,0.3*scale,0,Math.PI*2);ctx.strokeStyle='#fff';ctx.stroke();
  ctx.restore();
  ctx.textAlign='left';ctx.font='14px monospace';ctx.fillStyle='#aebec2';ctx.fillText('N ↑ · Wheel: zoom · Drag: pan · Double-click: fit',25,24);
  ctx.fillText(selected.combined?'Entire lower region: −5.2 m · Teal: surface stairway':`${level?'Lower floor −5.2 m':'Surface 0 m'} · roofs hidden · teal squares: stairs · orange: ladder walls`,25,h-20);
}
