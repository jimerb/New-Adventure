export const SAVE_KEY='adventure.modern.interactions.v2';
import { layoutPosition } from './layout.js';
import {easternX} from './eastern-layout.js';
import {bluePosition} from './blue-layout.js';
import {compactPoint} from './surface-spacing.js';
import {BLUE_ROOMS} from './blue-layout.js';
export const SETTINGS_KEY='adventure.modern.settings.v1';
export const DEFAULT_SETTINGS={sensitivity:1,fov:65,invert:false,lantern:true,breadcrumbs:false,breadcrumbDestination:'white'};
export function readSettings(storage) {
  try {
    const s=JSON.parse(storage.getItem(SETTINGS_KEY));
    return {sensitivity:Math.max(0.3,Math.min(2.5,Number(s?.sensitivity)||1)),fov:Math.max(50,Math.min(85,Number(s?.fov)||65)),invert:s?.invert===true,lantern:s?.lantern!==false,breadcrumbs:s?.breadcrumbs===true,breadcrumbDestination:['white','maze','yellow','surface','blue','blue-ladder'].includes(s?.breadcrumbDestination)?s.breadcrumbDestination:'white'};
  } catch {return {...DEFAULT_SETTINGS};}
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
    if(save?.version===simulation.geometry.version&&simulation.geometry.layoutRevision==='surface-audit-10'&&save.layoutRevision!=='surface-audit-10'){
      const revision=save.layoutRevision;
      const move=(p,valid)=>{
        if(!p)return p;
        p={...p};const road=p.y>-.2&&p.z>=266&&p.z<=275;
        if(!['east-short-4','lower-region-5','gold-audit-6','underground-7','lower-integrity-8','blue-joined-9'].includes(revision))p.x=easternX(p.x);
        if(p.y>-.2&&p.x>=125&&p.x<135&&p.z>275&&p.z<412)p=p.z>344?{...p,x:225.5,y:-5.2,z:377.5}:{...p,x:130.5,z:270.5};
        if(p.y>-.2&&p.z>=299&&p.x>=135&&p.x<236)p={...p,x:p.x+10,z:p.z-16,y:-5.2};
        if(p.y>-.2){
          const old=revision==='blue-joined-9'?[['04',70,164],['07',70,185],['06',70,206],['05',30,206],['08',110,185]]:simulation.geometry.previousBlueRooms.map(r=>[r.source_room,r.x,r.y]);
          const r=old.find(([,x,z])=>p.x>=x&&p.x<x+40&&p.z>=z&&p.z<z+21);
          if(r){const n=BLUE_ROOMS.find(([id])=>id===r[0]);p={...p,x:n[1]+p.x-r[1],z:n[2]+(p.z-r[2])*24/21};}
        }
        p=compactPoint(p);if(valid(p))return p;
        const level=p.y<-2?1:0,candidates=[...simulation.geometry.floorLayers[level]].map(k=>{const [x,z]=k.split(',').map(Number);return {...p,x:x+.5,y:simulation.geometry.levels[level],z:z+.5};}).filter(q=>!road||q.z>=244&&q.z<=250);
        candidates.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));return candidates.find(valid)??p;
      };
      if(save.game?.items?.ladder?.wallId==='L-BLUE-ROUTE')save.game.items.ladder.wallId='L-01';
      for(const item of Object.values(save.game?.items??{}))if(item.state==='loose')item.position=move(item.position,p=>simulation.game.validLoose(p,item.id,save.game.items,save.game.gates));
      save.player=move(save.player,p=>simulation.canRestore(p,save.game?.gates));save.layoutRevision='surface-audit-10';
    }
    if(save?.version===simulation.geometry.version&&save.layoutRevision!==simulation.geometry.layoutRevision&&simulation.geometry.layoutRevision) {
      if(!['east-short-4','lower-region-5','gold-audit-6','underground-7','lower-integrity-8','blue-joined-9'].includes(save.layoutRevision)){
        if(save.player)save.player.x=easternX(save.player.x);
        for(const item of Object.values(save.game?.items??{}))if(item.position)item.position.x=easternX(item.position.x);
      }
      const removed=p=>p&&Math.abs(p.y)<.1&&simulation.geometry.removedCauseway?.some(r=>p.x>r.x-.3&&p.x<r.x+r.w+.3&&p.z>r.z-.3&&p.z<r.z+r.d+.3);
      const affected=p=>p&&Math.abs(p.y)<.1&&simulation.geometry.migrationAreas.some(r=>p.x>r.x-.3&&p.x<r.x+r.w+.3&&p.z>r.z-.3&&p.z<r.z+r.d+.3);
      const relocate=(p,valid)=>{
        if(p&&simulation.geometry.previousBlueRooms&&Math.abs(p.y)<.2&&p.x<185&&p.z>=130&&p.z<=275){
          p=bluePosition(p,simulation.geometry.previousBlueRooms);
          if(valid(p))return p;
          const candidates=[...simulation.geometry.floorLayers[0]].map(k=>{const [x,z]=k.split(',').map(Number);return {...p,x:x+.5,y:0,z:z+.5};}).filter(q=>q.x<185&&q.z>=130&&q.z<=275);
          candidates.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));return candidates.find(valid)??p;
        }
        if(p&&['underground-7','lower-integrity-8','blue-joined-9'].includes(simulation.geometry.layoutRevision)){
          if(p.y>-2&&p.x>=135&&p.x<236&&p.z>=299&&p.z<382)p={...p,x:p.x+10,z:p.z-16,y:-5.2};
          else if(p.y>-2&&p.x>=195&&p.z>=290){
            const regions=[{x:205,z:430,w:30,d:20,nx:205,nz:389},{x:305,z:431,w:35,d:19,nx:300,nz:389},{x:305,z:363,w:35,d:68,nx:300,nz:365},{x:305,z:335,w:35,d:28,nx:300,nz:341},{x:205,z:381,w:35,d:38,nx:205,nz:365}];
            const r=regions.find(r=>p.x>=r.x&&p.x<r.x+r.w&&p.z>=r.z&&p.z<r.z+r.d);
            p=r?{...p,x:r.nx+(p.x-r.x)*40/r.w,z:r.nz+(p.z-r.z)*24/r.d,y:-5.2}:{...p,y:-5.2};
          }
          if(p.y<-2&&p.x>130&&p.z>280){
            if(valid(p))return p;
            const candidates=[...simulation.geometry.floorLayers[1]].map(k=>{const [x,z]=k.split(',').map(Number);return {...p,x:x+.5,y:-5.2,z:z+.5};}).filter(q=>q.x>130&&q.z>280);
            candidates.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));return candidates.find(valid)??p;
          }
        }
        if(p&&simulation.geometry.layoutRevision==='gold-audit-6'&&p.y<-2&&p.x>230){
          if(valid(p))return p;
          const candidates=[...simulation.geometry.floorLayers[1]].map(k=>{const [x,z]=k.split(',').map(Number);return {...p,x:x+.5,y:-5.2,z:z+.5};}).filter(q=>q.x>230&&valid(q));
          candidates.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));return candidates[0]??p;
        }
        if(p&&p.y>=-2&&p.x>=268&&p.x<=273&&p.z>374&&p.z<413&&!valid(p)){
          for(let x=242.5;x<=248.5;x++)for(let z=384.5;z<=386.5;z++){const q={...p,x,y:.015,z};if(valid(q))return q;}
        }
        if(p&&Math.abs(p.y)<.1&&p.x<60&&p.z>=266&&p.z<=275){
          for(let x=61.5;x<67;x++)for(let z=268.5;z<273;z++){const q={...p,x,z};if(valid(q))return q;}
        }
        if(removed(p)){
          const ends=p.z<344?[{x:130.5,z:271.5},{x:215.5,z:415.5}]:[{x:215.5,z:415.5},{x:130.5,z:271.5}];
          for(const end of ends)for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){const q={...p,x:end.x+dx,z:end.z+dz};if(end.z>300&&simulation.geometry.lowerTargets){q.x=225+dx;q.z=377+dz;q.y=-5.2;}if(valid(q))return q;}
        }
        if(valid(p)||!affected(p))return p;
        const candidates=[];
        for(let dx=-5;dx<=5;dx++)for(let dz=-5;dz<=5;dz++){const q={...p,x:Math.floor(p.x)+dx+.5,z:Math.floor(p.z)+dz+.5};if(valid(q))candidates.push(q);}
        candidates.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));return candidates[0]??p;
      };
      for(const item of Object.values(save.game?.items??{}))if(item.state==='loose')item.position=relocate(item.position,p=>simulation.game.validLoose(p,item.id,save.game.items,save.game.gates));
      save.player=relocate(save.player,p=>simulation.canRestore(p,save.game?.gates));save.layoutRevision=simulation.geometry.layoutRevision;
    }
    return save?.version===simulation.geometry.version&&simulation.canRestore(save.player,save.game?.gates)&&(!simulation.game||simulation.game.validSnapshot(save.game))?save:null;
  } catch{return null;}
}
export function savePosition(storage,simulation) {
  const player=simulation.game?.climb?.safe??(simulation.grounded?{...simulation.position,yaw:simulation.yaw,pitch:simulation.pitch}:simulation.safePosition);
  if(!simulation.canRestore(player))return false;
  storage.setItem(SAVE_KEY,JSON.stringify({version:simulation.geometry.version,layoutRevision:simulation.geometry.layoutRevision,player,game:simulation.game?.snapshot(),savedAt:new Date().toISOString()}));return true;
}
export function restoreSave(simulation,save) {
  if(!save||save.version!==simulation.geometry.version||!simulation.canRestore(save.player,save.game?.gates))return false;
  if(simulation.game&&!simulation.game.restore(save.game))return false;
  simulation.teleport(save.player);return true;
}
