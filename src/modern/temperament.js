// Order is shared by the settings controls and the three dens.
export const roles=['Guard','Patrol','Hunter'];
export const MAX_HEART_SECONDS=240;
export const defaults=Object.freeze({yorgle:0,grundle:1,rhindle:2,chaliceHunt:true,heartSeconds:20});
export const names=['yorgle','grundle','rhindle'];
export function preferences(value){
  const result={...defaults};
  for(const key of names)if(Number.isInteger(value?.[key])&&roles[value[key]])result[key]=value[key];
  if(value?.chaliceHunt===false)result.chaliceHunt=false;
  const seconds=value?.heartSeconds;
  if(Number.isInteger(seconds)&&seconds>=0&&seconds<=MAX_HEART_SECONDS)result.heartSeconds=seconds;
  return result;
}
export function temperament(prefs,index,carrying){
  return prefs[names[index]]+Number(carrying&&prefs.chaliceHunt);
}
export const huntDescriptions=['guards the den','patrols nearby rooms','hunts across rooms','hunts and searches longer'];
