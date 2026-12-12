import './style.css';
import mapData from '../documentation/deliverables/adventure-map.json';
import { buildWorld, ENTRIES } from './modern/world.js';
import { createSimulation, STEP } from './modern/simulation.js';
import { GameRenderer } from './modern/renderer.js';
import { drawOverhead, MAP_VIEWS } from './modern/overhead.js';
import { readSettings, readSave, savePosition, restoreSave, SETTINGS_KEY } from './modern/storage.js';
import { ITEM_DEFS } from './modern/interactions.js';
import { compassHeading } from './modern/compass.js';
import { BREADCRUMB_TARGETS } from './modern/breadcrumbs.js';

const $=id=>document.getElementById(id),canvas=$('world');
const geometry=buildWorld(mapData);
for(const stair of geometry.stairs) {
  ENTRIES[`${stair.id}-upper`]={...stair.upperEntry,title:`${stair.id} · top of stairs`};
  ENTRIES[`${stair.id}-lower`]={...stair.lowerEntry,title:`${stair.id} · bottom of stairs`};
}
let storage;try{storage=window.localStorage;}catch{storage=null;}
const settings=readSettings(storage);
let sim,view,raf=null,last=0,acc=0,mode='menu',settingsReturn='menu',mapReturn='menu';
let active=false,keyboardLook=false,keys=new Set(),saveClock=0,noticeUntil=0,lookTarget=null;
let recording=null,recordedChunks=[],tourTime=0,tourStage=-1,tourElapsed=0;
let tourFrames=[],tourResolution='',tourReport='';
let beforeTour=null;
const scenePanels=['menu','pause','settings','map-panel','classic-panel','tour-panel','tools'];
const initialButtons=['new-game','classic','menu-map','tour-button','settings-button'];
initialButtons.forEach(id=>$(id).disabled=true);
function show(panel) {
  scenePanels.forEach(id=>$(id).hidden=id!==panel);
  const playing=panel===null;
  for(const id of ['hud','crosshair','play-help','compass','breadcrumb-status'])$(id).hidden=!playing;
  if(!playing)$('prompt').textContent='';
}
function refreshContinue() {$('continue-game').hidden=!sim||!readSave(storage,sim);}
function save() {
  if(!sim)return;
  try {const saved=savePosition(storage,sim);refreshContinue();return saved;}
  catch {$('status').textContent='Browser storage is unavailable. Exploration works, but this visit cannot be saved.';return null;}
}
function draw(snap=false) {if(view&&sim)view.render(sim,settings,1/60,snap);}
function stopLoop() {if(raf!==null)cancelAnimationFrame(raf);raf=null;acc=0;keys.clear();}
function startLoop() {stopLoop();last=performance.now();raf=requestAnimationFrame(frame);}
function leaveCapture() {if(document.pointerLockElement===canvas)document.exitPointerLock();}
function pause(reason='Progress saved. An interrupted climb resumes at its starting foot.') {
  if(mode==='tour'){endTour();return;}
  if(!active)return;
  active=false;mode='pause';stopLoop();leaveCapture();const saved=save();show('pause');$('pause-reason').textContent=saved===null?'Browser storage is unavailable. Keep this tab open to retain progress.':saved===false?'Paused. Your last valid saved checkpoint is retained.':reason;$('resume').focus();
}
async function play(useKeyboard=false) {
  keyboardLook=useKeyboard;keys.clear();
  if(!useKeyboard) {
    try {await canvas.requestPointerLock();}
    catch (error) {show('pause');mode='pause';$('pause-reason').dataset.captureError=`${error.name}: ${error.message}`;$('pause-reason').textContent='Mouse capture was declined. Click Resume directly in the game, or use WASD with arrow keys to look.';return;}
    if(document.pointerLockElement!==canvas){show('pause');mode='pause';return;}
  }
  active=true;mode='play';show(null);canvas.focus();startLoop();
}
function toMenu() {
  active=false;stopLoop();leaveCapture();save();mode='menu';show('menu');refreshContinue();draw();
}
function openMap() {
  $('overhead').breadcrumbPoints=settings.breadcrumbs?(view.breadcrumbs?.points??[]):[];
  mapReturn=mode==='menu'?'menu':'pause';if(active)pause();stopLoop();mode='map';show('map-panel');drawOverhead($('overhead'),geometry,sim,$('map-view').value);
  const p=sim.position;$('coordinates').textContent=`Player X ${p.x.toFixed(2)} · Y ${p.y.toFixed(2)} · Z ${p.z.toFixed(2)} m | 0.60 m capsule | 3.5 m/s walk / 5.5 m/s run`;
}
function closeMap() {mode=mapReturn;show(mode);draw();}
function openSettings() {settingsReturn=mode==='menu'?'menu':'pause';if(active)pause();mode='settings';show('settings');}
function locationName() {
  const p=sim.position,r=geometry.rooms.find(r=>r.level===(p.y<-2?1:0)&&p.x>=r.x&&p.x<r.x+r.w&&p.z>=r.y&&p.z<r.y+r.h);
  return r?r.title:p.y<-2?(p.x<150?'Black castle · lower crossing':'Dark labyrinth passages'):p.z>290?'Southern causeway':p.z>266?'Kingdom road':p.x>185?'Yellow approach':'Northern galleries';
}
function updateAim(now) {
  const heading=compassHeading(sim.yaw);
  $('compass-needle').style.transform=`rotate(${heading.needleRotation}deg)`;
  $('compass-heading').textContent=heading.direction;
  $('compass').setAttribute('aria-label',`Heading ${heading.direction}, ${heading.degrees} degrees. North is at the top; red arrow shows your heading.`);
  $('breadcrumb-status').hidden=!settings.breadcrumbs;$('breadcrumb-status').textContent=view.breadcrumbs?.status??'';
  const direction=view.direction();lookTarget=sim.game.target(view.camera.position,direction);
  $('inventory').textContent=sim.game.held?`${sim.game.climb?'Secured':'Carrying'}: ${ITEM_DEFS[sim.game.held.id].name}`:'Hand empty';
  $('objective').textContent=sim.game.won?'Chalice returned · continue exploring':!sim.game.gates['G-Y']?'Bring the yellow key across · unlock yellow castle':'Return the chalice to the yellow hall';
  if(now>noticeUntil) {
    $('prompt').textContent=lookTarget?.label??'';
  }
}
function announce(message) {$('prompt').textContent=message;noticeUntil=performance.now()+3500;save();}
function frame(now) {
  raf=null;if(!active)return;
  const rawElapsed=(now-last)/1000,elapsed=Math.min(rawElapsed,0.1);last=now;acc+=elapsed;
  if(mode==='tour'&&tourTime>1)tourFrames.push(rawElapsed*1000);
  while(acc>=STEP) {
    if(mode==='tour')tourStep();
    else {
      const turn=(keys.has('ArrowLeft')?1:0)-(keys.has('ArrowRight')?1:0);
      const tilt=(keys.has('ArrowUp')?1:0)-(keys.has('ArrowDown')?1:0);
      sim.yaw+=turn*1.5*STEP;sim.pitch=Math.max(-1.45,Math.min(1.45,sim.pitch+tilt*STEP));
      sim.game.magnet.view={fov:settings.fov,aspect:canvas.clientWidth/canvas.clientHeight};
      sim.step({forward:keys.has('KeyW'),back:keys.has('KeyS'),left:keys.has('KeyA'),right:keys.has('KeyD'),run:keys.has('ShiftLeft')||keys.has('ShiftRight'),jump:keys.delete('Space')});
    }
    acc-=STEP;saveClock+=STEP;
    if(saveClock>3&&mode==='play'){save();saveClock=0;}
    if(!active)break;
  }
  view.render(sim,settings,elapsed,false,acc/STEP);$('location').textContent=locationName();
  if(mode==='play')updateAim(now);
  if(active)raf=requestAnimationFrame(frame);
}
// One set of focus-scoped listeners; Classic lives in its own disposable iframe.
document.addEventListener('keydown',ev=>{
  if(mode==='map'&&ev.code==='KeyM'&&!ev.repeat){ev.preventDefault();closeMap();return;}
  if(mode==='classic'||['INPUT','SELECT'].includes(ev.target.tagName))return;
  if(ev.code==='Escape'){if(active)pause();else if(mode==='map')closeMap();else if(mode==='tools'){mode='pause';show('pause');}return;}
  if(ev.code==='KeyG'&&!ev.repeat&&['play','pause','map'].includes(mode)){ev.preventDefault();openTools();return;}
  if(ev.code==='KeyM'&&!ev.repeat&&['play','pause','map'].includes(mode)){ev.preventDefault();mode==='map'?closeMap():openMap();return;}
  if(!active||mode==='tour')return;
  if(['KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft','ShiftRight','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(ev.code)){ev.preventDefault();if(!ev.repeat||ev.code!=='Space')keys.add(ev.code);}
  if(ev.code==='KeyL'&&!ev.repeat){settings.lantern=!settings.lantern;$('lantern').checked=settings.lantern;persistSettings();}
  if(ev.code==='KeyB'&&!ev.repeat){settings.breadcrumbs=!settings.breadcrumbs;$('breadcrumbs').checked=settings.breadcrumbs;persistSettings();}
  if(ev.code==='KeyE'&&!ev.repeat){announce(sim.game.use(sim.game.target(view.camera.position,view.direction())));}
  if(ev.code==='KeyQ'&&!ev.repeat){ev.preventDefault();announce(sim.game.drop());}
  if(ev.code==='KeyR'&&!ev.repeat){ev.preventDefault();announce(sim.game.recover());}
});
document.addEventListener('keyup',ev=>keys.delete(ev.code));
document.addEventListener('mousemove',ev=>{
  if(!active||mode!=='play'||document.pointerLockElement!==canvas)return;
  sim.yaw-=ev.movementX*0.002*settings.sensitivity;
  sim.pitch=Math.max(-1.45,Math.min(1.45,sim.pitch-ev.movementY*0.002*settings.sensitivity*(settings.invert?-1:1)));
});
document.addEventListener('pointerlockchange',()=>{if(active&&mode==='play'&&!keyboardLook&&document.pointerLockElement!==canvas)pause('Mouse capture released. Click Resume when you are ready.');});
window.addEventListener('blur',()=>pause('Window focus lost. Exploration is paused.'));
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause('Tab hidden. Exploration is paused.');});
window.addEventListener('resize',()=>{if(!active)draw();if(mode==='map')drawOverhead($('overhead'),geometry,sim,$('map-view').value);});
window.addEventListener('pagehide',()=>{if(sim)save();stopLoop();});
canvas.addEventListener('webglcontextlost',ev=>{ev.preventDefault();pause('Graphics context lost. Reload to resume from saved safe footing.');});
canvas.addEventListener('webglcontextrestored',()=>{draw();});
$('new-game').onclick=()=>{sim.game.reset();sim.teleport({...ENTRIES.ladder,yaw:.18,pitch:-.65});save();draw(true);play();};
$('continue-game').onclick=()=>{const s=readSave(storage,sim);if(s&&restoreSave(sim,s)){draw(true);play();}};
$('resume').onclick=()=>play(keyboardLook);
const keyboardButton=document.createElement('button');keyboardButton.id='keyboard-play';keyboardButton.textContent='Play with keyboard look';keyboardButton.onclick=()=>play(true);$('resume').after(keyboardButton);
$('pause-button').onclick=()=>pause();$('main-menu').onclick=toMenu;
function openTools(){if(active)pause();stopLoop();mode='tools';show('tools');$('tool-result').textContent='Moves the original item into your hand. Anything you carry is put on clear floor nearby.';}
for(const [id,anchor] of [['pause-tools','pause-map'],['map-tools','visit']]){const button=document.createElement('button');button.id=id;button.textContent='Give item · G';$(anchor).after(button);}
$('play-help').lastElementChild.insertAdjacentHTML('beforeend',' &nbsp; <kbd>G</kbd> Give item');
$('play-help').lastElementChild.insertAdjacentHTML('beforeend',' &nbsp; <kbd>B</kbd> Trail');
$('pause-tools').onclick=openTools;$('map-tools').onclick=openTools;
for(const [id,definition] of Object.entries(ITEM_DEFS))$('give-item').add(new Option(definition.name,id));
$('give').onclick=()=>{const result=sim.game.giveItem($('give-item').value);save();draw(true);$('tool-result').textContent=result;};
$('tools-back').onclick=()=>{mode='pause';show('pause');};
$('tools-resume').onclick=()=>play(keyboardLook);
$('menu-map').onclick=openMap;$('pause-map').onclick=openMap;$('map-back').onclick=closeMap;
$('settings-button').onclick=openSettings;$('pause-settings').onclick=openSettings;
$('settings-back').onclick=()=>{mode=settingsReturn;show(mode);draw();};
function persistSettings(){try{storage.setItem(SETTINGS_KEY,JSON.stringify(settings));}catch{}draw();}
for(const id of ['sensitivity','fov']) {
  $(id).value=settings[id];$(`${id}-value`).textContent=id==='fov'?`${settings[id]}°`:settings[id].toFixed(1);
  $(id).oninput=()=>{settings[id]=Number($(id).value);$(`${id}-value`).textContent=id==='fov'?`${settings[id]}°`:settings[id].toFixed(1);persistSettings();};
}
const trailSettings=document.createElement('div');trailSettings.innerHTML='<label class="check"><input id="breadcrumbs" type="checkbox"> Breadcrumb trail · B</label><label>Trail destination<select id="breadcrumb-destination"></select></label>';$('settings-back').before(trailSettings);
for(const [id,label] of Object.entries(BREADCRUMB_TARGETS))$('breadcrumb-destination').add(new Option(label,id));
$('breadcrumb-destination').value=settings.breadcrumbDestination;$('breadcrumb-destination').onchange=()=>{settings.breadcrumbDestination=$('breadcrumb-destination').value;persistSettings();};
for(const id of ['invert','lantern','breadcrumbs']){$(id).checked=settings[id];$(id).onchange=()=>{settings[id]=$(id).checked;persistSettings();};}
for(const [id,v] of Object.entries(MAP_VIEWS))$('map-view').add(new Option(v.title,id));
$('map-view').onchange=()=>drawOverhead($('overhead'),geometry,sim,$('map-view').value);
$('visit').onclick=()=>{sim.teleport(ENTRIES[$('entry').value]);draw(true);save();mode='pause';show('pause');$('pause-reason').textContent=`Review entry: ${ENTRIES[$('entry').value].title}. WASD moves; arrow keys also look around.`;};
$('classic').onclick=()=>{
  active=false;stopLoop();leaveCapture();save();mode='classic';show('classic-panel');
  const iframe=document.createElement('iframe');iframe.src=`${import.meta.env.BASE_URL}debug.html`;iframe.title='Classic Adventure original engine';$('classic-host').replaceChildren(iframe);iframe.onload=()=>{
    const style=iframe.contentDocument.createElement('style');style.textContent='canvas{max-width:calc(100vw - 40px);height:auto}';iframe.contentDocument.head.append(style);iframe.contentWindow.focus();
  };
};
$('classic-back').onclick=()=>{$('classic-host').replaceChildren();toMenu();};

const tour=[
  {entry:'approach',seconds:13,label:'Yellow approach → roofed gatehouse',input:{forward:true}},
  {entry:'stair',seconds:2.7,label:'Six physical risers → upper landing',input:{forward:true}},
  {entry:'stair',seconds:2.7,label:'Descend the stair on continuous footing',start:{...ENTRIES.stair,y:1.11,z:219,yaw:Math.PI},input:{forward:true}},
  {entry:'blue',seconds:3,label:'Blue labyrinth · source room L06',input:{forward:true}},
  {entry:'blue',seconds:3,label:'Independent look inside the blue maze',turn:0.4,input:{}},
  {entry:'dark',seconds:3,label:'Lantern reach and dark-object visibility',input:{forward:true}},
];
function startTour() {
  beforeTour={version:geometry.version,player:sim.game.climb?.safe??(sim.grounded?{...sim.position,yaw:sim.yaw,pitch:sim.pitch}:sim.safePosition),game:sim.game.snapshot()};
  const key=sim.game.items['yellow-key'];key.state='seated';key.gateId='G-Y';delete key.position;sim.game.gates['G-Y']=true;sim.setGate('G-Y',true);
  stopLoop();leaveCapture();tourTime=0;tourStage=-1;tourElapsed=0;tourFrames=[];tourResolution=`${canvas.width} × ${canvas.height}`;active=true;mode='tour';show('tour-panel');startLoop();
}
function tourStep() {
  if(tourStage<0){tourStage=0;enterTourStage();}
  const stage=tour[tourStage];
  if(stage.turn)sim.yaw+=stage.turn*STEP;
  sim.step(stage.input);tourTime+=STEP;tourElapsed+=STEP;
  if(tourElapsed>=stage.seconds){tourStage++;tourElapsed=0;if(tourStage>=tour.length){endTour();return;}enterTourStage();}
}
function enterTourStage(){const stage=tour[tourStage];sim.teleport(stage.start??ENTRIES[stage.entry]);view.eyeY=null;$('tour-label').textContent=stage.label;}
function endTour(){active=false;stopLoop();if(beforeTour){restoreSave(sim,beforeTour);beforeTour=null;}mode='menu';show('menu');draw(true);
  const sorted=[...tourFrames].sort((a,b)=>a-b),median=sorted[Math.floor(sorted.length*.5)],p95=sorted[Math.floor(sorted.length*.95)];
  tourReport=sorted.length?`${tourTime.toFixed(1)} s review · ${(1000/median).toFixed(0)} median fps · ${p95.toFixed(1)} ms p95 · ${tourResolution} render pixels`:'';
  $('status').textContent=tourReport;if(recording&&recording.state!=='inactive')recording.stop();}
$('tour-button').onclick=startTour;$('tour-stop').onclick=endTour;
if(import.meta.env.DEV) {
  const recordButton=document.createElement('button');recordButton.id='record-tour';recordButton.className='text-button';recordButton.textContent='Record guided walk →';$('tour-button').after(recordButton);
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
    sim=await createSimulation(geometry);view=new GameRenderer(canvas,geometry,settings);draw(true);refreshContinue();
    for(const r of geometry.rooms) {
      const y=geometry.levels[r.level]+.03,candidates=[];
      for(let x=r.x+1;x<r.x+r.w-1;x++)for(let z=r.y+1;z<r.y+r.h-1;z++){
        const p={x:x+.5,y,z:z+.5,yaw:0,pitch:0};if(sim.canRestore(p))candidates.push(p);
      }
      candidates.sort((a,b)=>Math.hypot(a.x-r.x-r.w/2,a.z-r.y-r.h/2)-Math.hypot(b.x-r.x-r.w/2,b.z-r.y-r.h/2));
      if(candidates.length)ENTRIES[r.id]={...candidates[0],title:`${r.id} · ${r.title}`};
    }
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
    initialButtons.forEach(id=>$(id).disabled=false);$('status').textContent='Ready to explore.';
  } catch(e) {
    console.error(e);$('status').textContent=`The 3D preview could not start. A desktop browser with WebGL 2 is required. ${e.message}`;
    // Classic remains usable even if the GPU or WebAssembly cannot start.
    $('classic').disabled=false;
  }
}
boot();
