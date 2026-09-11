export function compassHeading(yaw) {
  const degrees=((Math.round(-yaw*180/Math.PI)%360)+360)%360;
  const direction=['N','NE','E','SE','S','SW','W','NW'][Math.round(degrees/45)%8];
  return {degrees,direction,needleRotation:-yaw*180/Math.PI};
}
