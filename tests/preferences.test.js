import test from 'node:test';
import assert from 'node:assert/strict';
import {recordFinish} from '../src/modern/chronicle.js';
import {readBindings} from '../src/modern/controls.js';
import {panFrom} from '../src/modern/sound.js';

test('audible warnings track the direction of a threat as the listener turns',()=>{
  const s={position:{x:50,z:5},yaw:0},foe={x:55,z:5};
  assert.ok(panFrom(s,foe)>.75);
  s.yaw=Math.PI;assert.ok(panFrom(s,foe)<-.75);
  s.yaw=-Math.PI/2;assert.ok(Math.abs(panFrom(s,foe))<.001);
  assert.equal(panFrom(s,s.position),0);
  assert.equal(panFrom(s,null),0);
});

function memory(initial=null){
  return {value:initial,getItem(){return this.value;},setItem(k,v){this.value=v;}};
}
test('replay times count only the same layout and challenge and exclude practice',()=>{
  const store=memory(),run={seed:'moon',version:'wayfarer-1',mode:'story',elapsed:131};
  assert.deepEqual(recordFinish(store,run),{time:131,first:true,improved:false});
  assert.equal(recordFinish(store,{...run,assisted:true,elapsed:40}),null);
  assert.equal(recordFinish(store,{...run,elapsed:180}).time,131);
  assert.deepEqual(recordFinish(store,{...run,elapsed:120}),{time:120,first:false,improved:true});
  for(const change of [{mode:'adventure'},{seed:'dusk'},{version:'next'}]){
    assert.equal(recordFinish(store,{...run,...change}).first,true);
  }
  assert.equal(recordFinish(null,run),null);
  for(let i=0;i<64;i++)recordFinish(store,{...run,seed:String(i)});
  assert.equal(JSON.parse(store.value).length,50);
});
test('a corrupted key map never disables movement, map or interact',()=>{
  for(const v of [null,[],3,{KeyM:7},{KeyW:'KeyE'},{KeyE:'Escape'},{KeyG:'Tab'}]){
    assert.deepEqual(readBindings(memory(JSON.stringify(v))),{});
  }
  assert.deepEqual(readBindings(memory('bad json')),{});
  const map={KeyM:'KeyN',KeyE:'KeyF',KeyF:'KeyE',Space:'Digit3'};
  assert.deepEqual(readBindings(memory(JSON.stringify(map))),map);
});
