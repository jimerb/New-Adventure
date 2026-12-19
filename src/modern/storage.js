export const SAVE_KEY='adventure.modern.interactions.v2';
import { layoutPosition } from './layout.js';
import {easternX} from './eastern-layout.js';
import {compactPoint,roadPoint,ROAD_REVISION} from './surface-spacing.js';
import {BREADCRUMB_TARGETS} from './breadcrumbs.js';
import {BLUE_ROOMS} from './blue-layout.js';
import {preferences} from './temperament.js';
export const SETTINGS_KEY='adventure.modern.settings.v1';
export const DEFAULT_SETTINGS={sensitivity:1,stickSpeed:105,fov:65,invert:false,lantern:true,castleSigns:true,multiCarry:true,breadcrumbs:false,breadcrumbDestination:'white'};
export function readSettings(storage) {
  try {
    const s=JSON.parse(storage.getItem(SETTINGS_KEY));
    return {
      gameplay:preferences(s?.gameplay),
      shortTrail:s?.shortTrail===true,
      sensitivity:Math.max(.3,Math.min(2.5,Number(s?.sensitivity)||DEFAULT_SETTINGS.sensitivity)),
      stickSpeed:Number.isFinite(s?.stickSpeed)?Math.max(45,Math.min(240,s.stickSpeed)):DEFAULT_SETTINGS.stickSpeed,
      fov:Math.max(50,Math.min(85,Number(s?.fov)||65)),invert:s?.invert===true,lantern:s?.lantern!==false,
      castleSigns:typeof s?.castleSigns==='boolean'?s.castleSigns:DEFAULT_SETTINGS.castleSigns,
      multiCarry:s?.multiCarry!==false,
      breadcrumbs:s?.breadcrumbs===true,
      breadcrumbDestination:Object.hasOwn(BREADCRUMB_TARGETS,s?.breadcrumbDestination)?s.breadcrumbDestination:'white',
    };
  } catch {return {...DEFAULT_SETTINGS,gameplay:preferences(),shortTrail:false};}
}
export function readSave(storage,simulation) {
  try {
    const save=JSON.parse(storage.getItem(SAVE_KEY));
    if(save?.version==='map-1.1-interactions-2') {
      save.player=layoutPosition(save.player);
      for(const item of Object.values(save.game.items))if(item.position)item.position=layoutPosition(item.position);
      save.version='map-1.1-interactions-2-short-road';
    }
    if(save?.version==='map-1.1-interactions-2-short-road'&&simulation.geometry.version==='kingdom-blockout-3') {
      const newItems={'magic-dot':{id:'magic-dot',state:'loose',position:{x:15.5,y:0,z:65.5}},magnet:{id:'magnet',state:'loose',position:{x:220.5,y:0,z:440.5}}};
      save.game.items={...newItems,...save.game.items};save.game.gates={'G-Y':false,'G-W':false,'G-B':false,'S-DOT':false,...save.game.gates};
      save.version=simulation.geometry.version;
    }
    if(save?.version===simulation.geometry.version&&simulation.geometry.layoutRevision===ROAD_REVISION&&save.layoutRevision!==ROAD_REVISION){
      const revision=save.layoutRevision;
      // Unknown layouts may put an otherwise valid coordinate behind a lock.
      // Only apply the pre-gallery migrations to known historical saves.
      if(revision!=null&&!['white-maze-2','white-route-3','east-short-4','lower-region-5',
        'gold-audit-6','underground-7','lower-integrity-8','blue-joined-9',
        'surface-audit-10','three-road-11'].includes(revision))return null;
      const move=(p,valid)=>{
        if(!p)return p;
        p={...p};const road=p.y>-.2&&p.z>=266&&p.z<=275;
        if(!['surface-audit-10','three-road-11'].includes(revision)){
          if(!['east-short-4','lower-region-5','gold-audit-6','underground-7','lower-integrity-8','blue-joined-9'].includes(revision))p.x=easternX(p.x);
          if(p.y>-.2&&p.x>=125&&p.x<135&&p.z>275&&p.z<412)p=p.z>344?{...p,x:225.5,y:-5.2,z:377.5}:{...p,x:130.5,z:270.5};
          if(p.y>-.2&&p.z>=299&&p.x>=135&&p.x<236)p={...p,x:p.x+10,z:p.z-16,y:-5.2};
          if(p.y>-.2){
            const old=revision==='blue-joined-9'?[['04',70,164],['07',70,185],['06',70,206],['05',30,206],['08',110,185]]:simulation.geometry.previousBlueRooms.map(r=>[r.source_room,r.x,r.y]);
            const r=old.find(([,x,z])=>p.x>=x&&p.x<x+40&&p.z>=z&&p.z<z+21);
            if(r){const n=BLUE_ROOMS.find(([id])=>id===r[0]);p={...p,x:n[1]+p.x-r[1],z:n[2]+(p.z-r[2])*24/21};}
          }
          p=compactPoint(p);
        }
        if(revision!=='three-road-11')p=roadPoint(p);
        // The retired outer path was inside Black Castle, never inside
        // the Dot recess. Return to the nearer mouth of the new gallery.
        if(p.y>-.2&&(p.z<47||p.x<12&&p.z<95))p=p.z>=68?{...p,x:50.5,z:85.5}:{...p,x:72.5,z:63.5};
        if(valid(p))return p;
        const level=p.y<-2?1:0,candidates=[...simulation.geometry.floorLayers[level]].map(k=>{const [x,z]=k.split(',').map(Number);return {...p,x:x+.5,y:simulation.geometry.levels[level],z:z+.5};}).filter(q=>!road||q.z>=244&&q.z<=250);
        candidates.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));return candidates.find(valid)??p;
      };
      if(save.game?.items?.ladder?.wallId==='L-BLUE-ROUTE')save.game.items.ladder.wallId='L-01';
      for(const item of Object.values(save.game?.items??{}))if(item.state==='loose')item.position=move(item.position,p=>simulation.game.validLoose(p,item.id,save.game.items,save.game.gates));
      save.player=move(save.player,p=>simulation.canRestore(p,save.game?.gates));save.layoutRevision=ROAD_REVISION;
    }
    return save?.version===simulation.geometry.version&&simulation.canRestore(save.player,save.game?.gates)&&(!simulation.game||simulation.game.validSnapshot(save.game))?save:null;
  } catch{return null;}
}
export function savePosition(storage,simulation) {
  const player=simulation.game?.climb?.safe??(simulation.grounded?{...simulation.position,yaw:simulation.yaw,pitch:simulation.pitch}:simulation.safePosition);
  if(!simulation.canRestore(player))return false;
  const game=simulation.game?.snapshot();
  // Leave a previous good checkpoint untouched if a transient interaction
  // would create a save we cannot load again.
  if(simulation.game&&!simulation.game.validSnapshot(game))return false;
  storage.setItem(SAVE_KEY,JSON.stringify({version:simulation.geometry.version,layoutRevision:simulation.geometry.layoutRevision,player,game,savedAt:new Date().toISOString()}));
  return true;
}
export function restoreSave(simulation,save) {
  if(!save||save.version!==simulation.geometry.version||!simulation.canRestore(save.player,save.game?.gates))return false;
  if(simulation.game&&!simulation.game.restore(save.game))return false;
  simulation.teleport(save.player);return true;
}
