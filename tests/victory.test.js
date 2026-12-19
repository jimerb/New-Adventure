import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,utimesSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Soundscape,loadChalice} from '../src/modern/sound.js';
import {ceremonyFrame,CEREMONY_SECONDS} from '../src/modern/celebration.js';
import {chaliceTrack,celebrationAudio} from '../scripts/celebration-audio.mjs';

test('the chalice rises, holds the scene, then lands before results, even in silence',()=>{
  const start=ceremonyFrame(0),peak=ceremonyFrame(3.5),end=ceremonyFrame(CEREMONY_SECONDS);
  assert.equal(start.lift,0);assert.equal(start.message,0);
  assert.ok(peak.lift>.5&&peak.light===1&&peak.message===1);
  assert.equal(end.lift,0);assert.equal(end.light,0);assert.equal(end.settle,1);
  assert.equal(end.message,0);assert.equal(end.turn,0);
  for(let i=0;i<=CEREMONY_SECONDS;i+=.1){
    const frame=ceremonyFrame(i,false);
    for(const k of ['lift','arc','turn','flare'])assert.equal(frame[k],0);
  }
});

test('site builds ship only the named track and a relative index, even under a subdirectory',async t=>{
  const root=mkdtempSync(join(tmpdir(),'adventure-sound-'));
  t.after(()=>rmSync(root,{force:true,recursive:true}));
  const folder='user-audio/celebratory-music/',file=folder+'chalice-victory.wav';
  const plugin=celebrationAudio(),files=new Map();
  plugin.configResolved({root});
  function build(){
    files.clear();
    plugin.generateBundle.call({emitFile({fileName,source}){files.set(fileName,source);}});
  }
  assert.equal(chaliceTrack(root).status,'empty');
  mkdirSync(join(root,folder),{recursive:true});
  writeFileSync(join(root,folder,'other-victory.wav'),'unused');
  build();
  assert.equal(files.size,1);
  assert.deepEqual(JSON.parse(files.get(folder+'index.json')),{chalice:null,status:'empty'});
  writeFileSync(join(root,file),'not a WAV');
  assert.equal(chaliceTrack(root).status,'invalid');
  const wav=Buffer.from('RIFF0000WAVEtest');
  writeFileSync(join(root,file),wav);
  build();
  assert.equal(files.size,2);assert.deepEqual(files.get(file),wav);
  const prefix='/games/adventure/';
  const request=async url=>{
    assert.ok(url.startsWith(prefix+folder));
    return new Response(files.get(url.slice(prefix.length).split('?')[0]));
  };
  const data=await loadChalice({decodeAudioData:a=>Buffer.from(a)},prefix,request);
  assert.deepEqual(data,wav);
  const timestamp=1700000000;
  utimesSync(join(root,file),timestamp,timestamp);
  const version=chaliceTrack(root).version;
  assert.equal(version,timestamp*1000+'-'+wav.length);
  const replacement=Buffer.from('RIFF0000WAVEswap');
  writeFileSync(join(root,file),replacement);
  utimesSync(join(root,file),timestamp+1,timestamp+1);
  assert.notEqual(chaliceTrack(root).version,version);
  build();
  assert.deepEqual(files.get(file),replacement);
});

test('missing, malformed or unavailable audio cannot interrupt the ending',async()=>{
  for(const request of [
    async()=>{throw new Error('offline');},
    async()=>new Response(null,{status:404}),
    async()=>new Response('<html>'),
    async()=>Response.json({chalice:null}),
    async()=>Response.json({chalice:'https://example.org/audio.wav'}),
  ])assert.equal(await loadChalice({},'./',request),null);
});

test('leaving during decode cancels the cue and replay starts exactly once',async()=>{
  const sound=new Soundscape(),events=[];
  const source={connect:node=>node,start:()=>events.push('start'),stop:()=>events.push('stop')};
  sound.ctx={currentTime:17,createBufferSource:()=>source,createGain:()=>({gain:{},connect(){}})};
  let ready;
  sound.score=new Promise(resolve=>{ready=resolve;});
  const pending=sound.victory();
  sound.stopVictory();
  ready({duration:3});await pending;
  assert.deepEqual(events,[]);
  await sound.victory();
  assert.deepEqual(events,['start']);
  sound.stopVictory(true);
  assert.deepEqual(events,['start','stop']);
  sound.score=Promise.resolve(null);
  await sound.victory();
  assert.equal(sound.finale,null);
  assert.deepEqual(events,['start','stop']);
});
