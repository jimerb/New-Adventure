import {accessFor,dice,dragonPosts,generatorFor,GENERATOR,LEGACY,START} from './quests.js';
import {collectStar,validStars} from './starlight.js';
import {defaults,temperament,MAX_HEART_SECONDS} from './temperament.js';
import {bottleneck,clearBody,intent,legalDragon,nearStairs,observe,roam,sanctuary,territory} from './roaming.js';

const dragons=[
  {name:'Yorgle',color:0xd69a29,speed:3,wind:1.12,size:1.03,health:4,pattern:['windup','rear']},
  {name:'Grundle',color:0x52894f,speed:3.65,wind:.94,size:.96,health:5,pattern:['windup','rear','rear']},
  {name:'Rhindle',color:0xb73b2a,speed:4.4,wind:.82,size:1.09,health:6,pattern:['windup','rear','windup','windup']},
];
export const DENS=dragonPosts('1').map(post=>({...dragons[post.i],...post}));
export const MODES={story:.73,adventure:1,brave:1.17};
const ticksPerSecond=60,dt=1/ticksPerSecond,clamp=t=>Math.min(1,Math.max(0,t));
const range=(p,q)=>Math.hypot(q.x-p.x,q.z-p.z);
const at=(p,h)=>({x:p.x,y:p.y+h,z:p.z});
const spot=p=>p&&['x','y','z'].every(k=>Number.isFinite(p[k]));
const face=(p,q)=>Math.atan2(q.x-p.x,q.z-p.z);
const phase=(d,state,time)=>{d.state=state;d.time=time;d.duration=time;};
export const SWING=.58,STOMP_RADIUS=4.35;
export const CONTACT=.15;
const END_CONTACT=.29,PARRY=.36,BLADE_REACH=2.13;
const neckLength=den=>den.size*1.55;
export const canParry=d=>d.state==='windup'&&d.time<=PARRY+CONTACT&&d.time>=CONTACT;
export const hearts=mode=>mode==='story'?4:3;
export const dragonHealth=(den,mode)=>den.health+(mode==='story'?-1:mode==='brave'?1:0);
export const fighting=d=>!['patrol','search','slain'].includes(d.state);
const states=['patrol','notice','pursue','windup','bite','rear','stomp','exposed','recover','recoil','circle','search','slain'];
const playerStats=mode=>({health:hearts(mode),hurt:0,hitYaw:0,restTicks:0,swingSide:-1,connected:false});
const dragonStats=(den,mode)=>({health:dragonHealth(den,mode),turn:0,guarded:false,flash:0,impact:'',shock:0});
// Keep combat stats, voices and temperament attached to the named dragon.
// Doors, patrol routes and guard limits belong to its assigned post.
const plans=new WeakMap();
function densFor(run){
  if(plans.has(run))return plans.get(run);
  const dens=dragonPosts(run.seed,run.version).map(post=>({...dragons[post.i],...post}));
  plans.set(run,dens);return dens;
}
export function blackWarden(run){
  return densFor(run).findIndex(den=>den.post===2);
}
function dragon(den,mode){
  const {x,y,z}=den;
  return {x,y,z,yaw:den.post===0?Math.PI/2:0,state:'patrol',time:0,duration:0,stride:0,dir:1,...dragonStats(den,mode)};
}
export function newRun(seed,mode,version=generatorFor(seed)){
  const run={version,seed,mode,elapsed:0,captures:0,grace:3,caught:0,thrust:0,...playerStats(mode),
    thefts:0,discovered:false,stars:[]};
  run.dragons=densFor(run).map(den=>dragon(den,mode));
  rest(run,batProfile(run).first);
  return run;
}
// Upgrade a copy of an old checkpoint. A defeated warden must stay defeated.
export function restoreCombat(r){
  if(r&&r.health===undefined){
    Object.assign(r,playerStats(r.mode));
    if(r.caught)r.health=0;
    r.dragons.forEach((d,i)=>{
      Object.assign(d,dragonStats(DENS[i],r.mode));
      if(d.state==='slain')d.health=0;
    });
  }
  // Old saves stored seconds remaining on one of two different timers.
  // Start a fresh interval on upgrade, keeping the player's current hearts.
  if(r&&r.restTicks===undefined){r.restTicks=0;delete r.rest;}
  return r;
}
function validCombat(r){
  if(r.health===undefined)return r.dragons.every(d=>d.health===undefined);
  const health=(n,max,down)=>Number.isInteger(n)&&n>=0&&n<=max&&(n===0)===down;
  return health(r.health,hearts(r.mode),r.caught>0)&&Number.isFinite(r.hitYaw)&&Math.abs(r.hitYaw)<=Math.PI&&
    Number.isFinite(r.hurt)&&r.hurt>=0&&r.hurt<=1&&
    (r.restTicks===undefined?Number.isFinite(r.rest)&&r.rest>=0&&r.rest<=6:
      r.rest===undefined&&Number.isInteger(r.restTicks)&&r.restTicks>=0&&r.restTicks<=MAX_HEART_SECONDS*ticksPerSecond)&&
    (r.swingSide===1||r.swingSide===-1)&&typeof r.connected==='boolean'&&r.dragons.every((d,i)=>
      health(d.health,dragonHealth(DENS[i],r.mode),d.state==='slain')&&Number.isSafeInteger(d.turn)&&d.turn>=0&&
      typeof d.guarded==='boolean'&&Number.isFinite(d.flash)&&d.flash>=0&&d.flash<=.48&&
      ['','guard','counter','strike','parry'].includes(d.impact)&&Number.isFinite(d.shock)&&d.shock>=0&&d.shock<=.45);
}
export function validRun(sim,r,save){
  if(!r)return Object.values(save.items).every(i=>i.state!=='bat');
  if(!validStars(r.stars))return false;
  if(![GENERATOR,LEGACY].includes(r.version)||typeof r.seed!=='string'||!r.seed.length||r.seed.length>40||!Object.hasOwn(MODES,r.mode))return false;
  if(![r.elapsed,r.grace,r.caught,r.thrust,r.thefts,r.captures].every(n=>Number.isFinite(n)&&n>=0)||r.thrust>.6||r.caught>2||r.grace>10||typeof r.discovered!=='boolean')return false;
  if(!Number.isSafeInteger(r.thefts)||!Number.isSafeInteger(r.captures)||r.discovered&&!save.gates['S-DOT'])return false;
  if(r.lastDrop!==undefined&&(!stealable(r.lastDrop)||!save.items[r.lastDrop]))return false;
  if(r.dropTime!==undefined&&(!Number.isFinite(r.dropTime)||r.dropTime<0||r.dropTime>12))return false;
  if(r.assisted!==undefined&&typeof r.assisted!=='boolean')return false;
  if(r.hunting!==undefined&&typeof r.hunting!=='boolean')return false;
  const dens=densFor(r);
  if(!Array.isArray(r.dragons)||r.dragons.length!==DENS.length||!r.dragons.every((d,i)=>spot(d)&&d.y===dens[i].y&&states.includes(d.state)
    &&[d.yaw,d.time,d.stride,d.duration].every(Number.isFinite)&&Math.abs(d.dir)===1&&d.time>=0&&d.time<=4&&d.duration>=0&&d.duration<=4
    &&(d.state==='patrol'||d.duration>0&&d.time<=d.duration)&&legalDragon(sim,d,dens[i].post,dens[i],save.gates))||!validCombat(r))return false;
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
export const roleFor=(game,i)=>temperament(game.gameplay??defaults,i,game.has('chalice')&&!game.won);
// Leave a full snout plus a side step between a dragon and either end of
// its hall. A 3 m doorway has room for a player or a warden, never both.
const inHall=(p,den,margin=0)=>den.north===undefined||p.z>=den.north-margin&&p.z<=den.south+margin;
function walk(sim,d,den,amount,yaw=d.yaw,returning=false){
  const next={x:d.x+Math.sin(yaw)*amount,y:d.y,z:d.z+Math.cos(yaw)*amount};
  if(!territory(den.post,next,sim.game.gates)||nearStairs(sim,next,1.4)||!clearBody(sim,next))return false;
  if(!returning&&!roleFor(sim.game,den.i)&&(!inHall(next,den)||range(next,den)>den.range))return false;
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
  // On Brave an almost head-on sprint shouldn't drift around the snout
  // solely because the dragon made a small sidestep on approach.
  if(!assist&&Math.abs(tangent)<-into*.18){
    move.x=move.z=0;return;
  }
  const side=Math.abs(tangent)>.002?Math.sign(tangent):1;
  move.x-=into*(x+side*z*assist);
  move.z-=into*(z-side*x*assist);
}
export function passDragons(run,p,move){
  if(!run||run.caught)return;
  // The same collision controller resolves the impact and player input.
  if(run.hurt>.8){
    const push=dt*4.2*((run.hurt-.8)/.2);
    move.x+=push*Math.sin(run.hitYaw);move.z+=push*Math.cos(run.hitYaw);
  }
  const assist=run.grace||run.mode==='story' ? .9 : run.mode==='brave' ? 0 : .085;
  for(const [i,d] of run.dragons.entries()){
    if(d.state==='slain'||Math.abs(p.y-d.y)>.95||range(p,d)>3.3)continue;
    const dx=p.x-d.x,dz=p.z-d.z;
    // A second disc follows the extended snout. A single large circle would
    // block the escape lane beside the dragon in narrow passages.
    if(intent(d).narrow){
      // The player can squeeze along a wall or rush past during recovery.
      if(run.grace||['recover','exposed','recoil','circle','search'].includes(d.state))continue;
      slide(move,dx,dz,.97,.76);
      continue;
    }
    const neck=DENS[i].size*1.61;
    slide(move,dx-neck*Math.sin(d.yaw),dz-neck*Math.cos(d.yaw),1.23,assist);
    slide(move,dx,dz,1.58,assist);
  }
}
// A swing tests the body and the nearer head, so aiming at the snout from
// the side works too. The UI and simulation share the same reach and aim.
export function inReach(sim,d,den){
  const p=sim.position;
  if(Math.abs(sim.pitch)>1.1)return false;
  const aimed=q=>range(p,q)<.8||Math.cos(sim.yaw-face(p,q)-Math.PI)>.58;
  if(range(p,d)<3.18&&aimed(d))return true;
  const neck=neckLength(den);
  const head={x:d.x+neck*Math.sin(d.yaw),z:d.z+neck*Math.cos(d.yaw)};
  return range(p,head)<BLADE_REACH&&aimed(head);
}
export function opening(d){
  if(d.state==='exposed')return 'counter';
  if(d.state==='windup'&&d.time<=PARRY)return 'parry';
  if(!d.guarded&&['patrol','notice','pursue','search'].includes(d.state))return 'strike';
  return 'guard';
}
function slash(game,d,den,pace){
  const {sim,run:r}=game;
  const elapsed=SWING-r.thrust;
  if(r.connected||elapsed<CONTACT-.001||elapsed>END_CONTACT||game.held?.id!=='sword'||!inReach(sim,d,den))return false;
  r.connected=true;
  const hit=d.impact=opening(d);
  if(hit==='guard'){
    d.flash=.32;game.emit('block','');return false;
  }
  d.flash=.48;
  d.health=Math.max(0,d.health-(hit==='counter'?2:1));
  if(!d.health){
    phase(d,'slain',1.42);game.emit('slain',den.name+' falls. The way is clear.');
  }else{
    d.guarded=true;
    phase(d,'recoil',.48/pace);game.emit(hit==='strike'?'hit':hit,'');
  }
  return true;
}
function hurt(game,d,den,pace){
  const {run:r}=game;
  // End the attack immediately. Even a point-blank bite costs only one heart.
  phase(d,'recover',.78/pace);
  if(r.hurt>0)return;
  r.health--;r.hurt=1;r.hitYaw=face(d,game.sim.position);
  if(r.health===0){
    r.caught=1.45;r.captures++;game.emit('caught',den.name+' caught you',d);
  }else game.emit('hurt','',d);
}
function updateDragon(game,d,den,pace){
  const {sim,run:r}=game,p=sim.position;
  d.time=Math.max(0,d.time-dt);
  d.flash=Math.max(0,d.flash-dt);d.shock=Math.max(0,d.shock-dt);
  if(d.state==='slain')return;
  const role=roleFor(game,den.i),mind=intent(d);
  const home=inHall(d,den)&&range(d,den)<=den.range;
  const dist=range(p,d),sight=[16,18,22,25][role],near=Math.abs(p.y-d.y)<1.3&&dist<sight;
  mind.narrow=near&&dist<6&&bottleneck(sim,d);
  const barrier=sanctuary(sim,p)||game.climb||r.grace>0||Math.abs(p.y-d.y)>=1.3;
  const bounds=role?territory(den.post,p,game.gates):home&&inHall(p,den,3.35)&&range(p,den)<den.range+14;
  const active=near&&!barrier&&bounds&&!r.dragons.some(other=>other!==d&&fighting(other))&&
    game.visible(at(d,1.3),at(p,1.1),sight+1);
  if(barrier||(!bounds&&!mind.dropped)){
    if(fighting(d)&&nearStairs(sim,p,4))game.emit('retreat','',d);
    mind.until=0;
  }
  if(!active)mind.detour=null;
  if(active){mind.dropped=false;mind.rethink=0;observe(d,p,r.elapsed,role);}
  if(mind.until<=r.elapsed)mind.dropped=false;
  if(active&&slash(game,d,den,pace))return;
  if(!active&&fighting(d))phase(d,'search',role ? .4:1.4);
  if(d.state==='patrol'||d.state==='search'){
    if(active&&dist<sight-3&&(!d.time||d.state==='patrol')){
      phase(d,'notice',.72/pace);d.yaw=face(d,p);mind.destination=null;
      game.emit('roar','',d);return;
    }
    if(d.time>0)return;
    d.state='patrol';d.guarded=false;
    if(role||!home||mind.until>r.elapsed){
      if(near&&dist<3.25&&r.dragons.some(other=>other!==d&&fighting(other)))return;
      const speed=mind.until>r.elapsed?den.speed*pace:role===0?2.6:[0,1.55,2.15,2.8][role];
      roam(game,d,den.post,den,role,speed,amount=>walk(sim,d,den,amount,d.yaw,true));
      return;
    }
    const goal={x:den.x+den.range*.54*d.dir,z:den.z};
    if(near&&dist<3.25){d.time=.36;return;}
    d.yaw=face(d,goal);
    if(range(d,goal)<.15||!walk(sim,d,den,dt*1.08)){d.dir*=-1;d.time=1.5;}
    return;
  }
  if(d.state==='notice'||d.state==='pursue'){
    d.yaw=face(d,p);
    if(d.state==='notice'&&d.time>0)return;
    // Stop within reach so a stationary player can answer the bite cue.
    if(dist<neckLength(den)+BLADE_REACH-.025){
      const next=den.pattern[d.turn++%den.pattern.length];
      d.guarded=true;
      phase(d,next,next==='rear'?(den.wind+.25)/pace:den.wind/pace);
      game.emit(next==='rear'?'rumble':'warn','',d);return;
    }
    d.state='pursue';
    // Lead in on a shallow arc. On a narrow stretch keep moving if the
    // outside shoulder meets masonry. Never cut through a corner.
    const arc=mind.narrow||bottleneck(sim,d)?0:d.dir*(d.turn ? .36 : .19)*clamp((dist-4)/3);
    // A line of sight through a door can be too narrow for both shoulders.
    // Commit to the path through the opening long enough to clear its jamb.
    if(!mind.detour||r.elapsed>=mind.detourEnd){
      mind.detour=null;
      if(walk(sim,d,den,dt*den.speed*pace,d.yaw+arc)||walk(sim,d,den,dt*den.speed*pace))return;
      if(!role){phase(d,'search',1.35);return;}
      mind.detour={...mind.last};mind.detourEnd=r.elapsed+1;
    }
    roam(game,d,den.post,den,role,den.speed*pace,amount=>walk(sim,d,den,amount),true);
    return;
  }
  if(d.state==='rear'){
    if(d.time)return;
    phase(d,'stomp',.38);d.shock=.45;game.emit('stomp','',d);
    if(dist<STOMP_RADIUS&&p.y-d.y<.16)hurt(game,d,den,pace);
    return;
  }
  if(d.state==='windup'&&!d.time){phase(d,'bite',.32);game.emit('bite','',d);}
  if(d.state==='bite'){
    // The yaw locks when the warning starts. A dodge beats the whole lunge.
    const along=(p.x-d.x)*Math.sin(d.yaw)+(p.z-d.z)*Math.cos(d.yaw);
    const across=(p.x-d.x)*Math.cos(d.yaw)-(p.z-d.z)*Math.sin(d.yaw);
    const inLine=along>-.15&&Math.abs(across)<.85;
    if(inLine&&along<den.size*1.61+1.27&&p.y-d.y<.49){
      hurt(game,d,den,pace);return;
    }
    if(d.time>0&&dist>1.85&&(along>den.size*1.61+1.27||Math.abs(across)>1.04))walk(sim,d,den,dt*7.3);
  }
  if((d.state==='bite'||d.state==='stomp')&&!d.time){
    phase(d,'exposed',1.62/pace);game.emit('miss','',d);return;
  }
  if(['exposed','recoil','recover'].includes(d.state)){
    if(d.state==='recoil'&&d.time>d.duration*.45)walk(sim,d,den,-dt*2.3*pace);
    if(!d.time){d.dir*=-1;phase(d,'circle',.85/pace);}
    return;
  }
  if(d.state==='circle'){
    // Pull the neck clear before pivoting to face a player who has just
    // slipped past. Otherwise a turning dragon can sweep through the eye.
    const delta=face(d,p)-d.yaw;
    const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
    const speed=dt*pace*4.6;
    d.yaw+=Math.sign(turn)*Math.min(Math.abs(turn),speed);
    if(d.time&&dist<den.size*1.61+1.23){
      walk(sim,d,den,dt*pace*3.25,face(p,d));return;
    }
    if(!d.time){phase(d,'pursue',.1);return;}
    const sidestep=dt*pace*1.85;
    const angle=d.yaw+d.dir*(Math.PI/2+(dist<3.8 ? .57 : -.28));
    if(!walk(sim,d,den,sidestep,angle))walk(sim,d,den,-sidestep*.65);
  }
}
export function attack(game){
  const r=game.run;
  if(!r||r.thrust>0||r.caught>0||game.climb)return;
  if(game.held?.id!=='sword')return game.emit('hint',game.has('sword')?'Select your sword in slot '+game.items.sword.slot+'.':'Find the sword, or dodge and run past.');
  r.thrust=SWING;r.swingSide*=-1;r.connected=false;game.emit('slash','');
}
export function localRecovery(game){
  return game.run?.mode!=='story'&&game.has('chalice');
}
// Back up along the carrier's actual approach. Stay on this side of any
// ladder wall, even after reloading in the middle of a capture.
function retreat(game){
  const {sim}=game,p=sim.position,model=accessFor(sim),region=model.region(p);
  const okay=q=>q&&Math.abs(q.y-p.y)<1&&model.region(q)===region&&sim.canRestore(q);
  const recent=[...sim.history].reverse().find(q=>okay(q)&&range(p,q)>=4.5);
  if(recent)return recent;
  return sim.nearbyRefuge(p)??sim.safePosition??{...p,yaw:sim.yaw,pitch:0};
}
function respawn(game){
  const {sim,run:r}=game;
  const local=localRecovery(game),where=local?retreat(game):START;
  Object.assign(r,playerStats(r.mode));r.grace=6;r.thrust=0;
  sim.teleport(where);
  for(const [i,d] of r.dragons.entries())if(d.state!=='slain'){
    const next=dragon(densFor(r)[i],r.mode);
    // Don't reset the whole patrol when the carrier falls in another room.
    if(local)Object.assign(next,{x:d.x,z:d.z,yaw:d.yaw,stride:d.stride});
    r.dragons[i]={...next,health:d.health};
  }
  if(local){
    game.emit('return','Back on your feet · You still have the chalice.');return;
  }
  const item=game.held,spot=item&&game.landingSpots(item.id)[0];
  if(spot){game.release(item,'loose');item.position=spot;}
  game.emit('return',spot?'Safe at Yellow. The '+item.id.replace('-',' ')+' is at your feet.':'Back at Yellow. Your progress is safe.');
}
const stealable=id=>['sword','magnet','ladder','chalice','yellow-key','black-key','white-key'].includes(id);
const safe=(g,id,p)=>accessFor(g.sim).walkable(p)&&g.validLoose(p,id)&&
  accessFor(g.sim).feet.every(q=>Math.abs(q.y-p.y)>1||range(q,p)>1.25);
// Only the current flight/timer needs saving. Replay the same habits after
// loading without consuming the treasure or dragon random streams.
const habits=new WeakMap();
export function batProfile(run){
  if(habits.has(run))return habits.get(run);
  const rng=dice('bat:'+run.seed);
  const profile=run.version===LEGACY?
    {territory:'both',first:14,rest:1,reach:10,warning:2.6,angle:0,flight:7.5}:
    {territory:['surface','lower','both'][Math.floor(rng()*3)],
      first:6+Math.floor(rng()*17),rest:.55+rng()*.75,reach:7+rng()*4,
      warning:1.85+rng()*1.55,angle:Math.floor(rng()*12),flight:4.5+rng()*3};
  habits.set(run,profile);return profile;
}
function rest(r,time=36){r.bat={state:'rest',time};}
function cooldown(r,time){rest(r,time*batProfile(r).rest);}
export function cancelBat(game,id){
  if(game.run?.bat.id===id)cooldown(game.run,36);
}
function chooseFlight(game){
  const {sim,run:r}=game,p=sim.position;
  const profile=batProfile(r);
  if(profile.territory!=='both'&&profile.territory!==(p.y<-2?'lower':'surface'))return rest(r,1.3);
  const options=Object.values(game.items).filter(i=>i.state==='loose'&&stealable(i.id)&&!game.reclaimedKeys.includes(i.id)
    &&i.id!==game.magnet.flight?.id&&Math.abs(p.y-i.position.y)<.3&&range(p,i.position)<profile.reach&&range(p,i.position)>2.8
    &&safe(game,i.id,i.position)&&game.visible(at(p,1.35),at(i.position,.55),12));
  for(const i of options){
    const start={...i.position};
    for(let n=0;n<12;n++){
      const a=(n+profile.angle+r.thefts*3)*Math.PI/6;
      const end={x:start.x+profile.flight*Math.sin(a),y:start.y,z:start.z+profile.flight*Math.cos(a)};
      if(!safe(game,i.id,end)||range(end,p)>13||game.magnet.blocks(at(start,.03),at(end,.03),false,.47,2.65))continue;
      if(!game.visible(at(p,1.55),at(end,2.15),14))continue;
      r.bat={...at(end,2.15),state:'swoop',start,end,id:i.id,time:profile.warning,duration:profile.warning};
      game.emit('bat','Bat incoming! Grab the '+i.id.replace('-',' ')+' or press F to scare it away.');return;
    }
  }
  rest(r,1.3);
}
export function scareBat(game){
  const b=game.run?.bat,p=game.sim.position;
  if(!b||b.state!=='swoop'||range(p,b)>14||!game.visible(at(p,1.55),b,15))return false;
  cooldown(game.run,23);game.emit('chime','The bat fled empty-handed.');return true;
}
function updateBat(game){
  const {run:r,sim}=game,b=r.bat;
  b.time=Math.max(0,b.time-dt);
  if(b.state==='rest'){
    if(!b.time&&!r.grace&&!game.won&&!r.dragons.some(d=>!['patrol','slain'].includes(d.state)))chooseFlight(game);
    return;
  }
  if(b.state==='leave'){b.y+=dt*1.8;if(!b.time)cooldown(r,r.mode==='brave'?26:45);return;}
  const item=game.items[b.id],inbound=b.state==='swoop';
  if(inbound&&(item.state!=='loose'||item.id===game.magnet.flight?.id||range(b.start,item.position)>.01||!safe(game,b.id,b.end)))return cooldown(r,22);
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
// Count uninterrupted time out of combat. Changing the slider retains the
// time already earned, even after saving and continuing a wounded run.
function ticksToHeart(game){
  return (game.gameplay?.heartSeconds??defaults.heartSeconds)*ticksPerSecond-game.run.restTicks;
}
export function recoveryLabel(game){
  const seconds=Math.ceil(ticksToHeart(game)/ticksPerSecond);
  return seconds>0?'Next heart in '+seconds+'s':'Healing on resume';
}
function recoverHealth(game){
  const r=game.run,max=hearts(r.mode);
  if(r.health===max||(!game.won&&r.dragons.some(fighting))){
    r.restTicks=0;return;
  }
  r.restTicks++;
  if(ticksToHeart(game)>0)return;
  r.health=game.gameplay?.heartSeconds===0?max:r.health+1;
  r.restTicks=0;
  game.emit('mend','');
}
export function encounterStep(game){
  const r=game.run;if(!r)return false;
  if(r.caught>0){
    r.caught=Math.max(0,r.caught-dt);if(!r.caught)respawn(game);return true;
  }
  if(!game.won)r.elapsed+=dt;
  if(r.dropTime)r.dropTime=Math.max(0,r.dropTime-dt);
  r.grace=Math.max(0,r.grace-dt);r.thrust=Math.max(0,r.thrust-dt);
  r.hurt=Math.max(0,r.hurt-dt);
  const hunt=!game.won&&game.has('chalice')&&(game.gameplay??defaults).chaliceHunt;
  if(hunt!==!!r.hunting){
    r.hunting=hunt;
    if(hunt){
      const living=r.dragons.filter(d=>d.state!=='slain');
      if(living.length){
        const who=living.length===1?DENS[r.dragons.indexOf(living[0])].name+' has':'The dragons have';
        game.emit('hunt','Chalice Hunt · '+who+' heard you.',living.at(-1));
      }
    }else if(!game.won&&game.items.chalice.state==='loose'){
      const drop=game.items.chalice.position;
      for(const d of r.dragons)if(d.state!=='slain'&&Math.abs(d.y-drop.y)<1&&range(d,drop)<20){
        observe(d,drop,r.elapsed,1);intent(d).dropped=true;
      }
    }
  }
  // Restoring the chalice lifts the curse. Leave the record intact and
  // the road clear for the optional trip back through Black Castle.
  for(let i=0;i<DENS.length;i++){
    if(!game.won||r.dragons[i].state==='slain')updateDragon(game,r.dragons[i],densFor(r)[i],MODES[r.mode]);
    if(r.caught)return true;
  }
  recoverHealth(game);
  if(!game.climb)updateBat(game);
  collectStar(game);
  if(game.gates['S-DOT']&&game.sim.position.x>255&&game.sim.position.z<262&&game.sim.position.y>-1&&!r.discovered){
    r.discovered=true;game.emit('secret','A hidden dedication gleams at the end of the hall.');
  }
  return false;
}
