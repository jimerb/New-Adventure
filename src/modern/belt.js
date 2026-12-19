import {ITEM_DEFS,SLOT_COUNT} from './interactions.js';

// Treat a wheel notch as a single step, and collect the smaller pixel deltas
// from precision touchpads. Ignore the tail of a flick and reset on reversal.
export function wheelStep(){
  let total=0,last=-Infinity,stepped=-Infinity;
  return ({deltaY,deltaMode,timeStamp})=>{
    if(timeStamp-last>150||total*deltaY<0)total=0;
    last=timeStamp;
    if(deltaMode||Math.abs(deltaY)>=60){
      total=0;stepped=last;return Math.sign(deltaY);
    }
    if(last-stepped<100)return 0;
    total+=deltaY;
    if(Math.abs(total)<36)return 0;
    total=0;stepped=last;return Math.sign(deltaY);
  };
}

const key='<g transform="rotate(42 16 16)"><circle cx="16" cy="8" r="5.5" stroke-width="3"/><path d="M16 14V29m0-3h5m-5-5h4" stroke-width="3"/></g>';
const icons={
  'white-key':key,'black-key':key,'yellow-key':key,
  sword:'<g transform="rotate(40 16 16)"><path d="M16 1l3 5-1 15h-4L13 6Z" fill="currentColor"/><path d="M10 21h12m-6 0v9m-2-1h4" stroke="#efb867" stroke-width="2.6"/></g>',
  ladder:'<path d="M9 3v26M23 3v26M9 6h14M9 13h14M9 20h14M9 27h14" transform="rotate(18 16 16)" stroke-width="2.7"/>',
  chalice:'<path d="M7 4h18q0 14-9 14T7 4Z" fill="currentColor"/><path d="M16 18v9m-7 1h14M7 7H3q0 8 9 8m13-8h4q0 8-9 8"/>',
  magnet:'<path d="M7 6v11a9 9 0 0 0 18 0V6" stroke-width="6" stroke-linecap="butt"/><path d="M7 4v7m18-7v7" stroke="#ebeeeb" stroke-width="6" stroke-linecap="butt"/>',
  'magic-dot':'<path d="M16 2l3 11 11 3-11 3-3 11-3-11-11-3 11-3Z" fill="currentColor"/>',
};
const ink={ladder:'#eabc7f','black-key':'#222033',magnet:'#f27655','yellow-key':'#ffcd43'};

export function itemBelt(select){
  const belt=document.getElementById('belt'),row=document.getElementById('slots'),help=document.getElementById('switch-help');
  const buttons=Array.from({length:SLOT_COUNT},(_,i)=>{
    const b=document.createElement('button');
    b.type='button';b.onclick=()=>select(i+1);
    b.innerHTML='<kbd></kbd><svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"></svg>';
    row.append(b);return b;
  });
  return (game,bindings,reminders)=>{
    const slots=game.slots,selected=game.held?.id;
    const visible=game.multiCarry||slots.filter(Boolean).length>1;
    if(belt.hidden===visible)belt.hidden=!visible;
    if(!visible)return;
    const pad=bindings.usingPad;
    const hint=pad?'D-pad ← →  Switch':'Wheel  ·  Switch';
    if(help.textContent!==hint)help.textContent=hint;
    if(help.hidden===reminders)help.hidden=!reminders;
    buttons.forEach((b,i)=>{
      const id=slots[i],label=pad?String(i+1):bindings.slotLabel(i+1);
      if(b.firstChild.textContent!==label)b.firstChild.textContent=label;
      if(b.dataset.item!==(id??'')){
        b.dataset.item=id??'';
        b.lastChild.innerHTML=icons[id]??'';
        b.style.color=id?(ink[id]??'#'+ITEM_DEFS[id].color.toString(16).padStart(6,'0')):'';
        b.title='Slot '+(i+1)+' · '+(id?ITEM_DEFS[id].name:'Empty');
        b.setAttribute('aria-label',b.title);
      }
      const active=String(id===selected);
      if(b.getAttribute('aria-pressed')!==active)b.setAttribute('aria-pressed',active);
      const disabled=!id||!!game.climb||!!game.run?.caught;
      if(b.disabled!==disabled)b.disabled=disabled;
    });
  };
}
