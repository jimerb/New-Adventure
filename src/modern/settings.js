import {portrait} from './pause.js';
import {DENS} from './encounters.js';
import {defaults,roles,names,huntDescriptions,temperament,MAX_HEART_SECONDS} from './temperament.js';

export function settingsTabs(settings,persist,resetBindings){
  const $=id=>document.getElementById(id);
  const tabs=[$('general-tab'),$('gameplay-tab')];
  function select(tab){
    $('control-layout').open=false;
    resetBindings();
    for(const t of tabs){
      const chosen=t===tab;
      t.setAttribute('aria-selected',String(chosen));
      t.tabIndex=chosen?0:-1;
      $(t.getAttribute('aria-controls')).hidden=!chosen;
    }
    tab.focus({preventScroll:true});
    $('settings').querySelector('.panel').scrollTop=0;
  }
  for(const tab of tabs){
    tab.onclick=()=>select(tab);
    tab.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
      e.preventDefault();
      select(e.key==='Home'?tabs[0]:e.key==='End'?tabs[1]:tabs[1-tabs.indexOf(tab)]);
    };
  }
  const prefs=settings.gameplay;
  const recovery=$('heart-seconds');
  recovery.max=MAX_HEART_SECONDS;
  function paintRecovery(){
    const seconds=prefs.heartSeconds;
    const label=seconds===0?'Instant after combat':seconds+(seconds===1?' second':' seconds')+' per heart';
    recovery.value=seconds;
    recovery.setAttribute('aria-valuetext',label);
    $('heart-seconds-value').value=label;
  }
  recovery.oninput=()=>{
    prefs.heartSeconds=recovery.valueAsNumber;
    paintRecovery();persist();
  };
  const selectors=DENS.map(({name},i)=>{
    const label=document.createElement('label');
    label.innerHTML=portrait(i,'settings-dragon')+name;
    const choice=document.createElement('select');
    choice.id='role-'+names[i];
    for(const role of roles)choice.add(new Option(role));
    choice.onchange=()=>apply({[names[i]]:choice.selectedIndex});
    label.append(choice);
    $('dragon-choices').append(label);
    return choice;
  });
  function paint(){
    paintRecovery();
    $('chalice-hunt').checked=prefs.chaliceHunt;
    $('hunt-preview').replaceChildren(...DENS.map(({name},i)=>{
      selectors[i].selectedIndex=prefs[names[i]];
      const line=document.createElement('div');
      line.textContent=name+' '+huntDescriptions[temperament(prefs,i,true)]+'.';
      return line;
    }));
  }
  function apply(change){Object.assign(prefs,change);paint();persist();}
  $('chalice-hunt').onchange=e=>apply({chaliceHunt:e.target.checked});
  $('reset-gameplay').onclick=()=>apply(defaults);
  $('all-guard').onclick=()=>apply({yorgle:0,grundle:0,rhindle:0,chaliceHunt:false});
  paint();
  return ()=>select(tabs[0]);
}
