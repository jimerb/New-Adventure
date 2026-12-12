const radians=Math.PI/180;
export function rotateView(sim,x,y,invert=false){
  sim.yaw+=x;
  sim.pitch=Math.max(-1.45,Math.min(1.45,sim.pitch+y*(invert?-1:1)));
}

export function stickLook(sim,pad,settings,seconds){
  const amount=settings.stickSpeed*radians*seconds;
  rotateView(sim,(pad.yaw||0)*amount,(pad.pitch||0)*amount*.65,settings.invert);
}

export function mouseLook(sim,dx,dy,settings){
  // Reject broken deltas and limit abrupt jumps on pointer lock / screen changes.
  if(!Number.isFinite(dx)||!Number.isFinite(dy))return;
  const scale=Math.min(settings.sensitivity*.0016,.32/Math.max(1,Math.hypot(dx,dy)));
  rotateView(sim,-dx*scale,-dy*scale*.85,settings.invert);
}

// Some webviews expose requestPointerLock but decline it, return void or
// never resolve. Play immediately and use the actual lock state on each event.
export function mouseControls(canvas,{playing,look,press,pause}){
  const document=canvas.ownerDocument;
  let captured=false,free=false,previous=null;
  const horizontal={side:0,since:0},vertical={side:0,since:0};
  const locked=()=>document.pointerLockElement===canvas;
  function reset(){
    horizontal.side=vertical.side=0;
    previous=null;
  }
  function updateEdge(edge,position,limit,delta){
    const side=position<12?-1:position>=limit-12?1:0;
    const next=side&&(side*delta>0||side===edge.side&&!delta)?side:0;
    if(next!==edge.side){edge.since=performance.now();edge.side=next;}
  }
  function edgeSpeed(edge,now){
    return edge.side*Math.min(1,Math.max(0,(now-edge.since-150)/300));
  }
  function capture(){
    if(free||locked())return;
    try{canvas.requestPointerLock?.()?.catch(()=>{});}catch{}
  }
  document.addEventListener('pointerlockchange',()=>{
    reset();
    const released=captured&&!locked();
    captured=locked();
    if(captured&&(!playing()||free)){
      captured=false;document.exitPointerLock();
    }
    else if(released&&playing())pause('Mouse released. Resume when you’re ready.');
  });
  canvas.addEventListener('mouseleave',reset);
  document.defaultView.addEventListener('resize',reset);
  document.addEventListener('keydown',event=>{
    if(event.key==='Alt'||event.key==='Tab')reset();
  });
  document.addEventListener('mousemove',e=>{
    if(!playing())return;
    if(locked()){
      if(e.movementX||e.movementY)look(e.movementX,e.movementY);
      return;
    }
    if(e.target!==canvas||e.altKey){reset();return;}
    const dx=previous?e.clientX-previous.x:e.movementX;
    const dy=previous?e.clientY-previous.y:e.movementY;
    previous={x:e.clientX,y:e.clientY};
    if(!dx&&!dy)return;
    look(dx,dy);
    // Only moving deliberately into an edge starts a gentle turn.
    // Vertical edges matter too when aiming down at a nearby pickup.
    // The first movement away or leaving the game stops it immediately.
    updateEdge(horizontal,e.clientX,canvas.clientWidth,dx);
    updateEdge(vertical,e.clientY,canvas.clientHeight,dy);
  });
  const mouseActions=['KeyF','KeyQ','KeyE'];
  canvas.addEventListener('mousedown',e=>{
    if(!playing()||!mouseActions[e.button])return;
    e.preventDefault();
    capture();
    press(mouseActions[e.button]);
  });
  for(const name of ['contextmenu','auxclick'])canvas.addEventListener(name,e=>e.preventDefault());
  return {
    start(noCapture,usingPad){
      free=noCapture;reset();
      if(!usingPad)capture();
    },
    stop(){
      reset();captured=false;
      if(locked())document.exitPointerLock();
    },
    reset,
    edgeTurn(now,seconds){
      if(locked())return;
      const x=edgeSpeed(horizontal,now),y=edgeSpeed(vertical,now);
      if(x||y)look(x*900*seconds,y*680*seconds);
    },
  };
}
