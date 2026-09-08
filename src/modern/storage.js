export const SAVE_KEY='adventure.modern.movement.v1';
export const SETTINGS_KEY='adventure.modern.settings.v1';
export const DEFAULT_SETTINGS={sensitivity:1,fov:65,invert:false,lantern:true};
export function readSettings(storage) {
  try {
    const s=JSON.parse(storage.getItem(SETTINGS_KEY));
    return {sensitivity:Math.max(0.3,Math.min(2.5,Number(s?.sensitivity)||1)),fov:Math.max(50,Math.min(85,Number(s?.fov)||65)),invert:s?.invert===true,lantern:s?.lantern!==false};
  } catch {return {...DEFAULT_SETTINGS};}
}
export function readSave(storage,simulation) {
  try {const save=JSON.parse(storage.getItem(SAVE_KEY));return save?.version===simulation.geometry.version&&simulation.canRestore(save.player)?save:null;} catch{return null;}
}
export function savePosition(storage,simulation) {
  const player={...simulation.position,yaw:simulation.yaw,pitch:simulation.pitch};
  if(!simulation.grounded||!simulation.canRestore(player))return false;
  storage.setItem(SAVE_KEY,JSON.stringify({version:simulation.geometry.version,player,savedAt:new Date().toISOString()}));return true;
}
