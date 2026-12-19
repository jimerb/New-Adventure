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
        this.noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate);
        const data=this.noise.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
        const wind=c.createBufferSource();wind.buffer=this.noise;wind.loop=true;
        this.filter=c.createBiquadFilter();this.filter.frequency.value=420;
        const gain=c.createGain();gain.gain.value=.115;
        wind.connect(this.filter).connect(gain).connect(this.bus);wind.start();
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
  hush(){this.ctx?.suspend().catch(()=>{});}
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
  play(id,sim){
    if(!this.ctx)return;
    const run=sim?.game.run;
    const bat=id==='bat'||id==='theft'?panFrom(sim,run?.bat):0;
    const melody={
      embark:[294,440,587,659,880],chime:[587,880],pickup:[523,784],drop:[392,294],
      gate:[220,330,440,523,659],secret:[440,659,880,784,1175,1319],
      victory:[294,370,440,587,740,659,880,1175],return:[196,294,392],bat:[1175,1568,1175],
      theft:[988,784,659,587],slain:[147,294,440,587],caught:[220,185,147,110],miss:[294,440],
      star:[659,988,1318],starlight:[659,988,1175,1318,1568,1976],
    }[id];
    melody?.forEach((hz,i)=>{
      this.note(hz,.75,.134,'triangle',i*.115,hz,bat);
      this.note(hz*2,.22,.018,'square',i*.115+.035,hz*2,bat);
      if(id==='victory'||id==='secret'||id==='starlight')this.note(hz/2,1.65,.082,'sine',i*.116+.05);
    });
    if(id==='roar'||id==='warn'){
      const index=run?.dragons.findIndex(d=>d.state===(id==='warn'?'windup':'notice'))??-1;
      const pan=panFrom(sim,run?.dragons[index]),pitch=[1.12,.84,.68][index]??1;
      this.note(132*pitch,.89,.118,'sawtooth',0,49*pitch,pan);
      this.note(407*pitch,.91,.94,'noise',0,85*pitch,pan);
      this.note(98*pitch,.72,.155,'triangle',.098,47*pitch,pan);
      if(id==='warn')this.note(784,.34,.081,'square',.11,440,pan);
    }
    if(id==='bite'||id==='caught'||id==='gate'){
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
      const source=run?.dragons.find(d=>d.state==='rear'||d.shock>0);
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
    if(id==='hurt'){
      this.note(98,.38,.24,'triangle',0,47);
      this.note(86,.39,.18,'sine',.25,51);
    }
    if(id==='mend')this.note(659,.65,.082,'sine',0,784);
    if(id==='hop')this.note(175,.17,.075,'sine',0,309);
    if(id==='lantern')this.note(2100,.09,.14,'noise');
  }
  step(sim){
    if(!this.ctx)return;
    const t=sim.ticks/60,under=sim.position.y<-2;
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
    if(!this.next||t>=this.next){
      this.next=t+5+Math.random()*6;
      if(under){
        const pan=Math.random()*1.24-.62;
        this.note(580,.44,.043,'sine',0,1210,pan);
        this.note(580,.53,.015,'sine',.24,1210,-pan);
      }else if(sim.position.z<151){
        this.note(87.3,3,.068,'sine');this.note(130.8,3,.032,'triangle',.21);
      }else for(let i=0;i<3;i++)this.note(1750+Math.random()*340,.16,.023,'sine',.13*i,2680);
    }
  }
}
