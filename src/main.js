import './style.css';
import './pause.css';
import './settings.css';
import {settingsTabs} from './modern/settings.js';
import {objective,zoneName,accessFor,randomSeed} from './modern/quests.js';
import {recordFinish} from './modern/chronicle.js';
import {Soundscape} from './modern/sound.js';
import {CEREMONY_SECONDS,ceremonyFrame} from './modern/celebration.js';
import {controls} from './modern/controls.js';
import {mouseControls,mouseLook,rotateView,stickLook} from './modern/look.js';
import {fullscreen} from './modern/fullscreen.js';
import {DENS,hearts,dragonHealth,fighting,opening,canParry,inReach,STOMP_RADIUS,CONTACT,localRecovery,recoveryLabel} from './modern/encounters.js';
import {questPanel} from './modern/pause.js';
import {itemPicker} from './modern/item-picker.js';
import mapData from '../documentation/deliverables/adventure-map.json';
import { buildWorld, ENTRIES } from './modern/world.js';
import { createSimulation, STEP } from './modern/simulation.js';
import { GameRenderer } from './modern/renderer.js';
import { drawOverhead, MAP_VIEWS } from './modern/overhead.js';
import { readSettings, readSave, savePosition, restoreSave, SETTINGS_KEY, SAVE_KEY } from './modern/storage.js';
import { ITEM_DEFS } from './modern/interactions.js';
import { itemBelt, wheelStep } from './modern/belt.js';
import { compassHeading } from './modern/compass.js';
import { BREADCRUMB_TARGETS } from './modern/breadcrumbs.js';
import { CASTLES,visitCastle,walkingMap,castleRoute,floorOf } from './modern/wayfinding.js';

const $=id=>document.getElementById(id),canvas=$('world');
const belt=itemBelt(slot=>{press('Digit'+slot);canvas.focus();});
const scrollItem=wheelStep();
const geometry=buildWorld(mapData);
for(const stair of geometry.stairs) {
  ENTRIES[`${stair.id}-upper`]={...stair.upperEntry,title:`${stair.id} · top of stairs`};
  ENTRIES[`${stair.id}-lower`]={...stair.lowerEntry,title:`${stair.id} · bottom of stairs`};
}
let storage;try{storage=window.localStorage;}catch{storage=null;}
// A browser can allow reads but deny writes (including when storage fills).
// In that case Continue must prefer this tab's latest valid checkpoint.
let temporarySave=null;
const checkpoints={
  getItem(key){return temporarySave??storage.getItem(key);},
  setItem(key,value){
    try{storage.setItem(key,value);temporarySave=null;}
    catch{temporarySave=value;}
  }
};
const temporaryNote='Progress is in this tab only. Keep it open to continue.';
const settings=readSettings(storage),audio=new Soundscape();
let started=false,bindings=null;
Object.assign(settings,{volume:.62,resolution:1,reminders:true,motion:!matchMedia('(prefers-reduced-motion: reduce)').matches});
try{
  const prefs=JSON.parse(storage.getItem(SETTINGS_KEY));
  if(Number.isFinite(prefs?.volume))settings.volume=Math.max(0,Math.min(1,prefs.volume));
  if([1,.8,.65].includes(prefs?.resolution))settings.resolution=prefs.resolution;
  settings.reminders=prefs?.reminders!==false;
  if(typeof prefs?.motion==='boolean')settings.motion=prefs.motion;
}catch{}
const duration=r=>Math.floor(r.elapsed/60)+'m '+Math.floor(r.elapsed%60)+'s';
let sim,view,raf=null,last=0,acc=0,mode='menu',settingsReturn='menu',mapReturn='menu';
let active=false,keys=new Set(),saveClock=0,noticeUntil=0,notice='',lookTarget=null;
let recording=null,recordedChunks=[],tourTime=0,tourStage=-1,tourElapsed=0;
let tourFrames=[],tourResolution='',tourReport='';
let beforeTour=null,beforePractice=null,training=false;
const progress=questPanel();
const scenePanels=['setup','practice','travel','celebration','victory','menu','pause','settings','map-panel','classic-panel','tour-panel','tools'];
const initialButtons=['new-game','practice-button','classic','menu-map','menu-travel','tour-button','settings-button'];
initialButtons.forEach(id=>$(id).disabled=true);
function show(panel) {
  scenePanels.forEach(id=>$(id).hidden=id!==panel);
  const playing=panel===null;
  for(const id of ['hud','crosshair','play-help','compass','breadcrumb-status'])$(id).hidden=!playing;
  $('play-help').hidden=!playing||!settings.reminders;
  $('danger').hidden=true;
  $('wound').hidden=$('duel').hidden=true;
  $('hud').classList.remove('fighting');
  if(!playing)setText('prompt','');
  else updateHand();
  if(panel==='pause'||panel==='travel'){
    const r=sim.game.run;
    const hunt=r&&r.hunting&&!sim.game.won&&r.dragons.some(d=>d.state!=='slain');
    $('run-info').textContent=r?(beforePractice?'Practice · ':'')+challenge[r.mode]+' · Seed '+r.seed+' · '+duration(r)+(hunt?' · Chalice Hunt':''):locationName();
    $('pause-reason').textContent=temporarySave?temporaryNote:'';
    progress(sim.game,panel);
    $(panel==='travel'?'jump-yellow':'resume').focus({preventScroll:true});
  }
}
function refreshContinue() {
  const data=sim&&readSave(checkpoints,sim),r=data?.game?.run;
  $('continue-game').hidden=!data;
  $('continue-info').textContent=r?'Seed '+r.seed+' · '+duration(r)+(data.game.won?' · Restored':''):'Review world';
}
function save() {
  if(!sim||!started||beforeTour||beforePractice)return;
  const ok=savePosition(checkpoints,sim);
  if(temporarySave){
    $('status').textContent=temporaryNote;
    return null;
  }
  if($('status').textContent===temporaryNote)$('status').textContent='';
  return ok;
}
function playSettings(){return training?{...settings,breadcrumbs:false}:settings;}
let ceremonyAge=null;
function draw(snap=false) {
  if(view&&sim)view.render(sim,playSettings(),1/60,snap,1,mode==='victory'||mode==='celebration',ceremonyAge);
}
function stopLoop() {if(raf!==null)cancelAnimationFrame(raf);raf=null;acc=0;keys.clear();}
function startLoop() {stopLoop();last=performance.now();raf=requestAnimationFrame(frame);}
function leaveCapture() {mouse.stop();}
function pause(reason='') {
  if(mode==='tour'){endTour();return;}
  if(!active)return;
  active=false;mode='pause';audio.hush();stopLoop();leaveCapture();
  const saved=save();show('pause');
  if(saved===false)$('pause-reason').textContent='Your last valid checkpoint is retained.';
  if(reason)$('pause-reason').textContent=reason;
}
function play() {
  keys.clear();started=true;
  audio.stopVictory();audio.start();audio.volume(settings.volume);
  active=true;mode='play';show(null);canvas.focus();startLoop();
  mouse.start(false,bindings.usingPad);
}
function toMenu(){
  active=false;stopLoop();leaveCapture();audio.hush();save();
  training=false;
  $('walk-to').value='';
  if(beforePractice){
    restoreSave(sim,beforePractice);
    beforePractice=null;
  }
  // A later pagehide on the title screen must not write a practice
  // checkpoint, including when no quest existed before the first visit.
  started=false;
  mode='menu';show('menu');refreshContinue();draw(true);
}
function currentMap(){
  const p=sim.position;
  if(floorOf(p))return p.z<200?'crossing':p.z<342&&p.x<185?'white':'south';
  return p.z<156?'black':p.z<235&&p.x<151?'blueMaze':'blue';
}
function currentObjective(){
  const dest=settings.breadcrumbDestination;
  return objective(sim.game,settings.breadcrumbs&&dest.endsWith('-key')?dest:'quest');
}
function refreshMap(){
  const p=sim.position,c=$('overhead'),target=$('walk-to').value;
  c.usingPad=bindings.usingPad;
  c.walk=walkingMap(sim);
  c.route=target?castleRoute(sim,target,c.walk):null;
  c.breadcrumbPoints=!target&&settings.breadcrumbs?(view.breadcrumbs?.points??[]):[];
  $('atlas-trail').value=settings.breadcrumbs?settings.breadcrumbDestination:'off';
  $('map-place').textContent=c.walk.stair?'Stairs · '+c.walk.stair.id:locationName();
  const facing=compassHeading(sim.yaw).direction;
  const detail=target?'To '+CASTLES[target].name:sim.game.run?bindings.hint(currentObjective()?.label??'Kingdom restored'):'X '+p.x.toFixed(1)+' · Z '+p.z.toFixed(1)+' m';
  const floor=c.walk.stair?'Stairway':floorOf(p)?'Underground':'Surface';
  $('coordinates').textContent=floor+' · Facing '+facing+'   /   '+detail;
  const route=c.route,arrived=route&&route.metres<2;
  const stairs=Object.entries(route?.stairs??{});
  const via=stairs.length===1?' · '+stairs[0][1]+' '+stairs[0][0]:stairs.length?' · via stairs':'';
  $('walk-summary').textContent=!target?'Choose a gate for a route on foot from here. No ladder needed.':
    !route?'No walking route from here. Check for a closed gate or a ladder wall.':
    arrived?'You’re at the entrance.':Math.round(route.metres)+' m on foot'+via+' · No ladder';
  $('fit-route').hidden=!route||arrived;
  $('clear-route').hidden=!target;
  drawOverhead(c,geometry,sim,$('map-view').value);
}
function mapPage(page,fitRoute=false){
  $('map-view').value=page;
  $('overhead').mapView=null;
  $('overhead').fitRoute=fitRoute;
  refreshMap();
}
function openMap(){
  mapReturn=mode;
  if(active)pause();
  stopLoop();mode='map';show('map-panel');
  document.querySelector('.map-card').scrollTop=0;
  document.querySelector('.atlas-controls').scrollTop=0;
  mapPage('local');
}
function closeMap(){
  if(mapReturn==='play'){play();return;}
  if(mapReturn==='menu'){toMenu();return;}
  mode=mapReturn;show(mode);draw();
}
const openGeneral=settingsTabs(settings,persistSettings,()=>bindings.reset());
function openSettings() {
  settingsReturn=mode==='menu'?'menu':'pause';
  if(active)pause();
  mode='settings';show('settings');
  carryHelp();
  openGeneral();
}
const approaches=Object.values(CASTLES).map(c=>({...c,box:geometry.boxes.find(b=>b.id===c.gate)}));
function locationName(){
  const p=sim.position;
  const near=approaches.find(({box:b,back})=>floorOf(p)===b.level&&p.x>=b.x&&p.x<=b.x+b.w&&
    p.z>=b.z+b.d&&p.z<=b.z+back+.6);
  if(near)return near.name+' approach';
  if(p.z<120&&floorOf(p))return 'Black Castle crossing';
  return zoneName(geometry,p);
}
const challenge={story:'Gentle',adventure:'Adventure',brave:'Brave'};
function outcome(){
  const r=sim.game.run;
  active=false;stopLoop();leaveCapture();save();
  const best=recordFinish(storage,r);
  $('replay').hidden=!r;
  $('record').textContent=r?.assisted?'Practice run · Review tools used':best?
    (best.first?'First finish':best.improved?'New best time':'Best time')+' · '+duration({elapsed:best.time})+' on '+challenge[r.mode]:'';
  const slain=r?.dragons.filter(d=>d.state==='slain').length;
  $('score').textContent=r?'Seed '+r.seed+' · '+duration(r)+' · '+slain+' of 3 dragons defeated · '+r.captures+(r.captures===1?' capture':' captures'):'The quest is complete.';
  $('extra').textContent=!r?'Choose a new journey to explore a shuffled kingdom.':r.discovered?'You found the hidden dedication, too.':'A tiny glimmer waits beyond a low wall in Black Castle. The eastern seal holds one last secret.';
  celebrate();
}
// Replays are presentation only. Keep the finish time and record from the
// original placement, even when returning from a cancelled seed setup.
function celebrate(){
  stopLoop();mode='celebration';show(mode);canvas.focus();
  ceremonyAge=settings.motion?0:3.4;$('acclaim').style.opacity='0';
  draw(true);
  audio.start();audio.volume(settings.volume);audio.victory();
  const start=performance.now();
  const animate=now=>{
    if(mode!=='celebration')return;
    const age=Math.max(0,(now-start)/1000);
    if(age>=CEREMONY_SECONDS){results();return;}
    $('acclaim').style.opacity=ceremonyFrame(age,settings.motion).message;
    if(settings.motion){ceremonyAge=age;draw(true);}
    raf=requestAnimationFrame(animate);
  };
  raf=requestAnimationFrame(animate);
}
function results(){
  if(mode!=='celebration')return;
  stopLoop();audio.stopVictory();ceremonyAge=null;
  mode='victory';show(mode);draw(true);$('explore').focus();
}
$('skip-ceremony').onclick=results;
$('encore').onclick=celebrate;
function setText(id,text){
  const el=$(id);
  if(el.textContent!==text)el.textContent=text;
}
function bearing(target){
  const p=sim.position,delta=Math.atan2(p.x-target.x,p.z-target.z)-sim.yaw;
  return Math.cos(delta)>.72?'ahead':Math.cos(delta)<-.72?'behind you':Math.sin(delta)>0?'to your left':'to your right';
}
function updateHand(){
  const {held,climb}=sim.game;
  belt(sim.game,bindings,settings.reminders);
  setText('inventory',held?(climb?'Secured · ':'Carrying · ')+ITEM_DEFS[held.id].name:'Hand empty');
  const hide=!held||!!climb||!!sim.game.run?.caught;
  if($('drop-item').hidden!==hide)$('drop-item').hidden=hide;
}
function duelHint(d,den){
  const state=d.state,armed=sim.game.held?.id==='sword',p=sim.position;
  const close=armed&&inReach(sim,d,den),safe=Math.hypot(d.x-p.x,d.z-p.z)>STOMP_RADIUS;
  if(state==='rear'){
    if(safe)return 'Stomp · Stay clear';
    return d.time<.43?'Stomp · Space to jump now':'Stomp · Back away or prepare to jump';
  }
  if(state==='windup'||state==='bite'){
    if(close&&canParry(d)&&!sim.game.run.thrust)return 'Bite · F to parry now';
    if(d.impact==='guard'&&d.flash>0)return 'Blocked · Sidestep now';
    return 'Bite · Sidestep the jaws';
  }
  if(sim.game.run.hurt>.46)return 'Hit · Retreat to recover';
  if(state==='exposed'){
    if(!armed)return 'Dodged · Run past now';
    if(d.time<CONTACT)return 'Get ready to dodge';
    return close?'F to counter · Double damage':'Opening · Close in for a counter';
  }
  if(d.flash>0&&state==='recoil')return {counter:'Counter · Double damage',strike:'Hit · Watch for a reply',parry:'Parried · Bite interrupted'}[d.impact]??'Hit';
  if(!armed)return sim.game.has('sword')?'Sword · Slot '+sim.game.items.sword.slot:'Dodge and run past';
  if(d.flash>0&&d.impact==='guard')return 'Blocked · Dodge first';
  if(state==='stomp')return 'Stomp · Get ready to counter';
  if(opening(d)==='guard')return 'Guard up · Watch for an opening';
  return close?'F to slash':'Face the dragon and close in';
}
function updateDuel(r,i){
  const active=i>=0&&!r.caught,duel=$('duel'),wound=$('wound');
  wound.hidden=!r?.hurt||r.hurt<.42||!!r.caught;
  if(!wound.hidden)wound.style.opacity=(r.hurt-.42)/.58;
  $('hud').classList.toggle('fighting',active);
  duel.hidden=!active&&(!r||r.caught>0||r.health===hearts(r.mode));
  if(duel.hidden)return;
  const max=hearts(r.mode);
  setText('hearts','♥'.repeat(r.health)+'♡'.repeat(max-r.health));
  $('hearts').setAttribute('aria-label',r.health+' of '+max+' hearts');
  if(!active){
    duel.dataset.phase='rest';setText('warden',recoveryLabel(sim.game));setText('tactic','');
    $('scales').hidden=true;return;
  }
  const d=r.dragons[i],den=DENS[i],total=dragonHealth(den,r.mode);
  const tell=d.state==='windup'||d.state==='rear';
  const phase=tell?'warning':d.state==='exposed'&&d.time>=CONTACT?'opening':r.hurt>.46?'hurt':'ready';
  if(duel.dataset.phase!==phase)duel.dataset.phase=phase;
  setText('warden',den.name+' '+bearing(d));
  $('scales').hidden=false;
  setText('scales','◆'.repeat(d.health)+'◇'.repeat(total-d.health));
  $('scales').setAttribute('aria-label',den.name+' has '+d.health+' of '+total+' health');
  setText('tactic',bindings.hint(duelHint(d,den)));
  const beat=tell?1-d.time/d.duration:phase==='opening'?(d.time-CONTACT)/(d.duration-CONTACT):0;
  $('beat').style.transform='scaleX('+beat+')';
}
function updateAim(now) {
  const heading=compassHeading(sim.yaw);
  $('compass-needle').style.transform=`rotate(${heading.needleRotation}deg)`;
  setText('compass-heading',heading.direction);
  $('compass').setAttribute('aria-label',`Heading ${heading.direction}, ${heading.degrees} degrees. North is at the top; red arrow shows your heading.`);
  $('breadcrumb-status').hidden=!settings.breadcrumbs||training;
  if(!$('breadcrumb-status').hidden)setText('breadcrumb-status',bindings.hint(view.breadcrumbs.guidance(settings.breadcrumbDestination)));
  const direction=view.direction();lookTarget=sim.game.target(view.camera.position,direction);
  updateHand();
  const g=sim.game,r=g.run,goal=r?currentObjective():null;
  setText('objective',training?'Dragon practice':bindings.hint(r?(goal?.label??'Kingdom restored'):(g.won?'The chalice is home':'Return the chalice to Yellow')));
  const danger=$('danger');
  const i=g.won?-1:r?.dragons.findIndex(fighting)??-1;
  updateDuel(r,i);
  let warning='',stateName='';
  if(r?.caught){stateName='caught';warning=training?'Caught! Ready for another try?':localRecovery(g)?'Caught! Recovering nearby…':'Caught! Returning to Yellow…';}
  else if(r?.bat.state==='swoop'||r?.bat.state==='carry'){
    stateName='bat';
    warning='Bat '+bearing(r.bat)+bindings.hint(r.bat.state==='swoop'?' · F to scare it away':' · Chase it for an early drop');
  }else if(r?.dropTime>0&&r.lastDrop&&g.items[r.lastDrop]?.state==='loose'){
    const drop=g.items[r.lastDrop].position,p=sim.position,metres=Math.round(Math.hypot(p.x-drop.x,p.z-drop.z));
    if(metres<19&&Math.abs(p.y-drop.y)<1.2){
      stateName='bat';
      warning=ITEM_DEFS[r.lastDrop].name+' '+bearing(drop)+' · '+metres+' m · Violet sparks';
    }
  }
  if(danger.hidden!==!warning)danger.hidden=!warning;
  if(danger.dataset.state!==stateName)danger.dataset.state=stateName;
  setText('danger',warning);
  const hint=lookTarget?.box?.kind==='F'?'':lookTarget?.label;
  setText('prompt',bindings.hint(now>noticeUntil?hint??'':notice));
}
function announce(message,persist=true){
  notice=message;
  setText('prompt',bindings.hint(message));noticeUntil=performance.now()+2650;
  if(persist)save();
}
function interact(){
  const g=sim.game,wasWon=g.won,held=g.held,gate=Object.values(g.gates).filter(Boolean).length;
  // A mouse movement and a click can arrive between the same two frames.
  view.camera.rotation.set(sim.pitch,sim.yaw,0,'YXZ');
  const text=g.use(g.target(view.camera.position,view.direction()));
  if(!wasWon&&g.won){outcome();return;}
  if(Object.values(g.gates).filter(Boolean).length>gate)audio.play('gate');
  else if(held!==g.held)audio.play('pickup');
  announce(text);
}
function frame(now) {
  raf=null;if(!active)return;
  const rawElapsed=(now-last)/1000,elapsed=Math.min(rawElapsed,0.1);last=now;acc+=elapsed;
  if(mode==='tour'&&tourTime>1)tourFrames.push(rawElapsed*1000);
  const pad=mode==='play'?bindings.poll(mode):{};
  if(!active)return;
  if(bindings.usingPad||sim.game.run?.caught)mouse.reset();
  else if(mode==='play')mouse.edgeTurn(now,elapsed);
  while(acc>=STEP) {
    if(mode==='tour')tourStep();
    else {
      const turn=(keys.has('ArrowLeft')?1:0)-(keys.has('ArrowRight')?1:0);
      const tilt=(keys.has('ArrowUp')?1:0)-(keys.has('ArrowDown')?1:0);
      if(!sim.game.run?.caught){
        rotateView(sim,turn*1.66*STEP,tilt*STEP);
        stickLook(sim,pad,settings,STEP);
      }
      sim.game.magnet.view={fov:settings.fov,aspect:canvas.clientWidth/canvas.clientHeight};
      sim.step({forward:keys.has('KeyW')||Math.max(0,pad.forward||0),back:keys.has('KeyS')||Math.max(0,-pad.forward||0),left:keys.has('KeyA')||Math.max(0,-pad.side||0),right:keys.has('KeyD')||Math.max(0,pad.side||0),run:pad.run||keys.has('ShiftLeft')||keys.has('ShiftRight'),jump:keys.delete('Space')});
    }
    acc-=STEP;saveClock+=STEP;
    if(saveClock>3&&mode==='play'){save();saveClock=0;}
    if(!active)break;
  }
  if(!active)return;
  view.render(sim,mode==='tour'?tourSettings:playSettings(),elapsed,false,acc/STEP);setText('location',locationName());
  if(mode==='play'){
    for(const e of sim.game.events.splice(0)){
      audio.play(e.sound,sim,e.source);if(e.text)announce(e.text,false);
      if(training&&e.sound==='return'){pause();openPractice();return;}
      if(['return','slain','hurt','hit','counter','parry','drop','secret','star','starlight'].includes(e.sound))save();
    }
    audio.step(sim);updateAim(now);
  }
  if(active)raf=requestAnimationFrame(frame);
}
// One set of focus-scoped listeners; Classic lives in its own disposable iframe.
function press(code){
  if(mode==='classic')return;
  if(mode==='celebration'){
    if(code==='Escape')results();
    return;
  }
  if(code==='Escape'){
    if(active)pause();
    else if(mode==='map')closeMap();
    else if(mode==='tools')$('tools-back').click();
    else if(mode==='settings'&&$('control-layout').open)$('show-layout').click();
    else if(mode==='settings')$('settings-back').click();
    else if(mode==='setup')$('setup-back').click();
    else if(mode==='practice')$('practice-back').click();
    else if(mode==='travel')$('travel-back').click();
    else if(mode==='pause')play();
    return;
  }
  if(code==='KeyM'&&mode==='menu'){$('menu-map').click();return;}
  if(code==='KeyM'&&['play','pause','map'].includes(mode)){mode==='map'?closeMap():openMap();return;}
  if(code==='KeyG'&&mode==='tools'){play();return;}
  if(code==='KeyG'&&['play','pause','map'].includes(mode)){openTools();return;}
  if(!active||mode==='tour'||sim.game.run?.caught)return;
  const slot=/^(?:Digit|Numpad)([1-4])$/.exec(code);
  if(slot||code==='PreviousItem'||code==='NextItem'){
    const g=sim.game;
    if(slot?g.selectSlot(Number(slot[1])):g.cycleSlot(code==='NextItem'?1:-1)){
      noticeUntil=0;updateHand();save();
    }
    return;
  }
  if(code==='Space'){keys.add('Space');if(sim.grounded)audio.play('hop');}
  if(code==='KeyL'){settings.lantern=!settings.lantern;$('lantern').checked=settings.lantern;audio.play('lantern');persistSettings();}
  if(code==='KeyB'){settings.breadcrumbs=!settings.breadcrumbs;$('breadcrumbs').checked=settings.breadcrumbs;persistSettings();}
  if(code==='KeyF')sim.game.strike();
  if(code==='KeyE')interact();
  if(code==='KeyQ'||code==='KeyR'){
    const old=sim.game.held;
    announce(code==='KeyR'?sim.game.recover():sim.game.drop());
    if(old!==sim.game.held)audio.play(code==='KeyR'?'pickup':'drop');
  }
}
const toggleFullscreen=fullscreen();
document.addEventListener('wheel',ev=>{
  if(!active||mode!=='play'||ev.ctrlKey||ev.metaKey||ev.altKey||!ev.deltaY)return;
  ev.preventDefault();
  const step=scrollItem(ev);
  if(step){bindings.keyboard();press(step>0?'NextItem':'PreviousItem');}
},{passive:false});
document.addEventListener('keydown',ev=>{
  if(!bindings||ev.altKey||ev.ctrlKey||ev.metaKey)return;
  bindings.keyboard();
  if(ev.code==='F10'){
    ev.preventDefault();
    if(!ev.repeat)toggleFullscreen();
    return;
  }
  if(mode==='settings'&&bindings.remap(ev))return;
  const code=bindings.code(ev.code);
  if(code==='Enter'&&mode==='setup'&&ev.target.id==='seed'){$('begin').click();ev.preventDefault();return;}
  if(code!=='Escape'&&mode!=='map'&&['INPUT','SELECT'].includes(ev.target.tagName))return;
  if(active||mode==='map'&&code==='KeyM')ev.preventDefault();
  if(!ev.repeat)press(code);
  if(active&&mode==='play'&&code!=='Space')keys.add(code);
});
document.addEventListener('keyup',ev=>{if(bindings&&bindings.code(ev.code)!=='Space')keys.delete(bindings.code(ev.code));});
// Wait for a real click before changing the menu layout. On pointerdown,
// showing the keyboard options can move the target out from under the mouse.
// Controller navigation also calls click() but generates an untrusted event.
document.addEventListener('click',ev=>{if(ev.isTrusted)bindings?.keyboard();},true);
const mouse=mouseControls(canvas,{
  playing:()=>active&&mode==='play',
  look(dx,dy){
    if(sim.game.run?.caught)return;
    if(bindings.usingPad&&Math.hypot(dx,dy)<2)return;
    bindings.keyboard();
    mouseLook(sim,dx,dy,settings);
  },
  press(code){bindings.keyboard();press(code);},
  pause,
});
$('drop-item').onclick=()=>{
  if(!active||mode!=='play')return;
  press('KeyQ');canvas.focus();
};
window.addEventListener('blur',()=>pause());
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
window.addEventListener('resize',()=>{if(!active)draw();if(mode==='map')drawOverhead($('overhead'),geometry,sim,$('map-view').value);});
window.addEventListener('pagehide',()=>{if(sim)save();stopLoop();});
canvas.addEventListener('webglcontextlost',ev=>{ev.preventDefault();pause('Graphics context lost. Reload to resume from saved safe footing.');});
canvas.addEventListener('webglcontextrestored',()=>{draw();});
$('new-game').onclick=()=>{
  mode='setup';show('setup');$('seed').value=randomSeed();
  setText('carry-rule',settings.multiCarry?'Carry four items. Switch with '+(bindings.usingPad?'D-pad left or right.':'1–4 or the mouse wheel.'):'Carry one item. Each pickup drops your previous item nearby.');
  $('setup-note').textContent=readSave(checkpoints,sim)?'Starting replaces your current save. Keep this random seed or enter your own.':!storage?temporaryNote:'Each seed changes the quest, dragons and bat. Enter a previous seed to replay it.';
  $('begin').focus();
};
let replaying=false;
$('replay').onclick=()=>{
  const r=sim.game.run;
  if(!r)return;
  stopLoop();audio.hush();$('new-game').click();replaying=true;
  $('seed').value=r.seed;$('difficulty').value=r.mode;
  $('setup-note').textContent='Replay this journey or change the seed. Starting replaces your completed journey.';
};
$('setup-back').onclick=()=>{
  mode=replaying?'victory':'menu';replaying=false;show(mode);draw(true);
  if(mode==='victory')$('explore').focus();
};
$('begin').onclick=()=>{
  const seed=$('seed').value.trim()||randomSeed(),previous=sim.game.run;
  const version=replaying&&previous?.seed===seed?previous.version:undefined;
  try{sim.game.newAdventure(seed,$('difficulty').value,version);}
  catch(error){$('setup-note').textContent=error.message;return;}
  beforePractice=null;replaying=false;started=true;$('walk-to').value='';settings.breadcrumbDestination='quest';settings.breadcrumbs=$('guide').checked;
  $('breadcrumbs').checked=settings.breadcrumbs;$('breadcrumb-destination').value='quest';
  persistSettings();noticeUntil=0;save();draw(true);play();audio.play('embark');
};
$('continue-game').onclick=()=>{
  const s=readSave(checkpoints,sim);
  if(s&&restoreSave(sim,s)){draw(true);play();}
  else $('status').textContent='This checkpoint could not be restored. Start a new adventure to replace it.';
};
$('explore').onclick=play;
$('finish').onclick=toMenu;
$('resume').onclick=play;
$('pause-button').onclick=()=>pause();$('main-menu').onclick=toMenu;
// A real quest can be tried out freely in a disposable practice session.
// Its autosave is never replaced by a jump or by retrieving a seated key.
function checkpoint(){
  return {version:geometry.version,player:sim.game.climb?.safe??(sim.grounded?{...sim.position,yaw:sim.yaw,pitch:sim.pitch}:sim.safePosition),game:sim.game.snapshot()};
}
function beginPractice(backup,protectReview=false){
  if(beforePractice||!sim.game.run&&!protectReview)return;
  beforePractice=backup;
  if(sim.game.run)sim.game.run.assisted=true;
}
function openPractice(){
  mode='practice';show(mode);
  $('practice-back').textContent=training?'Main menu':'Back';
  $('fight').focus();
}
for(const option of $('difficulty').options)$('practice-mode').add(option.cloneNode(true));
$('practice-button').onclick=openPractice;
$('practice-back').onclick=toMenu;
$('fight').onclick=()=>{
  beginPractice(checkpoint(),true);training=true;
  const den=DENS[Number($('opponent').value)];
  sim.game.newAdventure('1',$('practice-mode').value);
  sim.teleport({x:den.x+7.5,y:den.y+.03,z:den.z,yaw:Math.PI/2,pitch:0});
  sim.game.giveItem('sword');
  Object.assign(sim.game.run,{grace:0,assisted:true});
  noticeUntil=0;view.eyeY=null;draw(true);play();
};
$('menu-travel').onclick=()=>{mode='travel';show(mode);};
$('travel-back').onclick=()=>{mode='menu';show(mode);$('menu-travel').focus();};
for(const [id,castle] of Object.entries(CASTLES)){
  $('jump-'+id).onclick=()=>{
    const backup=checkpoint();
    if(!visitCastle(sim,id)){
      $('jump-note').textContent='The approach is blocked. Choose another castle.';
      return;
    }
    beginPractice(backup,true);
    $('walk-to').value='';
    bindings.reset();noticeUntil=0;
    view.eyeY=null;draw(true);
    play();
    announce('Practice · '+castle.name+' entrance',false);
  };
}
let toolsReturn='pause';
const picker=itemPicker(id=>{
  const backup=checkpoint(),old=sim.game.held;
  const result=sim.game.giveItem(id);
  if(sim.game.held!==old){
    beginPractice(backup,true);
    draw(true);
  }
  return result;
});
function openTools(){
  toolsReturn=mode==='map'?'map':'pause';
  if(active)pause();
  stopLoop();mode='tools';show('tools');
  picker.open(sim.game);
}
$('pause-tools').onclick=openTools;$('map-tools').onclick=openTools;
$('tools-back').onclick=()=>{
  mode=toolsReturn;
  show(mode==='map'?'map-panel':'pause');
  if(mode==='map')refreshMap();
  $(mode+'-tools').focus();
};
$('tools-resume').onclick=play;
$('menu-map').onclick=openMap;$('pause-map').onclick=openMap;$('map-back').onclick=closeMap;
$('settings-button').onclick=openSettings;$('pause-settings').onclick=openSettings;
$('control-layout').ontoggle=()=>{bindings.reset();};
$('settings-back').onclick=()=>{mode=settingsReturn;bindings.reset();show(mode);draw();};

// The 3D loop stops in menus. Keep controller navigation and release
// detection running there, including on the very first title screen.
setInterval(()=>{
  if(mode==='play'||!bindings)return;
  const pad=bindings.poll(mode);
  if(mode==='map'){
    const map=$('overhead'),cam=map.mapCamera;
    if(map.usingPad!==bindings.usingPad)refreshMap();
    if((pad.yaw||pad.pitch)&&map.mapScale){
      cam.x-=pad.yaw*16/map.mapScale;
      cam.z-=pad.pitch*16/map.mapScale;
      map.redrawMap();
    }
  }
},32);
$('show-controls').checked=settings.reminders;
$('show-controls').onchange=()=>{settings.reminders=$('show-controls').checked;persistSettings();};
$('resolution').value=String(settings.resolution).replace(/^0\./,'.');
$('resolution').onchange=()=>{settings.resolution=Number($('resolution').value);persistSettings();};
$('volume').value=settings.volume;$('volume-value').textContent=Math.round(settings.volume*100)+'%';
$('volume').oninput=()=>{
  settings.volume=Number($('volume').value);$('volume-value').textContent=Math.round(settings.volume*100)+'%';
  audio.volume(settings.volume);persistSettings();
};
function persistSettings(){try{storage.setItem(SETTINGS_KEY,JSON.stringify(settings));}catch{}draw();}
function carryHelp(){
  const extra=Object.values(sim.game.items).some(i=>i.state==='packed');
  setText('carry-help',settings.multiCarry?
    'Switch with 1–4, the wheel or D-pad ← →. When full, a pickup replaces the selected item.':
    'One item at a time. Pickups drop the selected item.'+(extra?' Existing extras stay until used or dropped.':''));
}
$('multiCarry').checked=settings.multiCarry;
$('multiCarry').onchange=()=>{
  sim.game.multiCarry=settings.multiCarry=$('multiCarry').checked;
  carryHelp();persistSettings();
};
for(const [id,unit] of Object.entries({sensitivity:'×',stickSpeed:'°/s',fov:'°'})) {
  const slider=$(id);
  const showValue=()=>setText(id+'-value',(id==='sensitivity'?settings[id].toFixed(1):settings[id])+unit);
  slider.value=settings[id];showValue();
  slider.oninput=()=>{settings[id]=Number(slider.value);showValue();persistSettings();};
}
for(const [id,label] of Object.entries(BREADCRUMB_TARGETS))$('breadcrumb-destination').add(new Option(label,id));
$('breadcrumb-destination').value=settings.breadcrumbDestination;$('breadcrumb-destination').onchange=()=>{settings.breadcrumbDestination=$('breadcrumb-destination').value;persistSettings();};
bindings=controls(storage,press,()=>pause('Controller disconnected. Reconnect and press a button, or resume with the keyboard and mouse.'));
for(const id of ['invert','lantern','breadcrumbs','motion','castleSigns','shortTrail']){$(id).checked=settings[id];$(id).onchange=()=>{settings[id]=$(id).checked;persistSettings();};}
for(const [id,v] of Object.entries(MAP_VIEWS))$('map-view').add(new Option(v.title,id));
for(const [id,c] of Object.entries(CASTLES))$('walk-to').add(new Option(c.name,id));
$('walk-to').onchange=()=>mapPage('local');
$('clear-route').onclick=()=>{
  $('walk-to').value='';
  if($('overhead').fitRoute)mapPage('local');else refreshMap();
  $('walk-to').focus();
};
$('fit-route').onclick=()=>mapPage('local',true);
$('atlas-trail').add(new Option('Off','off'));
for(const [id,label] of Object.entries(BREADCRUMB_TARGETS))$('atlas-trail').add(new Option(label,id));
$('atlas-trail').onchange=()=>{
  const dest=$('atlas-trail').value;
  settings.breadcrumbs=dest!=='off';
  if(settings.breadcrumbs)settings.breadcrumbDestination=dest;
  $('breadcrumbs').checked=settings.breadcrumbs;
  $('breadcrumb-destination').value=settings.breadcrumbDestination;
  $('walk-to').value='';
  persistSettings();
  if($('overhead').fitRoute)mapPage('local');else refreshMap();
};
$('locate').onclick=()=>mapPage('local');
$('fit-area').onclick=()=>mapPage(currentMap());
$('zoom-in').onclick=()=>$('overhead').zoomMap(1.5);
$('zoom-out').onclick=()=>$('overhead').zoomMap(1/1.5);
$('map-view').onchange=()=>mapPage($('map-view').value);
$('visit').onclick=()=>{
  const entry=ENTRIES[$('entry').value];
  beginPractice(checkpoint());
  sim.teleport(entry);draw(true);save();mode='pause';show('pause');
  if(!sim.game.run)$('run-info').textContent=entry.title;
};
$('classic').onclick=()=>{
  active=false;stopLoop();leaveCapture();save();mode='classic';show('classic-panel');
  const iframe=document.createElement('iframe');iframe.src=`${import.meta.env.BASE_URL}debug.html`;iframe.title='Classic Adventure original engine';$('classic-host').replaceChildren(iframe);iframe.onload=()=>{
    const style=iframe.contentDocument.createElement('style');style.textContent='canvas{max-width:calc(100vw - 40px);height:auto}';iframe.contentDocument.head.append(style);iframe.contentWindow.focus();
  };
};
$('classic-back').onclick=()=>{$('classic-host').replaceChildren();toMenu();};

// The tour has its own world and controls. A mid-climb save, a player's
// inventory and their lighting preferences survive even an interrupted tour.
let tourSettings,tourSim;
const tour=[
  {start:[171.5,.03,247.5,0,.06],seconds:4,label:'Yellow Castle · Bring the chalice back to the sun.'},
  {start:[130.5,.03,243.5,0,.09],seconds:3.5,item:'ladder',label:'Blue maze · A ladder can take you over the low walls.'},
  {start:[208.5,.03,257.5,Math.PI,-.32],seconds:4,label:'Eastern stairs · Carry your light underground.'},
  {start:[258,-5.17,335,0,-.12],seconds:3.1,walk:2.3,label:'Purple room · Find three stars to brighten the lantern.'},
  {start:[163.5,-5.17,337,0,.075],seconds:3,walk:1.07,label:'White Castle · Beyond this arch lies a second maze.'},
  {start:[90.5,.03,161,0,.12],seconds:3.5,walk:3.2,item:'black-key',label:'Black Castle · Each gate needs its own key.'},
  {start:[90.5,.03,135.5,0,-.06],seconds:3,walk:1.4,item:'sword',strike:1.57,label:'Rhindle · Parry just before the bite, or dodge to the side.'},
  {start:[171.5,.03,205,0,-.08],seconds:3.6,walk:1.7,item:'chalice',label:'The sun altar · One free hand. One last journey home.'},
];
function startTour() {
  if(beforeTour||!tourSim)return;
  beforeTour=sim;sim=tourSim;
  tourSettings={...settings,breadcrumbs:false,lantern:true};
  audio.start();audio.volume(settings.volume);audio.play('embark');
  stopLoop();leaveCapture();tourTime=0;tourStage=-1;tourElapsed=0;tourFrames=[];tourResolution=`${canvas.width} × ${canvas.height}`;active=true;mode='tour';show('tour-panel');startLoop();
}
function tourStep() {
  if(tourStage<0){tourStage=0;enterTourStage();}
  const stage=tour[tourStage];
  if(stage.strike&&tourElapsed<stage.strike&&tourElapsed+STEP>=stage.strike)sim.game.strike();
  sim.step({forward:tourElapsed<(stage.walk??stage.seconds)});
  for(const e of sim.game.events.splice(0))audio.play(e.sound,sim,e.source);
  audio.step(sim);tourTime+=STEP;tourElapsed+=STEP;
  if(tourElapsed>=stage.seconds){tourStage++;tourElapsed=0;if(tourStage>=tour.length){endTour();return;}enterTourStage();}
}
function enterTourStage(){
  const stage=tour[tourStage],[x,y,z,yaw,pitch]=stage.start;
  sim.game.newAdventure(1);
  sim.teleport({x,y,z,yaw,pitch});
  sim.game.run.grace=stage.strike?0:8;
  if(stage.item)sim.game.giveItem(stage.item);
  view.eyeY=null;
  $('tour-label').textContent=stage.label;
}
function endTour(){
  if(!beforeTour)return;
  active=false;stopLoop();audio.hush();
  sim=beforeTour;beforeTour=null;audio.distance=sim.distance;audio.next=0;audio.flap=0;
  mode='menu';show('menu');draw(true);
  const sorted=[...tourFrames].sort((a,b)=>a-b),median=sorted[Math.floor(sorted.length*.5)],p95=sorted[Math.floor(sorted.length*.95)];
  tourReport=sorted.length?`${tourTime.toFixed(1)} s review · ${(1000/median).toFixed(0)} median fps · ${p95.toFixed(1)} ms p95 · ${tourResolution} render pixels`:'';
  $('status').textContent=tourReport;if(recording&&recording.state!=='inactive')recording.stop();}
$('tour-button').onclick=startTour;$('tour-stop').onclick=endTour;
if(import.meta.env.DEV) {
  const recordButton=document.createElement('button');recordButton.id='record-tour';recordButton.className='text-button';recordButton.textContent='Record walk';recordButton.disabled=true;$('tour-button').parentElement.append(recordButton);
  recordButton.onclick=()=>{
    if(!canvas.captureStream||!window.MediaRecorder){$('status').textContent='Recording is unavailable in this browser.';return;}
    recordedChunks=[];const stream=canvas.captureStream(30);recording=new MediaRecorder(stream,{mimeType:'video/webm',videoBitsPerSecond:2500000});
    recording.ondataavailable=e=>{if(e.data.size)recordedChunks.push(e.data);};
    recording.onstop=async()=>{stream.getTracks().forEach(t=>t.stop());try{const response=await fetch('/__review-recording',{method:'POST',headers:{'Content-Type':'video/webm'},body:new Blob(recordedChunks,{type:'video/webm'})});if(!response.ok)throw new Error();$('status').textContent=`Walk recording saved. ${tourReport}`;}catch{$('status').textContent='Recording could not be saved. Try the guided walk again.';}recordedChunks=[];recording=null;};
    recording.start(1000);startTour();
  };
}
async function boot() {
  try {
    sim=await createSimulation(geometry);view=new GameRenderer(canvas,geometry,settings);
    sim.game.multiCarry=settings.multiCarry;
    sim.game.gameplay=settings.gameplay;
    const prior=readSave(checkpoints,sim);if(prior)restoreSave(sim,prior);
    accessFor(sim);await view.ready;draw(true);refreshContinue();
    for(const r of geometry.rooms) {
      const y=geometry.levels[r.level]+.03,candidates=[];
      for(let x=r.x+1;x<r.x+r.w-1;x++)for(let z=r.y+1;z<r.y+r.h-1;z++){
        const p={x:x+.5,y,z:z+.5,yaw:0,pitch:0};if(sim.canRestore(p))candidates.push(p);
      }
      candidates.sort((a,b)=>Math.hypot(a.x-r.x-r.w/2,a.z-r.y-r.h/2)-Math.hypot(b.x-r.x-r.w/2,b.z-r.y-r.h/2));
      if(candidates.length)ENTRIES[r.id]={...candidates[0],title:`${r.id} · ${r.title}`};
    }
    ENTRIES.pedestal={title:'Chalice pedestal · Yellow Castle',x:171.5,y:.03,z:198.5,yaw:0,pitch:-.39};
    const groups=new Map(['Above ground · blue maze & yellow castle','Lower region · gold labyrinth','Lower region · adjoining rooms','White castle · interior','Black castle · interior & crossing','Stairways · top & bottom','Testing · movement & items'].map(label=>[label,[]]));
    for(const [id,entry] of Object.entries(ENTRIES)){
      const room=geometry.rooms.find(r=>r.id===id);
      const label=id.startsWith('ST-')?'Stairways · top & bottom':room?.group==='dark'?'Lower region · gold labyrinth':['GREEN','MAG','PURPLE','EAST','ORANGE','WG'].includes(id)?'Lower region · adjoining rooms':room?.group==='white'?'White castle · interior':room?.group==='black'||(room?.level===1&&room.y<200)?'Black castle · interior & crossing':room&&room.level===0?'Above ground · blue maze & yellow castle':'Testing · movement & items';
      groups.get(label).push([id,entry]);
    }
    for(const [label,entries] of groups){
      if(!entries.length)continue;const group=document.createElement('optgroup');group.label=label;
      entries.sort((a,b)=>a[1].title.localeCompare(b[1].title,undefined,{numeric:true}));
      for(const [id,entry] of entries)group.append(new Option(entry.title,id));$('entry').append(group);
    }
    $('entry').value='approach';
    initialButtons.forEach(id=>$(id).disabled=id==='tour-button');$('status').textContent='';
    createSimulation(geometry).then(t=>{
      tourSim=t;$('tour-button').disabled=false;
      if($('record-tour'))$('record-tour').disabled=false;
    }).catch(()=>{$('tour-button').hidden=true;});
    try{if(!prior&&storage.getItem(SAVE_KEY))$('status').textContent='The saved journey is incompatible. Start a new game to replace it.';}
    catch{$('status').textContent='Storage is unavailable. Keep this tab open to retain your progress.';}
    // A link to a layout is an invitation. Never replace the current save
    // until the player explicitly starts, including on browser reload.
    const link=new URL(location.href),seed=link.searchParams.get('seed')?.trim().slice(0,40);
    if(link.searchParams.get('practice')==='dragons'){
      openPractice();
    }else if(seed){
      $('new-game').click();
      $('seed').value=seed;
      link.searchParams.delete('seed');
      history.replaceState(history.state,'',link);
    }
  } catch(e) {
    console.error(e);$('status').textContent=`The 3D preview could not start. A desktop browser with WebGL 2 is required. ${e.message}`;
    // Classic remains usable even if the GPU or WebAssembly cannot start.
    $('classic').disabled=false;
  }
}
boot();
