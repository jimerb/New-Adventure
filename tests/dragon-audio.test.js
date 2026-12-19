import test from 'node:test';
import assert from 'node:assert/strict';
import {nearbyDragon,renderDragonSound} from '../src/modern/dragon-audio.js';

test('breathing fades with distance, respects masonry and ignores dead dragons and other floors',()=>{
  const d={state:'patrol',x:7,y:0,z:0};
  const game={run:{dragons:[d]},visible:()=>true};
  const s={game,position:{x:0,y:.03,z:0}};
  const clear=nearbyDragon(s);assert.equal(clear.source,d);assert.equal(clear.gain,1);
  game.visible=()=>false;
  assert.ok(nearbyDragon(s).muffled&&nearbyDragon(s).gain<.3);
  d.x=16;assert.equal(nearbyDragon(s),null);
  game.visible=()=>true;assert.ok(nearbyDragon(s).gain<clear.gain);
  d.x=25;assert.equal(nearbyDragon(s),null);
  d.x=9;d.y=-5.2;assert.equal(nearbyDragon(s),null);
  d.y=0;d.state='slain';assert.equal(nearbyDragon(s),null);
  d.state='windup';assert.equal(nearbyDragon(s),null);
  d.state='patrol';game.won=true;assert.equal(nearbyDragon(s),null);
});

test('all three voices have bounded dynamics and damage has a distinct second impact',()=>{
  function peak(data){
    let value=0;
    for(const sample of data)value=Math.max(value,Math.abs(sample));
    return value;
  }
  for(const rate of [44100,48000])for(const dragon of [0,1,2]){
    const clips={};
    for(const kind of ['roar','breath','warn','bite','miss','hurt']){
      const wave=clips[kind]=renderDragonSound(kind,dragon,rate);
      const loudest=peak(wave);
      assert.ok(loudest>.2&&loudest<.56,kind);
      assert.ok(peak(wave.slice(-8))<.01);
    }
    assert.ok(peak(clips.breath)<peak(clips.warn));
    assert.ok(peak(clips.hurt.slice(rate*.24))>peak(clips.bite.slice(rate*.24))*2);
  }
});
