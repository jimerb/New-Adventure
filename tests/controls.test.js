import test from 'node:test';
import assert from 'node:assert/strict';
import {buttons,gamepadReader,menuNeighbor,padLabels,samplePad} from '../src/modern/gamepad.js';
import {promptText} from '../src/modern/controls.js';
import {mouseControls,mouseLook,stickLook} from '../src/modern/look.js';
import {DEFAULT_SETTINGS,readSettings} from '../src/modern/storage.js';

const xbox=(index=0)=>({
  mapping:'standard',connected:true,index,axes:[0,0,0,0],
  buttons:Array.from({length:17},()=>({pressed:false,value:0})),
});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' differs from '+b);

test('Xbox prompts and button events agree even with a remapped keyboard',()=>{
  const keys={KeyE:'KeyQ',KeyQ:'KeyE',KeyR:'KeyU',KeyF:'Space',Space:'KeyF'};
  const sentence='E · Take Sword and drop Folding ladder. R to fold. F to strike. Q to drop.';
  assert.equal(promptText(sentence,keys),'Q · Take Sword and drop Folding ladder. U to fold. Space to strike. E to drop.');
  assert.equal(promptText(sentence,keys,true),'X · Take Sword and drop Folding ladder. Y to fold. RT to strike. B to drop.');
  assert.equal(promptText('W to climb · S to reverse',keys,true),'LS ↑ to climb · LS ↓ to reverse');
  assert.equal(promptText('M · Map   B · Trail',keys,true),'View · Map   D-pad ↑ · Trail');
  assert.equal(promptText('Yellow Castle · 18 m',keys,true),'Yellow Castle · 18 m');
  assert.equal(promptText('Space to jump · F to counter',keys,true),'A to jump · RT to counter');
  assert.equal(promptText('Space to jump · F to counter',keys),'F to jump · Space to counter');
  for(const [id,name] of buttons.filter(Boolean))assert.equal(padLabels[id],name);
  assert.deepEqual(buttons.slice(0,4),[['Space','A'],['KeyQ','B'],['KeyE','X'],['KeyR','Y']]);
});

test('pause navigation reaches each castle from every action',()=>{
  const gates=['jump-yellow','jump-white','jump-black'];
  const actions=['resume','pause-map','pause-tools','pause-settings','pause-fullscreen','main-menu'];
  const items=[...actions,...gates];
  for(const button of actions)assert.equal(menuNeighbor(items,button,1,true),gates[0]);
  assert.equal(menuNeighbor(items,gates[0],-1,true),'resume');
  for(const [i,gate] of gates.entries())assert.equal(menuNeighbor(items,gate,1,true),gates[i+1]??'resume');
  for(const [i,id] of items.entries()){
    const next=menuNeighbor(items,id,1,false);
    assert.equal(next,items[(i+1)%items.length]);
    assert.equal(menuNeighbor(items,next,-1,false),id);
  }
  assert.equal(menuNeighbor([...gates,'travel-back'],'jump-yellow',-1,true),'travel-back');
});

test('item picker moves vertically through both layouts and reaches both footer actions',()=>{
  const ids=['ladder','sword','magnet','dot','yellow','white','black','chalice','tools-back','tools-resume'];
  for(const columns of [2,4]){
    const move=(id,delta)=>menuNeighbor(ids,id,delta,false,columns);
    for(let i=0;i<8-columns;i++){
      assert.equal(move(ids[i],1),ids[i+columns]);
      assert.equal(move(ids[i+columns],-1),ids[i]);
    }
    assert.equal(move('ladder',-1),'tools-back');
    assert.equal(move('tools-back',1),'ladder');
    assert.equal(move('chalice',1),'tools-resume');
    assert.equal(move('tools-resume',-1),'chalice');
    assert.equal(menuNeighbor(ids,'tools-resume',1,true,columns),'ladder');
  }
});

test('held controls do not repeat or leak between gameplay, pause and atlas',()=>{
  const pad=xbox(),read=gamepadReader();
  for(const index of [1,0,2,3,5,7,8,9,12]){
    const button=pad.buttons[index];
    if(index===7)button.value=.85;
    else button.pressed=true;
    assert.deepEqual(read([pad]).pad.pressed,[index]);
    for(let i=0;i<3;i++)assert.deepEqual(read([pad]).pad.pressed,[]);
    button.pressed=false;button.value=0;
    assert.deepEqual(read([pad]).pad.pressed,[]);
  }
  pad.buttons[4].pressed=true;
  assert.ok(read([pad]).pad.run&&read([pad]).pad.run);
  pad.buttons[4].pressed=false;
  assert.ok(!read([pad]).pad.run);
});

test('controller hotplug, sparse slots, focus changes and a second pad',()=>{
  const a=xbox(1),b=xbox(3),read=gamepadReader(),list=[null,a,null,b];
  assert.equal(read().pad,null);
  assert.equal(read([{...a,mapping:''}]).pad,null);
  assert.equal(read(list).pad.index,1);
  b.buttons[2].pressed=true;
  assert.equal(read(list).pad.index,3);
  assert.deepEqual(read(list).pad.pressed,[]);
  a.buttons[9].pressed=true;
  assert.deepEqual(read(list,false).pad.pressed,[]);
  assert.deepEqual(read(list).pad.pressed,[]);
  b.connected=false;
  assert.ok(read(list).disconnected);
  assert.ok(!read(list).disconnected);
  assert.equal(read(list).pad.index,1);
  assert.ok(read([]).disconnected);
  const again=read([xbox()]);
  assert.ok(!again.disconnected&&!again.pad.active);
});

test('radial dead zones prevent drift and fine aim ramps up below walking speed',()=>{
  const pad=xbox(),read=gamepadReader();
  pad.axes=[.12,-.12,-.11,.1];
  assert.ok(!read([pad]).pad.active);
  pad.axes=[.19,0,.19,0];
  const fine=samplePad(pad);
  assert.ok(fine.side>0&&fine.side<.02&&-fine.yaw>0&&-fine.yaw<fine.side);
  pad.axes=[1,-1,1,-1];
  const full=samplePad(pad);
  near(Math.hypot(full.forward,full.side),1);
  near(Math.hypot(full.yaw,full.pitch),1);
  assert.ok(full.side>0&&full.forward>0&&full.yaw<0&&full.pitch>0);
  pad.axes=[NaN,0];
  assert.ok(!read([pad]).pad.active);
});

test('right stick turns at the selected angle per second across update rates',()=>{
  for(const hz of [30,60,120]){
    const sim={yaw:0,pitch:0};
    for(let i=0;i<hz;i++)stickLook(sim,{yaw:-1},DEFAULT_SETTINGS,1/hz);
    near(sim.yaw,-105*Math.PI/180);
    stickLook(sim,{yaw:1,pitch:1},{stickSpeed:60,invert:true},.5);
    near(sim.yaw,-75*Math.PI/180);
    assert.ok(sim.pitch<0);
  }
});

test('castle signs default to on and respect saved choices',()=>{
  const load=value=>readSettings({getItem:()=>value}).castleSigns;
  assert.equal(load(null),true);
  assert.equal(load('{"volume":0.5}'),true);
  assert.equal(load('{"castleSigns":false}'),false);
  assert.equal(load('{"castleSigns":true}'),true);
});

test('both look speeds are independent, bounded, and compatible with old settings',()=>{
  const load=value=>readSettings({getItem:()=>JSON.stringify(value)});
  const old=load({sensitivity:.7,invert:true,fov:70});
  assert.equal(old.sensitivity,.7);
  assert.equal(old.stickSpeed,105);
  assert.ok(old.invert);
  assert.equal(old.fov,70);
  const modern=load({sensitivity:1.6,stickSpeed:85});
  assert.equal(modern.sensitivity,1.6);
  assert.equal(modern.stickSpeed,85);
  assert.equal(load({stickSpeed:999}).stickSpeed,240);
  assert.equal(load({stickSpeed:-20}).stickSpeed,45);
  assert.equal(load({stickSpeed:'bad'}).stickSpeed,105);
  assert.equal(load({sensitivity:99}).sensitivity,2.5);
  assert.equal(load({sensitivity:-99}).sensitivity,.3);
});

test('mouse turn direction, sensitivity, inverted pitch and jumps in pointer coordinates',()=>{
  const sim={yaw:0,pitch:0};
  mouseLook(sim,100,100,DEFAULT_SETTINGS);
  near(sim.yaw,-.16);near(sim.pitch,-.136);
  mouseLook(sim,-50,50,{sensitivity:2,invert:true});
  near(sim.yaw,0);near(sim.pitch,0);
  mouseLook(sim,10000,0,DEFAULT_SETTINGS);near(sim.yaw,-.32);
  mouseLook(sim,Infinity,NaN,DEFAULT_SETTINGS);near(sim.yaw,-.32);
  for(let i=0;i<20;i++)mouseLook(sim,0,100,DEFAULT_SETTINGS);
  near(sim.pitch,-1.45);
  stickLook(sim,{pitch:1},DEFAULT_SETTINGS,4);
  near(sim.pitch,1.45);
});

// A small event surface lets us exercise the same listeners used by the 3D
// game in browsers that refuse capture or implement the legacy, void API.
function pointerFixture(){
  function events(){
    const handlers={};
    return {
      addEventListener(name,fn){handlers[name]=fn;},
      fire(name,event={}){handlers[name](event);},
    };
  }
  const doc={...events(),defaultView:events(),pointerLockElement:null};
  const canvas={...events(),ownerDocument:doc,clientWidth:800,clientHeight:500};
  const motion=[],actions=[];
  let running=true,pauses=0;
  function lock(target){
    doc.pointerLockElement=target;
    doc.fire('pointerlockchange');
  }
  doc.exitPointerLock=()=>lock(null);
  const mouse=mouseControls(canvas,{
    playing:()=>running,look:(x,y)=>motion.push([x,y]),press:action=>actions.push(action),
    pause:()=>{running=false;pauses++;},
  });
  const move=(x,y,dx=0,dy=0)=>doc.fire('mousemove',{target:canvas,clientX:x,clientY:y,movementX:dx,movementY:dy});
  return {mouse,canvas,doc,move,motion,actions,lock,get pauses(){return pauses;}};
}

test('uncaptured mouse can keep turning and aim at items below the window edge',()=>{
  const {canvas,mouse,move,motion,actions,doc}=pointerFixture();
  canvas.requestPointerLock=()=>{throw new Error('Denied');};
  mouse.start(false,false);
  move(400,250);move(799,250);
  assert.deepEqual(motion.pop(),[399,0]);
  mouse.edgeTurn(performance.now()+750,.05);
  assert.deepEqual(motion.pop(),[45,0]);
  move(796,250);mouse.edgeTurn(performance.now()+750,.05);
  assert.deepEqual(motion.pop(),[-3,0]);
  move(500,499);mouse.edgeTurn(performance.now()+750,.05);
  assert.deepEqual(motion.pop(),[0,34]);
  doc.fire('keydown',{key:'Alt'});motion.length=0;
  mouse.edgeTurn(performance.now()+750,.05);
  assert.equal(motion.length,0);
  for(const button of [0,2,1,3])canvas.fire('mousedown',{button,preventDefault(){}});
  assert.deepEqual(actions,['KeyF','KeyE','KeyQ']);
});

test('captured mouse uses relative motion, pauses on release and ignores paused clicks',()=>{
  const f=pointerFixture();
  f.canvas.requestPointerLock=()=>f.lock(f.canvas);
  f.mouse.start(false,false);
  f.move(400,250,44,-19);f.move(400,250,-12,3);
  assert.deepEqual(f.motion,[[44,-19],[-12,3]]);
  f.lock(null);
  f.canvas.fire('mousedown',{button:0,preventDefault(){}});
  f.move(500,100,20,-42);
  assert.equal(f.pauses,1);assert.equal(f.motion.length,2);
  assert.deepEqual(f.actions,[]);
});

test('free cursor and controller starts avoid capture and ignore late lock events',()=>{
  const f=pointerFixture();
  let requests=0;
  f.canvas.requestPointerLock=()=>{requests++;};
  f.mouse.start(false,true);
  f.mouse.start(true,false);
  f.canvas.fire('mousedown',{button:2,preventDefault(){}});
  assert.equal(requests,0);
  f.lock(f.canvas);
  assert.equal(f.doc.pointerLockElement,null);assert.equal(f.pauses,0);
  f.mouse.start(false,false);f.lock(f.canvas);
  assert.equal(requests,1);
  f.mouse.stop();assert.equal(f.pauses,0);
});
