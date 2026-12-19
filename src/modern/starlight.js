// Fallen stars are discoveries carried in the lantern. They never take up
// the player's hand, block an item spawn or change a quest dependency.
export const STARS=[
  {room:'MAG',label:'Blue room',x:163,y:-5.2,z:381.5,color:0x71dfff,sign:1},
  {room:'PURPLE',label:'Purple room',x:258,y:-5.2,z:326.5,color:0xd5a2ff,sign:-1},
  {room:'ORANGE',label:'Orange room',x:258,y:-5.2,z:381.5,color:0xffad5b,sign:1},
];
export const lanternReach={normal:13,upgraded:22};
export const reachFor=run=>lanternReach.normal+3*(run?.stars?.length??0);
export const completed=run=>run?.stars?.length===STARS.length;
export const remaining=run=>STARS.filter(star=>!run?.stars?.includes(star.room));
export function validStars(stars){
  if(stars===undefined)return true; // Earlier saves have an unlit lantern.
  return Array.isArray(stars)&&stars.length<=STARS.length&&new Set(stars).size===stars.length
    &&stars.every(name=>STARS.some(star=>star.room===name));
}
export function collectStar(game){
  const {run,sim}=game;
  if(!run||completed(run))return;
  const p=sim.position;
  if(p.y>-4||p.z<318||game.climb)return;
  const star=STARS.find(a=>Math.hypot(a.x-p.x,a.z-p.z)<1.55&&Math.abs(a.y-p.y)<.9);
  if(!star||run.stars?.includes(star.room))return;
  (run.stars??=[]).push(star.room);
  const next=remaining(run).map(a=>a.label);
  if(!next.length)game.emit('starlight','All three stars! Your lantern now shines farther underground.');
  else game.emit('star','Lantern star '+run.stars.length+' of 3 · Light reaches '+reachFor(run)+' metres.');
}
