import './style.css';
import { rooms, floor_rects, walls, obstacles } from '../documentation/deliverables/adventure-map.json';
import { buildWorld, ENTRIES } from './modern/world.js';
import { createSimulation, STEP } from './modern/simulation.js';
import { GameRenderer } from './modern/renderer.js';
import { drawOverhead } from './modern/overhead.js';
import { readSettings, readSave, savePosition, SETTINGS_KEY } from './modern/storage.js';

const $=id=>document.getElementById(id),canvas=$('world');
const geometry=buildWorld({ rooms, floor_rects, walls, obstacles });
let storage;try{storage=window.localStorage;}catch{storage=null;}
const settings=readSettings(storage);
let sim,view,raf=null,last=0,acc=0,mode='menu',settingsReturn='menu',mapReturn='menu';
let active=false,keyboardLook=false,keys=new Set(),saveClock=0,noticeUntil=0,lookTarget=null;
let recording=null,recordedChunks=[],tourTime=0,tourStage=-1,tourElapsed=0;
let tourFrames=[],tourResolution='',tourReport='';
const scenePanels=['menu','pause','settings','map-panel','classic-panel','tour-panel'];
const initialButtons=['new-game','classic','menu-map','tour-button','settings-button'];
initialButtons.forEach(id=>$(id).disabled=true);
function show(panel) {
  scenePanels.forEach(id=>$(id).hidden=id!==panel);
  const playing=panel===null;
  for(const id of ['hud','crosshair','play-help'])$(id).hidden=!playing;
  if(!playing)$('prompt').textContent='';
}
function refreshContinue() {$('continue-game').hidden=!sim||!readSave(storage,sim);}
function save() {
  if(!sim)return;
  try {savePosition(storage,sim);refreshContinue();}
  catch {$('status').textContent='Browser storage is unavailable. Exploration works, but this visit cannot be saved.';}
}
function draw(snap=false) {if(view&&sim)view.render(sim,settings,1/60,snap);}
function stopLoop() {if(raf!==null)cancelAnimationFrame(raf);raf=null;acc=0;keys.clear();}
function startLoop() {stopLoop();last=performance.now();raf=requestAnimationFrame(frame);}
function leaveCapture() {if(document.pointerLockElement===canvas)document.exitPointerLock();}
function pause(reason='Your exploration is saved at safe footing.') {
  if(mode==='tour'){endTour();return;}
  if(!active)return;
  active=false;mode='pause';stopLoop();leaveCapture();save();show('pause');$('pause-reason').textContent=reason;$('resume').focus();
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
  mapReturn=mode==='menu'?'menu':'pause';if(active)pause();stopLoop();mode='map';show('map-panel');drawOverhead($('overhead'),geometry,sim);
  const p=sim.position;$('coordinates').textContent=`Player X ${p.x.toFixed(2)} · Y ${p.y.toFixed(2)} · Z ${p.z.toFixed(2)} m | 0.60 m capsule | 3.5 m/s walk / 5.5 m/s run`;
}
function closeMap() {mode=mapReturn;show(mode);draw();}
function openSettings() {settingsReturn=mode==='menu'?'menu':'pause';if(active)pause();mode='settings';show('settings');}
function locationName() {
  const p=sim.position,r=geometry.rooms.find(r=>p.x>=r.x&&p.x<r.x+r.w&&p.z>=r.y&&p.z<r.y+r.h);
  return r?r.title:p.z>266?'Kingdom road':p.x>210?'Yellow approach':'Blue labyrinth galleries';
}
function updateAim(now) {
  const direction=view.direction();lookTarget=sim.aim(view.camera.position,direction);
  if(now>noticeUntil) {
    const b=lookTarget?.box;
    $('prompt').textContent=b&&!b.floor?`E · ${b.title??(b.kind==='L'?'Ladder wall · 1.8 m':b.kind==='F'?'Full stone wall':b.id.startsWith('test-stair')?'Stair · 18 cm risers':b.roof?'Solid ceiling':'Stonework')}`:'';
  }
}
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
  if(mode==='classic'||['INPUT','SELECT'].includes(ev.target.tagName))return;
  if(ev.code==='Escape'){if(active)pause();else if(mode==='map')closeMap();return;}
  if(ev.code==='KeyM'&&!ev.repeat&&['play','pause','map'].includes(mode)){ev.preventDefault();mode==='map'?closeMap():openMap();return;}
  if(!active||mode==='tour')return;
  if(['KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft','ShiftRight','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(ev.code)){ev.preventDefault();if(!ev.repeat||ev.code!=='Space')keys.add(ev.code);}
  if(ev.code==='KeyL'&&!ev.repeat){settings.lantern=!settings.lantern;$('lantern').checked=settings.lantern;persistSettings();}
  if(ev.code==='KeyE'&&!ev.repeat){const b=lookTarget?.box;if(b&&!b.floor){$('prompt').textContent=`${b.title??b.id}\n${b.w.toFixed(1)} × ${b.d.toFixed(1)} m footprint · ${b.height.toFixed(2)} m high${b.kind==='L'?'\nLadder crossing follows in Milestone 2.':''}`;noticeUntil=performance.now()+3500;}}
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
window.addEventListener('resize',()=>{if(!active)draw();});
window.addEventListener('pagehide',()=>{if(sim)save();stopLoop();});
canvas.addEventListener('webglcontextlost',ev=>{ev.preventDefault();pause('Graphics context lost. Reload to resume from saved safe footing.');});
canvas.addEventListener('webglcontextrestored',()=>{draw();});
$('new-game').onclick=()=>{sim.teleport(ENTRIES.approach);draw(true);play();};
$('continue-game').onclick=()=>{const s=readSave(storage,sim);if(s){sim.teleport(s.player);draw(true);play();}};
$('resume').onclick=()=>play(keyboardLook);
const keyboardButton=document.createElement('button');keyboardButton.id='keyboard-play';keyboardButton.textContent='Play with keyboard look';keyboardButton.onclick=()=>play(true);$('resume').after(keyboardButton);
$('pause-button').onclick=()=>pause();$('main-menu').onclick=toMenu;
$('menu-map').onclick=openMap;$('pause-map').onclick=openMap;$('map-back').onclick=closeMap;
$('settings-button').onclick=openSettings;$('pause-settings').onclick=openSettings;
$('settings-back').onclick=()=>{mode=settingsReturn;show(mode);draw();};
function persistSettings(){try{storage.setItem(SETTINGS_KEY,JSON.stringify(settings));}catch{}draw();}
for(const id of ['sensitivity','fov']) {
  $(id).value=settings[id];$(`${id}-value`).textContent=id==='fov'?`${settings[id]}°`:settings[id].toFixed(1);
  $(id).oninput=()=>{settings[id]=Number($(id).value);$(`${id}-value`).textContent=id==='fov'?`${settings[id]}°`:settings[id].toFixed(1);persistSettings();};
}
for(const id of ['invert','lantern']){$(id).checked=settings[id];$(id).onchange=()=>{settings[id]=$(id).checked;persistSettings();};}
for(const [id,entry] of Object.entries(ENTRIES)){$('entry').add(new Option(entry.title,id));}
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
  {entry:'stair',seconds:2.7,label:'Descend the stair on continuous footing',start:{x:224,y:1.11,z:219,yaw:Math.PI},input:{forward:true}},
  {entry:'blue',seconds:3,label:'Blue labyrinth · source room L06',input:{forward:true}},
  {entry:'blue',seconds:3,label:'Independent look inside the blue maze',turn:0.4,input:{}},
  {entry:'dark',seconds:3,label:'Lantern reach and dark-object visibility',input:{forward:true}},
];
function startTour() {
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
function endTour(){active=false;stopLoop();mode='menu';show('menu');draw();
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
    initialButtons.forEach(id=>$(id).disabled=false);$('status').textContent='Ready to explore.';
  } catch(e) {
    console.error(e);$('status').textContent=`The 3D preview could not start. A desktop browser with WebGL 2 is required. ${e.message}`;
    // Classic remains usable even if the GPU or WebAssembly cannot start.
    $('classic').disabled=false;
  }
}
boot();
