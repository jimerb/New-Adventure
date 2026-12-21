import {DragonAudio,nearbyDragon} from './dragon-audio.js';
import {springs,dripAge,wetStep} from './springs.js';

// Static hosts don't need directory listing or a custom server. Fetch the
// index to find the current version of the victory music.
export async function loadChalice(ctx,base,request=fetch){
  const folder=base+'user-audio/celebratory-music/';
  try{
    const res=await request(folder+'index.json',{cache:'no-cache'});
    if(!res.ok)return null;
    const {chalice}=await res.json();
    if(typeof chalice!=='string'||!/^chalice-victory\.wav\?v=\d+-\d+$/.test(chalice))return null;
    const wav=await request(folder+chalice,{cache:'no-cache'});
    if(!wav.ok)return null;
    return await ctx.decodeAudioData(await wav.arrayBuffer());
  }catch{return null;}
}

// Original pentatonic calls, footsteps, wind and creature voices. All sounds
// are scheduled on a single context unlocked by a deliberate play gesture.
export function panFrom(sim,source){
  if(!sim||!source)return 0;
  const p=sim.position,x=source.x-p.x,z=source.z-p.z;
  // Project onto the camera's horizontal right vector. Keep both channels
  // audible even for a creature standing directly beside the listener.
  return .87*(x*Math.cos(sim.yaw)-z*Math.sin(sim.yaw))/Math.max(1,Math.hypot(x,z));
}
export class Soundscape {
  start(){
    try{
      if(!this.ctx){
        this.ctx=new AudioContext();
        const c=this.ctx;
        this.bus=c.createGain();this.bus.gain.value=0;this.bus.connect(c.destination);
        this.dragonAudio=new DragonAudio(c,this.bus);
        this.noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate);
        const data=this.noise.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
        const wind=c.createBufferSource();wind.buffer=this.noise;wind.loop=true;
        this.filter=c.createBiquadFilter();this.filter.frequency.value=420;
        const gain=c.createGain();gain.gain.value=.115;
        wind.connect(this.filter).connect(gain).connect(this.bus);wind.start();
        // Decode once during play so placing the chalice has no network delay.
        this.score=loadChalice(c,import.meta.env.BASE_URL);
      }
      this.ctx.resume().catch(()=>{});
    }catch{this.ctx=null;}
  }
  volume(level){
    if(!this.ctx)return;
    const gain=this.bus.gain;
    gain.cancelScheduledValues(this.ctx.currentTime);
    if(!level)gain.setValueAtTime(0,this.ctx.currentTime);
    else gain.setTargetAtTime(level*.78,this.ctx.currentTime,.035);
  }
  hush(){this.stopVictory(true);this.dragonAudio?.stop(undefined,true);this.ctx?.suspend().catch(()=>{});}
  async victory(){
    const c=this.ctx;if(!c)return;
    this.stopVictory(true);
    const cue=this.finale={};
    // Presentation has its own clock. Skipping cancels even a pending decode.
    const buffer=await this.score;
    if(cue!==this.finale)return;
    if(!buffer){this.finale=null;return;}
    cue.source=c.createBufferSource();cue.source.buffer=buffer;
    cue.gain=c.createGain();cue.gain.gain.value=.68;
    cue.source.connect(cue.gain).connect(this.bus);
    cue.source.onended=()=>{
      cue.source.disconnect();cue.gain.disconnect();
      if(cue===this.finale)this.finale=null;
    };
    cue.source.start();
  }
  stopVictory(immediate=false){
    const cue=this.finale;this.finale=null;
    if(!cue?.source)return;
    const now=this.ctx.currentTime;
    if(!immediate){
      cue.gain.gain.setValueAtTime(cue.gain.gain.value,now);
      cue.gain.gain.linearRampToValueAtTime(0,now+.11);
    }
    cue.source.stop(immediate?now:now+.12);
  }
  note(hz,length,volume,wave='triangle',delay=0,end=hz,pan=0){
    const c=this.ctx;if(!c)return;
    const t=c.currentTime+delay,g=c.createGain(),noise=wave==='noise';
    const voice=noise?c.createBufferSource():c.createOscillator();
    let tone=voice;
    if(noise){
      voice.buffer=this.noise;tone=c.createBiquadFilter();tone.type='bandpass';tone.Q.value=1.7;
      voice.connect(tone);
    }else voice.type=wave;
    tone.frequency.setValueAtTime(hz,t);tone.frequency.exponentialRampToValueAtTime(end,t+length);
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(volume,t+Math.min(.033,length*.15));
    g.gain.exponentialRampToValueAtTime(.0001,t+length);
    tone.connect(g);
    if(pan&&c.createStereoPanner){
      const stereo=c.createStereoPanner();stereo.pan.value=pan;g.connect(stereo).connect(this.bus);
    }else g.connect(this.bus);
    voice.start(t);voice.stop(t+length+.01);
  }
  play(id,sim,source){
    if(!this.ctx)return;
    const run=sim?.game.run;
    if(id==='retreat'){
      const pan=panFrom(sim,source);
      this.note(820,.39,.12,'noise',0,165,pan);
      this.note(473,.43,.08,'noise',.16,90,pan);
      return;
    }
    if(id==='hunt'||id==='gate-answer'){
      // The nearby encounter has its own roar. Never cover a bite warning.
      if(!run||!run.dragons.includes(source)||source.state==='slain'||
        run.dragons.some(d=>['notice','windup','bite','rear','stomp'].includes(d.state)))return;
      this.dragonAudio.play('roar',run.dragons.indexOf(source),panFrom(sim,source),.39,1.42,true);
      this.breatheAt=sim.ticks/60+2.2;
      return;
    }
    if(['roar','warn','bite','miss'].includes(id)){
      const voice=run?.dragons.indexOf(source)??-1;
      const pan=panFrom(sim,source);
      const level={roar:.64,warn:.73,bite:.8,miss:.53}[id];
      this.dragonAudio.play(id,voice,pan,level,id==='warn'?source?.duration:undefined);
      this.breatheAt=sim.ticks/60+2.2;
      return;
    }
    if(['slain','parry','hit','counter','rumble'].includes(id))this.dragonAudio.stop();
    if(id==='hurt'||id==='caught')this.dragonAudio.play('hurt',0,0,.88);
    const bat=id==='bat'||id==='theft'?panFrom(sim,run?.bat):0;
    const melody={
      embark:[294,440,587,659,880],chime:[587,880],pickup:[523,784],drop:[392,294],
      gate:[220,330,440,523,659],secret:[440,659,880,784,1175,1319],
      return:[196,294,392],bat:[1175,1568,1175],
      theft:[988,784,659,587],slain:[147,294,440,587],caught:[220,185,147,110],
      star:[659,988,1318],starlight:[659,988,1175,1318,1568,1976],
    }[id];
    melody?.forEach((hz,i)=>{
      this.note(hz,.75,.134,'triangle',i*.115,hz,bat);
      this.note(hz*2,.22,.018,'square',i*.115+.035,hz*2,bat);
      if(id==='secret'||id==='starlight')this.note(hz/2,1.65,.082,'sine',i*.116+.05);
    });
    if(id==='gate'){
      this.note(390,.33,.83,'noise',0,60);this.note(105,.5,.29,'sine',0,42);
    }
    if(id==='slash'){
      const side=(run?.swingSide??1)*.55;
      this.note(960,.19,.28,'noise',.035,3900,side);
      this.note(3150,.25,.54,'noise',.118,350,-side);
    }
    if(id==='block'||id==='parry'){
      // A dull scrape for a bounced blade, two clear overtones for a parry.
      this.note(3400,.18,.45,'noise',0,945);
      this.note(735,.26,.075,'triangle',0,688);
      if(id==='parry'){
        this.note(1100,.56,.065,'sine',.025);
        this.note(1648,.4,.045,'sine',.07);
      }
    }
    if(id==='rumble'||id==='stomp'){
      const pan=panFrom(sim,source);
      if(id==='rumble'){
        this.note(70,.89,.14,'triangle',0,148,pan);
        this.note(193,.79,.62,'noise',0,540,pan);
        this.note(94,.34,.1,'triangle',Math.max(0,(source?.duration??1)-.43),201,pan);
      }else{
        this.note(136,.67,.33,'sine',0,34,pan);
        this.note(280,.57,.87,'noise',0,74,pan);
        this.note(1200,.36,.37,'noise',.09,295,pan);
      }
    }
    if(id==='hit'||id==='counter'||id==='slain'){
      this.note(145,.3,.23,'triangle',0,43);
      this.note(1820,.24,.49,'noise',0,250);
      this.note(167,.52,.069,'sawtooth',.055,66);
      if(id==='counter')this.note(880,.56,.09,'triangle',.035,1318);
      if(id==='slain'){
        this.note(90,1.18,.104,'sawtooth',.07,32);
        this.note(138,.61,.27,'sine',.83,40);
        this.note(365,.69,.77,'noise',.85,69);
      }
    }
    if(id==='mend')this.note(659,.65,.082,'sine',0,784);
    if(id==='hop')this.note(175,.17,.075,'sine',0,309);
    if(id==='lantern')this.note(2100,.09,.14,'noise');
  }
  step(sim){
    if(!this.ctx)return;
    const t=sim.ticks/60,under=sim.position.y<-2;
    if(this.lastRun!==sim.game.run){
      this.lastRun=sim.game.run;this.breatheAt=t+.25;this.lastStep=null;this.waterTime=t;
    }
    if(t>=this.breatheAt){
      const near=nearbyDragon(sim);
      if(near){
        this.dragonAudio.play('breath',sim.game.run.dragons.indexOf(near.source),
          panFrom(sim,near.source),near.gain*.51,undefined,near.muffled);
      }
      this.breatheAt=t+(near?3.6+Math.random()*1.65:.35);
    }
    const bat=sim.game.run?.bat;
    if(bat&&['swoop','carry'].includes(bat.state)&&t>=(this.flap??0)){
      this.flap=t+.259;
      const pan=panFrom(sim,bat);
      const level=.22*Math.max(0,1-Math.hypot(bat.x-sim.position.x,bat.y-sim.position.y,bat.z-sim.position.z)/16);
      this.note(900,.125,level,'noise',0,310,pan);
      this.note(400,.12,level*.61,'noise',.114,740,pan);
    }
    if(sim.game.climb){
      const rung=Math.floor(sim.game.climb.progress/.38);
      if(rung!==this.rung){
        this.note(390,.095,.082,'triangle',0,217);
        this.note(470,.14,.32,'noise',0,124);
      }
      this.rung=rung;
    }else this.rung=null;
    if(this.under!==under){
      this.filter.frequency.setTargetAtTime(under?145:525,this.ctx.currentTime,.6);this.under=under;
    }
    if(sim.distance-(this.distance??0)>1.44&&sim.grounded){
      this.distance=sim.distance;
      this.foot=this.foot===1?-1:1;
      this.note(under?299:570,.155,.27,'noise',0,135,this.foot*.17);
      this.note(108,.104,.069,'sine',0,53);
    }
    if(under){
      const p=sim.position;
      for(const pool of springs){
        if(pool.still||dripAge(pool,t)>=Math.min(.15,t-(this.waterTime??t)))continue;
        const gain=Math.max(0,1-Math.hypot(pool.x-p.x,pool.z-p.z)/14);
        if(!gain)continue;
        const pan=panFrom(sim,pool);
        this.note(520,.16,.078*gain,'sine',0,1180,pan);
        this.note(2400,.17,.19*gain,'noise',0,620,pan);
        this.note(820,.23,.016*gain,'sine',.19,590,pan*.6);
      }
      const d=sim.game.run?.dragons.find(dragon=>dragon.y<-2);
      if(d&&!sim.game.won&&d.state!=='slain'){
        const step=wetStep(d),gain=Math.max(0,1-Math.hypot(d.x-p.x,d.z-p.z)/16);
        if(this.lastStep!=null&&step!==this.lastStep&&gain){
          this.note(145,.24,.16*gain,'noise',0,62,panFrom(sim,d));
          this.note(94,.2,.056*gain,'sine',0,38,panFrom(sim,d));
        }
        this.lastStep=step;
      }
    }
    this.waterTime=t;
    if(!under&&(!this.next||t>=this.next)){
      this.next=t+5+Math.random()*6;
      if(sim.position.z<151){
        this.note(87.3,3,.068,'sine');this.note(130.8,3,.032,'triangle',.21);
      }else for(let i=0;i<3;i++)this.note(1750+Math.random()*340,.16,.023,'sine',.13*i,2680);
    }
  }
}
