import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

test('preserved Classic engine starts and advances all three game variants',()=>{
  const context=vm.createContext({window:{}});
  for(const file of ['palette.js','gamedata.js','engine.js'])vm.runInContext(readFileSync(new URL(`../src/core/${file}`,import.meta.url),'utf8'),context);
  const {Engine,DATA}=context.window.ADV,engine=new Engine(DATA);
  for(const game of [1,2,3]) {
    engine.reset(game);assert.equal(engine.game,game);assert.equal(engine.player.room,0x11);
    const start=engine.frame;
    for(let i=0;i<180;i++)engine.step({up:i<30,down:i>=30&&i<60,left:false,right:i>=60&&i<90,fire:false,firePressed:false});
    assert.ok(engine.frame>start);assert.ok(Number.isFinite(engine.player.x));assert.ok(Number.isFinite(engine.player.y));
    assert.ok(engine.ents.chalice);assert.ok(engine.ents['key-gold']);
  }
});
