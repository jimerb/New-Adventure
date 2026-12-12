import {accessFor,GENERATOR,START} from './quests.js';
import {collectStar,validStars} from './starlight.js';

export const DENS=[
  {name:'Yorgle',color:0xd69a29,x:146,y:0,z:247.5,range:12,speed:3,wind:1.12,size:1.03},
  {name:'Grundle',color:0x52894f,x:163.5,y:-5.2,z:354.5,range:16,speed:3.65,wind:.94,size:.96,north:347.5,south:360.5},
  {name:'Rhindle',color:0xb73b2a,x:90.5,y:0,z:127.5,range:14,speed:4.4,wind:.82,size:1.09,north:121,south:133.5},
];
export const MODES={story:.73,adventure:1,brave:1.17};
const dt=1/60,clamp=t=>Math.min(1,Math.max(0,t));
const range=(p,q)=>Math.hypot(q.x-p.x,q.z-p.z);
const at=(p,h)=>({x:p.x,y:p.y+h,z:p.z});
const spot=p=>p&&['x','y','z'].every(k=>Number.isFinite(p[k]));
const face=(p,q)=>Math.atan2(q.x-p.x,q.z-p.z);
const phase=(d,state,time)=>{d.state=state;d.time=time;d.duration=time;};
const states=['patrol','notice','pursue','windup','bite','recover','search','slain'];
function dragon({x,y,z},i){
  return {x,y,z,yaw:i===0?Math.PI/2:0,state:'patrol',time:0,duration:0,stride:0,dir:1};
}
export function newRun(seed,mode){
  return {version:GENERATOR,seed,mode,elapsed:0,captures:0,grace:3,caught:0,thrust:0,dragons:DENS.map(dragon),
    bat:{state:'rest',time:14},thefts:0,discovered:false,stars:[]};
}
export function validRun(sim,r,save){
  if(!r)return Object.values(save.items).every(i=>i.state!=='bat');
  if(!validStars(r.stars))return false;
  if(r.version!==GENERATOR||typeof r.seed!=='string'||!r.seed.length||r.seed.length>40||!Object.hasOwn(MODES,r.mode))return false;
  if(![r.elapsed,r.grace,r.caught,r.thrust,r.thefts,r.captures].every(n=>Number.isFinite(n)&&n>=0)||r.thrust>.6||r.caught>2||r.grace>10||typeof r.discovered!=='boolean')return false;
  if(!Number.isSafeInteger(r.thefts)||!Number.isSafeInteger(r.captures)||r.discovered&&!save.gates['S-DOT'])return false;
  if(r.lastDrop!==undefined&&(!stealable(r.lastDrop)||!save.items[r.lastDrop]))return false;
  if(r.dropTime!==undefined&&(!Number.isFinite(r.dropTime)||r.dropTime<0||r.dropTime>12))return false;
  if(r.assisted!==undefined&&typeof r.assisted!=='boolean')return false;
  if(!Array.isArray(r.dragons)||r.dragons.length!==DENS.length||!r.dragons.every((d,i)=>spot(d)&&d.y===DENS[i].y&&range(d,DENS[i])<=DENS[i].range+.1&&states.includes(d.state)
    &&[d.yaw,d.time,d.stride,d.duration].every(Number.isFinite)&&Math.abs(d.dir)===1&&d.time>=0&&d.time<=4&&d.duration>=0&&d.duration<=4
    &&(d.state==='patrol'||d.duration>0&&d.time<=d.duration)&&canStand(sim,d,save.gates)))return false;
  const b=r.bat,cargo=Object.values(save.items).filter(i=>i.state==='bat');
  if(!b||!['rest','swoop','carry','leave'].includes(b.state)||!Number.isFinite(b.time)||b.time<0||b.time>60)return false;
  if(b.state==='carry'?(cargo.length!==1||cargo[0].id!==b.id):cargo.length)return false;
  if(b.state==='rest')return true;
  if(!spot(b.start)||!spot(b.end)||!spot(b)||!save.items[b.id]||!stealable(b.id)||!Number.isFinite(b.duration)||b.duration<=0||b.duration>4||b.time>b.duration)return false;
  if(range(b.start,b.end)>7.51||range(b,b.start)>7.51||b.start.y!==b.end.y)return false;
  if(b.state==='carry'){
    const model=accessFor(sim);
    if(!model.walkable(b.end,save.gates)||!sim.game.validLoose(b.end,b.id,save.items,save.gates))return false;
  }
  return true;
}
function canStand(sim,p,gates){
  return sim.supportHeight(p.x,p.z,p.y+.1)===p.y&&sim.canOccupy(at(p,.03),1.12,2.65,gates);
}
// Leave a full snout plus a side step between a dragon and either end of
// its hall. A 3 m doorway has room for a player or a warden, never both.
const inHall=(p,den,margin=0)=>den.north===undefined||p.z>=den.north-margin&&p.z<=den.south+margin;
function walk(sim,d,den,amount){
  const next={x:d.x+Math.sin(d.yaw)*amount,y:d.y,z:d.z+Math.cos(d.yaw)*amount};
  if(!inHall(next,den)||range(next,den)>den.range||!canStand(sim,next))return false;
  Object.assign(d,next);d.stride+=amount*3.55;return true;
}
// Project inward movement onto the flank rather than pinning the player
// between a kinematic body and the wall. A gentle run steers around for you.
function slide(move,dx,dz,radius,assist){
  const dist=Math.hypot(dx,dz);
  if(dist>radius||dist<.001)return;
  const x=dx/dist,z=dz/dist,into=x*move.x+z*move.z;
  if(into>=0)return;
  const tangent=move.x*z-move.z*x;
  const side=Math.abs(tangent)>.002?Math.sign(tangent):1;
  move.x-=into*(x+side*z*assist);
  move.z-=into*(z-side*x*assist);
}
export function passDragons(run,p,move){
  if(!run||run.caught)return;
  const assist=run.grace||run.mode==='story' ? .9 : run.mode==='brave' ? 0 : .085;
  for(const [i,d] of run.dragons.entries()){
    if(d.state==='slain'||Math.abs(p.y-d.y)>.95||range(p,d)>3.3)continue;
    const dx=p.x-d.x,dz=p.z-d.z;
    // A second disc follows the extended snout. A single large circle would
    // block the escape lane beside the dragon in narrow passages.
    const neck=DENS[i].size*1.61;
    slide(move,dx-neck*Math.sin(d.yaw),dz-neck*Math.cos(d.yaw),1.23,assist);
    slide(move,dx,dz,1.58,assist);
  }
}
function updateDragon(game,d,den,pace){
  const {sim,run:r}=game,p=sim.position;
  d.time=Math.max(0,d.time-dt);
  if(d.state==='slain')return;
  // Old saves can have a dragon camped in the gate itself.
  if(!inHall(d,den))Object.assign(d,dragon(den));
  const dist=range(p,d),near=Math.abs(p.y-d.y)<1.3&&dist<16;
  const visible=near&&game.visible(at(d,1.3),at(p,1.1),17);
  const active=visible&&inHall(p,den,3.35)&&!game.climb&&r.grace<=0&&!game.won;
  if(visible&&r.thrust>=.24&&r.thrust<.43&&game.held?.id==='sword'&&dist<3.45&&
    (dist<.8||Math.cos(sim.yaw-face(p,d)-Math.PI)>.58)&&Math.abs(sim.pitch)<1.1){
    phase(d,'slain',1.25);r.thrust=.22;game.emit('slain',den.name+' falls. The way is clear.');return;
  }
  if(!active&&['notice','pursue','windup','bite'].includes(d.state))phase(d,'search',2);
  if(d.state==='patrol'||d.state==='search'){
    if(active&&dist<13&&(!d.time||d.state==='patrol')){
      phase(d,'notice',.72/pace);d.yaw=face(d,p);
      game.emit('roar',den.name+' has spotted you');return;
    }
    if(d.time>0)return;
    d.state='patrol';
    const goal={x:den.x+den.range*.54*d.dir,z:den.z};
    // A player in the short grace period can still be standing on a
    // patrol line. Give them room rather than turning through the camera.
    if(near&&dist<3.25){d.time=.36;return;}
    d.yaw=face(d,goal);
    if(range(d,goal)<.15||!walk(sim,d,den,dt*1.08)){d.dir*=-1;d.time=1.5;}
    return;
  }
  if(d.state==='notice'||d.state==='pursue'){
    d.yaw=face(d,p);
    if(d.state==='notice'&&d.time>0)return;
    if(dist<3.88){
      phase(d,'windup',den.wind/pace);game.emit('warn','');return;
    }
    d.state='pursue';
    if(!walk(sim,d,den,dt*den.speed*pace)){
      // Wait at the edge of a refuge. Repeatedly roaring here drowns out the bat.
      phase(d,'search',1.35);
    }
    return;
  }
  // Commit to a line before the leap. Sprint past or sidestep the open jaws.
  if(d.state==='windup'&&!d.time){phase(d,'bite',.32);game.emit('bite','');}
  if(d.state==='bite'){
    const along=(p.x-d.x)*Math.sin(d.yaw)+(p.z-d.z)*Math.cos(d.yaw);
    const across=(p.x-d.x)*Math.cos(d.yaw)-(p.z-d.z)*Math.sin(d.yaw);
    if(active&&along>-.15&&along<den.size*1.61+1.27&&Math.abs(across)<.85&&p.y-d.y<.49){
      r.caught=1.45;r.captures++;game.emit('caught',den.name+' caught you');return;
    }
    if(d.time>0){if(dist>1.65)walk(sim,d,den,dt*7.3);}
    else {phase(d,'recover',1.95/pace);if(visible)game.emit('miss','Dodged! Now is your chance.');}
  }else if(d.state==='recover'&&!d.time)phase(d,'search',.5);
}
export function attack(game){
  const r=game.run;
  if(!r||r.thrust>0||r.caught>0||game.climb)return;
  if(game.held?.id!=='sword')return game.emit('hint','Pick up the sword or dodge sideways as the jaws open.');
  r.thrust=.54;game.emit('slash','');
}
function respawn(game){
  const {sim,run:r}=game;
  sim.teleport(START);r.grace=6;r.thrust=0;
  for(let i=0;i<r.dragons.length;i++)if(r.dragons[i].state!=='slain')r.dragons[i]=dragon(DENS[i],i);
  const item=game.held,spot=item&&game.landingSpots(item.id)[0];
  if(spot){item.state='loose';item.position=spot;}
  game.emit('return',spot?'Safe at Yellow. Your item is at your feet.':'Back at Yellow. Your progress is safe.');
}
const stealable=id=>['sword','magnet','ladder','chalice','yellow-key','black-key','white-key'].includes(id);
const safe=(g,id,p)=>accessFor(g.sim).walkable(p)&&g.validLoose(p,id)&&
  accessFor(g.sim).feet.every(q=>Math.abs(q.y-p.y)>1||range(q,p)>1.25);
function rest(r,time=36){r.bat={state:'rest',time};}
export function cancelBat(game,id){
  if(game.run?.bat.id===id)rest(game.run);
}
function chooseFlight(game){
  const {sim,run:r}=game,p=sim.position;
  const options=Object.values(game.items).filter(i=>i.state==='loose'&&stealable(i.id)&&!game.reclaimedKeys.includes(i.id)
    &&i.id!==game.magnet.flight?.id&&Math.abs(p.y-i.position.y)<.3&&range(p,i.position)<10&&range(p,i.position)>2.8
    &&safe(game,i.id,i.position)&&game.visible(at(p,1.35),at(i.position,.55),11));
  for(const i of options){
    const start={...i.position};
    for(let n=0;n<12;n++){
      const a=(n+r.thefts*3)*Math.PI/6;
      const end={x:start.x+7.5*Math.sin(a),y:start.y,z:start.z+7.5*Math.cos(a)};
      if(!safe(game,i.id,end)||range(end,p)>13||game.magnet.blocks(at(start,.03),at(end,.03),false,.47,2.65))continue;
      if(!game.visible(at(p,1.55),at(end,2.15),14))continue;
      r.bat={...at(end,2.15),state:'swoop',start,end,id:i.id,time:2.6,duration:2.6};
      game.emit('bat','Bat incoming! Grab the '+i.id.replace('-',' ')+' or press F to scare it away.');return;
    }
  }
  rest(r,1.3);
}
export function scareBat(game){
  const b=game.run?.bat,p=game.sim.position;
  if(!b||b.state!=='swoop'||range(p,b)>14||!game.visible(at(p,1.55),b,15))return false;
  rest(game.run,23);game.emit('chime','The bat fled empty-handed.');return true;
}
function updateBat(game){
  const {run:r,sim}=game,b=r.bat;
  b.time=Math.max(0,b.time-dt);
  if(b.state==='rest'){
    if(!b.time&&!r.grace&&!game.won&&!r.dragons.some(d=>!['patrol','slain'].includes(d.state)))chooseFlight(game);
    return;
  }
  if(b.state==='leave'){b.y+=dt*1.8;if(!b.time)rest(r,r.mode==='brave'?26:45);return;}
  const item=game.items[b.id],inbound=b.state==='swoop';
  if(inbound&&(item.state!=='loose'||item.id===game.magnet.flight?.id||range(b.start,item.position)>.01||!safe(game,b.id,b.end)))return rest(r,22);
  const u=clamp(b.time/b.duration),t=inbound?u:1-u;
  b.x=b.start.x+(b.end.x-b.start.x)*t;b.z=b.start.z+(b.end.z-b.start.z)*t;
  b.y=b.start.y+.57+Math.min(1,t*5)*(inbound?1.58:1.25)+Math.sin(t*Math.PI)*.22;
  if(inbound){
    if(!b.time){
      item.state='bat';delete item.position;r.thefts++;b.state='carry';b.time=b.duration=2.5;
      game.emit('theft','The bat snatched the '+b.id.replace('-',' ')+'. Follow the sparks!');
    }
  }else if(!b.time||(t>.25&&range(b,sim.position)<1.95&&safe(game,b.id,{x:b.x,y:b.end.y,z:b.z}))){
    const landing={x:b.x,y:b.end.y,z:b.z};
    item.state='loose';r.lastDrop=item.id;r.dropTime=12;
    item.position=safe(game,b.id,landing)?landing:{...b.end};
    b.state='leave';b.time=.55;
    game.emit('drop','The bat dropped the '+b.id.replace('-',' ')+'. Look for the violet glow.');
  }
}
export function encounterStep(game){
  const r=game.run;if(!r)return false;
  if(r.caught>0){
    r.caught=Math.max(0,r.caught-dt);if(!r.caught)respawn(game);return true;
  }
  if(!game.won)r.elapsed+=dt;
  if(r.dropTime)r.dropTime=Math.max(0,r.dropTime-dt);
  r.grace=Math.max(0,r.grace-dt);r.thrust=Math.max(0,r.thrust-dt);
  // Restoring the chalice lifts the curse. Leave the record intact and
  // the road clear for the optional trip back through Black Castle.
  if(!game.won)for(let i=0;i<DENS.length;i++){
    updateDragon(game,r.dragons[i],DENS[i],MODES[r.mode]);if(r.caught)return true;
  }
  if(!game.climb)updateBat(game);
  collectStar(game);
  if(game.gates['S-DOT']&&game.sim.position.x>255&&game.sim.position.z<262&&game.sim.position.y>-1&&!r.discovered){
    r.discovered=true;game.emit('secret','A hidden dedication gleams at the end of the hall.');
  }
  return false;
}
