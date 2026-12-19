// x, z, two radii, depth below the ceiling. Water sits on the existing stone.
// A few leaks along the walking route, quiet stretches in between.
export const springs=[
  [208.4,277.6,1.36,1.48,4.2],[198.6,285.1,1.16,1.41,4.2],
  [185.2,305.8,1.59,2.22,4.2],[185.3,320.4,1.28,1.65,4.2],
  [191.5,336.4,1.57,1.94,4.2],[187,351.6,.84,1.18,4.2],
  [177.2,346.7,1.8,1.51,3.2],[167.6,350.4,2.72,1.83,3.2],
  [161.3,345.9,1.63,1.72,3.2],[155,355,2.51,1.82,3.2],
  [163,381.5,3.8,3.55,3.2,true],[252,353.5,2.03,1.8,3.2],
  [238.4,345.7,1.43,1.36,3.2]
].map(([x,z,w,h,height,still=false],i)=>({x,z,w,h,height,still,period:2.7+(i*7%11)*.19,offset:i*.93}));
export function dripAge(pool,t){
  return (t+pool.offset)%pool.period;
}
export function wetStep(d){
  return Math.floor(d.stride/Math.PI);
}
