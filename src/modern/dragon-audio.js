// Short mono effects. The throat is driven by irregular pulses of air and
// breath noise through three resonances, with a lower register for each den.
const duration={breath:1.38,roar:1.08,warn:.9,bite:.36,miss:.54,hurt:.58};
const peak={breath:.29,roar:.49,warn:.44,bite:.5,miss:.27,hurt:.55};
const clamp=x=>Math.min(1,Math.max(0,x));
const envelope=(t,on,attack,release)=>t<on?0:clamp((t-on)/attack)*Math.exp(-Math.max(0,t-on-attack)/release);
function resonator(rate,hz,width){
  const r=Math.exp(-Math.PI*width/rate);
  const a=2*r*Math.cos(2*Math.PI*hz/rate);
  let y1=0,y2=0;
  return x=>{
    const y=x+a*y1-r*r*y2;
    y2=y1;y1=y;
    return y*(1-r)*Math.sin(2*Math.PI*hz/rate);
  };
}

export function renderDragonSound(kind,index,rate){
  const length=duration[kind],samples=new Float32Array(Math.ceil(length*rate));
  const size=[1.13,.94,.79][index]??1;
  let seed=2397+index*4189+samples.length;
  const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648)-1;
  const chest=resonator(rate,355*size,135),mouth=resonator(rate,830*size,240);
  const air=resonator(rate,1670*size,580),click=resonator(rate,3410,960);
  let phase=0,jitter=0,rough=0,low=0,high=0,max=0;
  for(let i=0;i<samples.length;i++){
    const t=i/rate,u=t/length,w=noise();
    const env=(on,attack,release)=>envelope(t,on,attack,release);
    low+=.035*(w-low);
    high+=.32*(w-high);
    let y;
    if(kind==='bite'){
      // Rush of air, teeth meeting and a short rattle as the jaw closes.
      const impact=env(.061,.002,.039)+.55*env(.077,.001,.019)+.25*env(.114,.001,.02);
      y=air(w)*env(0,.047,.029)*.86+(click(w)*1.2+mouth(w)+w*.16)*impact
        +chest(w)*env(.054,.007,.054)*1.8+low*env(.066,.008,.05);
    }else if(kind==='hurt'){
      // A close, centered buckling impact followed by a softer body thump.
      // These transients stay audible on speakers with very little bass.
      const body=env(.006,.012,.086)+.56*env(.238,.016,.091);
      y=(chest(w)*.5+low*2.4)*body+(mouth(w)*.84+air(w)*.52)*env(.008,.015,.069)
        +Math.sin(2*Math.PI*(74*t-25*t*t))*.24*body;
    }else{
      const breath=kind==='breath',warn=kind==='warn',roar=kind==='roar';
      const effort=roar?env(0,.14,.43)+.33*env(.41,.06,.28):
        warn?env(.02,.51,.16):breath?env(.05,.28,.26)+.74*env(.62,.14,.33):env(0,.052,.196);
      const hz=size*(roar?96-52*u+14*Math.sin(11*u):warn?46+42*u:53-21*u);
      // Vary the spacing and strength of individual glottal pulses.
      phase+=hz*(1+jitter+.055*Math.sin(39*t)+.07*Math.sin(21*t))/rate;
      if(phase>=1){phase--;jitter=noise()*.16;rough=noise()*.39;}
      const pulse=(1+rough)*Math.exp(-phase*13)*Math.sin(phase*20);
      const rasp=(breath ? .12 : warn ? 1.12 : roar ? 1.55 : .35)*pulse;
      const drive=rasp+.56*high+.18*w;
      const hiss=(breath ? .58 : warn ? .38 : .21)*air(w);
      const growl=chest(drive)*1.4+mouth(drive)*.8+rasp*.32;
      y=Math.tanh(2.5*(growl+hiss+low*.32))*effort*(.88+.12*Math.cos(63*t+3*Math.sin(t*12)));
    }
    samples[i]=y*clamp((length-t)/.055);
    max=Math.max(max,Math.abs(samples[i]));
  }
  for(let i=0;i<samples.length;i++)samples[i]*=peak[kind]/max;
  return samples;
}

// Check the nearest living dragon on the same floor only at breathing intervals.
export function nearbyDragon(sim){
  const {game,position:p}=sim,run=game.run;
  if(!run||game.won||run.caught||game.climb)return null;
  let nearest=null,distance=24;
  for(const d of run.dragons){
    if(!['patrol','search','pursue'].includes(d.state)||Math.abs(p.y-d.y)>1.45)continue;
    const metres=Math.hypot(d.x-p.x,d.z-p.z);
    if(metres<distance){nearest=d;distance=metres;}
  }
  if(!nearest)return null;
  const clear=game.visible({...p,y:p.y+1.3},{...nearest,y:nearest.y+1.25},25);
  if(!clear&&distance>12)return null;
  return {source:nearest,gain:clamp((24-distance)/14)*(clear?1:.24),muffled:!clear};
}

export class DragonAudio{
  constructor(ctx,bus){
    this.ctx=ctx;this.bus=bus;this.cache=new Map();this.active=new Map();
  }
  stop(kind,immediate=false){
    const now=this.ctx.currentTime;
    for(const [node,voice] of this.active){
      if(kind&&voice.kind!==kind)continue;
      if(!immediate)voice.gain.gain.setTargetAtTime(0,now,.014);
      node.stop(immediate?now:now+.07);
      this.active.delete(node);
    }
  }
  play(kind,index,pan,level=1,seconds,muffled=false){
    const c=this.ctx,key=kind+index;
    let buffer=this.cache.get(key);
    if(!buffer){
      const data=renderDragonSound(kind,index,c.sampleRate);
      buffer=c.createBuffer(1,data.length,c.sampleRate);
      buffer.copyToChannel(data,0);this.cache.set(key,buffer);
    }
    if(kind!=='breath')this.stop('breath');
    if(kind==='roar'||kind==='warn')this.stop('roar');
    if(kind==='bite'||kind==='roar')this.stop('warn');
    const source=c.createBufferSource(),gain=c.createGain();
    source.buffer=buffer;
    source.playbackRate.value=seconds?buffer.duration/seconds:.96+.08*Math.random();
    gain.gain.value=level;
    source.connect(gain);
    let tail=gain;
    if(muffled){
      const filter=c.createBiquadFilter();filter.frequency.value=540;
      tail=tail.connect(filter);
    }
    if(c.createStereoPanner){
      const stereo=c.createStereoPanner();stereo.pan.value=pan;
      tail=tail.connect(stereo);
    }
    tail.connect(this.bus);
    this.active.set(source,{kind,gain});
    source.onended=()=>{this.active.delete(source);source.disconnect();gain.disconnect();tail.disconnect();};
    source.start();
  }
}
