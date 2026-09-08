export function drawOverhead(canvas,geometry,sim) {
  const ctx=canvas.getContext('2d'), b=geometry.bounds;
  const w=canvas.width=Math.max(600,canvas.clientWidth),h=canvas.height=Math.min(650,innerHeight*0.48);
  const scale=Math.min((w-50)/b.w,(h-75)/b.d), ox=25-b.x*scale,oz=45-b.z*scale;
  ctx.fillStyle='#101c22';ctx.fillRect(0,0,w,h);
  const rect=(r,color)=>{ctx.fillStyle=color;ctx.fillRect(ox+r.x*scale,oz+r.z*scale,Math.max(1,r.w*scale),Math.max(1,r.d*scale));};
  for(const f of geometry.floors)rect(f,f.group==='yellow'?'#756849':'#52656b');
  for(const box of geometry.boxes)if(!box.floor&&!box.roof&&box.y<4) {
    rect(box,box.kind==='H'?'#d5b35f':box.kind==='L'?'#d2945c':box.reviewOnly?'#82918a':box.material==='yellow'?'#b49b66':'#90a7b2');
    ctx.strokeStyle='#0d1418';ctx.lineWidth=0.65;ctx.strokeRect(ox+box.x*scale,oz+box.z*scale,box.w*scale,box.d*scale);
  }
  ctx.font='bold 14px monospace';ctx.textAlign='center';
  for(const r of geometry.rooms){ctx.fillStyle='#f3ead7';ctx.fillText(r.id,ox+(r.x+r.w/2)*scale,oz+(r.y-1)*scale);}
  const p=sim.position,x=ox+p.x*scale,z=oz+p.z*scale;
  ctx.save();ctx.translate(x,z);ctx.rotate(-sim.yaw);ctx.fillStyle='#ffdc87';ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(-6,7);ctx.lineTo(6,7);ctx.closePath();ctx.fill();ctx.restore();
  ctx.beginPath();ctx.arc(x,z,0.3*scale,0,Math.PI*2);ctx.strokeStyle='#fff';ctx.stroke();
  ctx.textAlign='left';ctx.font='14px monospace';ctx.fillStyle='#aebec2';ctx.fillText('N ↑   map x → X / map y → Z   ·   metres',25,24);
  ctx.fillText('Collision outlines · roofs hidden in this view · pale gray = review fixtures / capped exits',25,h-20);
}
