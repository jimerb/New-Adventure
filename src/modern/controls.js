import {buttons,gamepadReader,menuNavigation,padLabels} from './gamepad.js';

const defaults={
  KeyW:'Forward',KeyS:'Back',KeyA:'Left',KeyD:'Right',ShiftLeft:'Run',Space:'Jump',
  KeyE:'Use',KeyF:'Strike',KeyQ:'Drop',KeyR:'Fold',KeyL:'Lantern',KeyB:'Trail',KeyM:'Map',KeyG:'Give item',
};
const label=code=>code.replace(/^Key|^Digit/,'').replace('ShiftLeft','Shift');
const valid=/^(Key[A-Z]|Digit[0-9]|ShiftLeft|Space)$/;
export function readBindings(storage){
  try{
    const source=JSON.parse(storage.getItem('adventure.controls.v1'));
    if(!source||typeof source!=='object')return {};
    const used=new Set(),mapping={};
    for(const id of Object.keys(defaults)){
      const key=source[id]??id;
      if(typeof key!=='string'||!valid.test(key)||used.has(key))return {};
      used.add(key);
      if(id!==key)mapping[id]=key;
    }
    return mapping;
  }catch{return {};}
}
export function promptText(text,mapping={},pad=false){
  return text.replace(/\b([EFQRWSBGM]|Space)\b/g,(_,letter)=>{
    const id=letter==='Space'?'Space':'Key'+letter;
    return pad&&padLabels[id]||label(mapping[id]??id);
  });
}

export function controls(storage,press,onDisconnect){
  let mapping=readBindings(storage),waiting=null,usingPad=false,connection='';
  const key=id=>mapping[id]??id;
  const code=physical=>Object.keys(defaults).find(id=>key(id)===physical)??(Object.hasOwn(defaults,physical)?'':physical);
  const read=gamepadReader(),navigate=menuNavigation();
  const layout=document.getElementById('control-layout');
  const indicators=layout.querySelectorAll('[data-button]');
  const left=document.getElementById('stick-left'),right=document.getElementById('stick-right');
  function moveStick(el,x,y){
    const transform='translate('+Math.round(x*10)+' '+Math.round(y*10)+')';
    if(el.getAttribute('transform')!==transform)el.setAttribute('transform',transform);
    el.classList.toggle('moving',Boolean(x||y));
  }
  function preview(pad){
    moveStick(left,pad?.side||0,-pad?.forward||0);
    moveStick(right,-pad?.yaw||0,-pad?.pitch||0);
    for(const node of indicators)node.classList.toggle('pressed',!!pad?.down[node.dataset.button]);
  }

  function paintHints(){
    for(const tag of document.querySelectorAll('[data-key]')){
      const id=tag.dataset.key;
      const keyboard=id==='Move'?['KeyW','KeyA','KeyS','KeyD'].map(k=>label(key(k))).join(' '):
        id==='Look'?'Mouse':id==='Escape'?'Esc':label(key(id));
      tag.textContent=usingPad&&padLabels[id]||keyboard;
    }
  }
  function usePad(value){
    if(usingPad===value)return;
    usingPad=value;
    document.body.classList.toggle('using-pad',usingPad);
    paintHints();
  }
  function paint(){
    const out=document.getElementById('bindings');out.replaceChildren();
    for(const [id,name] of Object.entries(defaults)){
      const button=document.createElement('button');button.textContent=name+' · '+(waiting===id?'…':label(key(id)));
      button.onclick=()=>{waiting=id;paint();};out.append(button);
    }
    paintHints();
    try{storage.setItem('adventure.controls.v1',JSON.stringify(mapping));}catch{}
  }
  function remap(ev){
    if(!waiting)return false;
    if(!ev.repeat&&valid.test(ev.code)){
      const other=code(ev.code);if(defaults[other])mapping[other]=key(waiting);
      mapping[waiting]=ev.code;
    }
    waiting=null;paint();ev.preventDefault();return true;
  }
  function poll(mode){
    let pads;
    // Permissions Policy in an embedded browser can block even reading pads.
    try{pads=navigator.getGamepads?.();}catch{}
    const focused=!document.hidden&&document.hasFocus();
    const {pad,disconnected}=read(pads,focused);
    const testing=mode==='settings'&&layout.open;
    if(testing)preview(focused?pad:null);
    const status=pad?'Controller connected':pads?'Press a button on your Xbox controller to connect':
      'Controller access unavailable here. Try opening the game in a browser tab.';
    if(connection!==status){
      connection=status;
      for(const tag of document.querySelectorAll('[data-pad-status]')){
        tag.textContent=status;
      }
    }
    if(disconnected&&usingPad){
      usePad(false);
      if(mode==='play')onDisconnect();
      return {};
    }
    if(!pad||!focused)return {};
    if(pad.active)usePad(true);
    if(!usingPad)return {};
    const tapped=i=>pad.pressed.includes(i);
    if(testing){
      // Preview buttons without navigating, changing settings or using items.
      if(tapped(1)||tapped(9)){
        layout.open=false;
        document.getElementById('show-layout').focus();
      }
    }else if(mode==='classic'){
      if(tapped(9)||tapped(1))document.getElementById('classic-back').click();
    }else if(mode==='tools'&&tapped(9)){
      press('KeyG');
    }else if(tapped(9)){
      press('Escape');
    }else if(tapped(8)&&['play','pause','map','menu'].includes(mode)){
      press('KeyM');
    }else if(mode==='play'){
      for(const i of pad.pressed){
        const id=buttons[i]?.[0];
        if(id&&id!=='ShiftLeft')press(id);
      }
    }else if(tapped(1)){
      if(mode==='victory')document.getElementById('finish').click();
      else press('Escape');
    }else if(mode==='map'&&(tapped(4)||tapped(5)||tapped(3))){
      document.getElementById(tapped(3)?'locate':tapped(4)?'zoom-out':'zoom-in').click();
    }else if(mode!=='tour'){
      const panel=document.getElementById(mode==='map'?'map-panel':mode);
      if(panel)navigate(panel,pad,performance.now());
    }
    return pad;
  }
  document.getElementById('reset-keys').onclick=()=>{mapping={};waiting=null;paint();};
  paint();
  return {
    code,poll,remap,reset:()=>{waiting=null;paint();},
    slotLabel:n=>code('Digit'+n)==='Digit'+n?String(n):'N'+n,
    get usingPad(){return usingPad;},keyboard:()=>usePad(false),
    hint:text=>promptText(text,mapping,usingPad),
  };
}
