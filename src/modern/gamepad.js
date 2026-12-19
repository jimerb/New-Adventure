// Browser "standard" mapping. Use the same action IDs as the keyboard, so a
// remap changes the physical key without changing the controller layout.
export const buttons = [
  ['Space','A'], ['KeyQ','B'], ['KeyE','X'], ['KeyR','Y'],
  ['ShiftLeft','LB'], ['KeyL','RB'], null, ['KeyF','RT'],
  ['KeyM','View'], ['Escape','Menu'], null, null, ['KeyB','D-pad ↑'], null,
  ['PreviousItem','D-pad ←'], ['NextItem','D-pad →'],
];
export const padLabels = {
  ...Object.fromEntries(buttons.filter(Boolean)),
  KeyW:'LS ↑', KeyS:'LS ↓', KeyA:'LS ←', KeyD:'LS →', Move:'LS', Look:'RS',
};

function stick(x=0,y=0,aim=false){
  const length=Math.hypot(x,y),dead=.18;
  if(!Number.isFinite(length)||length<=dead)return [0,0];
  // Remove drift radially and make fine adjustments near the centre easier.
  const fraction=(Math.min(length,1)-dead)/(1-dead);
  const scale=fraction*(aim ? .4+.6*fraction : 1)/length;
  return [x*scale,y*scale];
}

export function samplePad(pad){
  const [side,y]=stick(pad.axes[0],pad.axes[1]);
  const [rx,ry]=stick(pad.axes[2],pad.axes[3],true);
  const down=Array.from(pad.buttons,b=>Boolean(b?.pressed||b?.value>.5));
  return {index:pad.index??0,down,run:!!down[4],side,forward:-y,yaw:-rx,pitch:-ry};
}

// Keep edge detection alive in menus. Closing a panel with B, for example,
// must never also drop the item in the first frame of play.
export function gamepadReader(){
  let previous=new Map(),selected=null;
  return function read(pads,focused=true){
    const current=new Map();
    let next=null,bestScore=-1;
    for(const pad of pads??[]){
      if(!pad||pad.connected===false||pad.mapping!=='standard')continue;
      const sample=samplePad(pad),old=previous.get(sample.index);
      sample.pressed=[];
      if(focused)sample.down.forEach((down,i)=>{
        if(down&&!old?.down[i])sample.pressed.push(i);
      });
      sample.active=focused&&Boolean(sample.pressed.length||sample.side||sample.forward||sample.yaw||sample.pitch||sample.run);
      current.set(sample.index,sample);
      // A fresh press takes precedence over a held stick on another pad.
      const score=(sample.pressed.length?4:0)+(sample.active?2:0)+(sample.index===selected?1:0);
      if(score>bestScore){next=sample;bestScore=score;}
    }
    const disconnected=selected!==null&&!current.has(selected);
    previous=current;
    selected=next?.index??null;
    return {pad:next,disconnected};
  };
}

// The action list and the castle row are separate groups on Pause.
// Keep every button reachable by stepping through, and let a right press
// cross directly to the gates from any action.
export function menuNeighbor(ids,current,delta,horizontal,columns=1){
  const at=ids.indexOf(current),firstGate=ids.indexOf('jump-yellow');
  const footer=ids.indexOf('tools-back');
  if(footer>0&&!horizontal){
    // Each footer button serves its half of the two- or four-column grid.
    if(at>=footer){
      const column=at===footer?0:columns-1;
      return ids[(delta>0?0:footer-columns)+column];
    }
    const next=at+delta*columns;
    if(next>=0&&next<footer)return ids[next];
    return ids[footer+Number(at%columns>=columns/2)];
  }
  if(horizontal&&firstGate>0&&ids.includes('resume')){
    if(at<firstGate&&delta>0)return ids[firstGate];
    if(at===firstGate&&delta<0)return 'resume';
  }
  return ids[(at+delta+ids.length)%ids.length];
}

export function focusNeighbor(panel,items,current,delta,horizontal){
  const columns=panel.id==='tools'?Number(getComputedStyle(panel.querySelector('#give-item')).getPropertyValue('--columns')):1;
  const next=menuNeighbor(items.map(item=>item.id),current.id,delta,horizontal,columns);
  document.getElementById(next).focus({preventScroll:true});
}

// Up and down move between controls. Left and right edit the selected
// value directly, without trying to open a browser-native dropdown.
export function menuNavigation(){
  let lastDirection=null,repeatAt=0;
  return function navigate(panel,pad,now){
    const direction=[12,13,14,15].find(i=>pad.down[i]);
    if(direction==null&&!pad.pressed.includes(0)&&panel.contains(document.activeElement)){
      lastDirection=null;return;
    }
    const items=Array.from(panel.querySelectorAll('button, select, input, summary'))
      .filter(el=>!el.disabled&&el.getClientRects().length&&!el.closest('[data-keyboard-only]'));
    if(!items.length)return;
    const focus=el=>{
      el.focus({preventScroll:true});
      el.scrollIntoView({block:'nearest',inline:'nearest'});
    };
    let index=items.indexOf(document.activeElement);
    if(index<0){
      index=Math.max(0,items.findIndex(el=>['continue-game','new-game','begin','resume','explore','walk-to'].includes(el.id)));
      focus(items[index]);
    }
    const el=items[index],select=el.tagName==='SELECT',range=el.type==='range';
    const fresh=direction!==lastDirection||pad.pressed.includes(direction);
    lastDirection=direction;
    if(pad.pressed.includes(0)){
      if(select)changeOption(el,1);
      else if(!range)el.click();
      return;
    }
    if(direction==null||!fresh&&now<repeatAt)return;
    repeatAt=now+(fresh?400:130);
    const delta=direction%2===0?-1:1;
    if(direction>=14&&el.getAttribute('role')==='tab'){
      const tabs=Array.from(el.parentElement.querySelectorAll('[role="tab"]'));
      tabs[(tabs.indexOf(el)+delta+tabs.length)%tabs.length].click();
    }else if(direction>=14&&select)changeOption(el,delta);
    else if(direction>=14&&range){
      delta>0?el.stepUp():el.stepDown();
      el.dispatchEvent(new Event('input',{bubbles:true}));
    }else if(['pause','travel','tools'].includes(panel.id)){
      focusNeighbor(panel,items,el,delta,direction>=14);
    }else focus(items[(index+delta+items.length)%items.length]);
  };
}

function changeOption(el,delta){
  if(!el.options.length)return;
  el.selectedIndex=(el.selectedIndex+delta+el.options.length)%el.options.length;
  el.dispatchEvent(new Event('change',{bubbles:true}));
}
