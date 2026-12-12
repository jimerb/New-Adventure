// Local times have meaning only within the same layout and challenge.
const KEY='adventure.records.v1';
export function recordFinish(storage,run){
  if(!run||run.assisted||!Number.isFinite(run.elapsed)||run.elapsed<=0)return null;
  try{
    const raw=JSON.parse(storage.getItem(KEY));
    const valid=Array.isArray(raw)?raw.filter(row=>row&&typeof row.id==='string'&&Number.isFinite(row.time)&&row.time>0):[];
    const id=JSON.stringify([run.version,run.mode,run.seed]);
    const previous=valid.find(row=>row.id===id)?.time;
    const time=Math.min(previous??Infinity,run.elapsed);
    const records=[{id,time},...valid.filter(row=>row.id!==id)].slice(0,50);
    storage.setItem(KEY,JSON.stringify(records));
    return {time,first:previous===undefined,improved:previous!==undefined&&run.elapsed<previous};
  }catch{return null;}
}
