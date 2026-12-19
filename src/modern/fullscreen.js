// Keep the whole document in full screen so the HUD, atlas and pause
// controls remain available. The browser may also exit on its own.
export function fullscreen(){
  const buttons=document.querySelectorAll('[data-fullscreen]');
  const note=document.getElementById('screen-note');
  let timer;
  function report(message){
    clearTimeout(timer);
    note.textContent=message;note.hidden=false;
    timer=setTimeout(()=>{note.hidden=true;},4000);
  }
  function sync(){
    const full=!!document.fullscreenElement;
    for(const el of buttons){
      el.setAttribute('aria-pressed',String(full));
      const label=el.querySelector('[data-screen-label]')??el;
      label.textContent=full?'Exit full screen':'Full screen';
      if(el.querySelector('kbd'))continue;
      const key=document.createElement('kbd');key.textContent='F10';
      el.append(' ',key);
    }
    document.getElementById('leave-screen').hidden=!full;
    note.hidden=true;
  }
  async function toggle(){
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else if(document.fullscreenEnabled===false||!document.documentElement.requestFullscreen){
        report('Full screen is unavailable here. Open the game in a separate browser window.');
      }else await document.documentElement.requestFullscreen();
    }catch{
      report(document.fullscreenElement?'Press Esc to leave full screen.':'Full screen was blocked. Press F10 or click Full screen in a browser tab.');
    }
  }
  for(const el of buttons)el.addEventListener('click',toggle);
  document.addEventListener('fullscreenchange',sync);
  sync();
  return toggle;
}
