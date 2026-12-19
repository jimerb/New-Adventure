import {CASTLES} from './wayfinding.js';
import {DENS,hearts,fighting,recoveryLabel} from './encounters.js';
import {STARS,completed,lanternReach,reachFor} from './starlight.js';
import {focusNeighbor} from './gamepad.js';
import dragonSheet from '../../documentation/Adventure-Art-Assets/Characters/dragon-reference.png';

const $=id=>document.getElementById(id);
const gates=['yellow','white','black'];

// Frame three different poses from the project's dragon model sheet. The
// paths are in the sheet's pixel coordinates, independent of screen size.
const portraits=[
  {box:'27 462 319 319',path:'M0 660L10 622 3 643 30 600 20 599 43 581 38 565 70 558 68 542 109 555 95 527Q28 515 24 496Q105 471 176 518L208 527 171 497Q249 498 276 540L299 556 333 580 333 600 354 619Q371 671 320 730L293 707 226 686Q177 687 231 782H0Z'},
  {box:'717 127 96 96',path:'M733 247L737 181 729 173 735 169 730 157 741 160 731 137Q742 129 751 151L764 143 765 150 779 150Q788 131 799 136L789 158 800 157 796 169 801 173 793 181 797 247Z'},
  {box:'420 436 350 350',path:'M372 752L420 657 404 658 437 611 417 626 465 576 443 585 501 548Q447 562 417 542Q451 511 498 498L549 503 550 492 584 499 623 490 690 504Q764 475 754 558L746 548 740 577 731 557 727 586 717 574 703 583 685 588 675 644 709 715Q702 741 671 751L621 703Q559 641 554 785H372Z'},
];
export function portrait(index,prefix='pose'){
  const {box,path}=portraits[index];
  return `<span class="dragon-seal" aria-hidden="true">
    <svg class="likeness" viewBox="${box}">
      <clipPath id="${prefix}-${index}"><path d="${path}"/></clipPath>
      <image href="${dragonSheet}" width="1536" height="1024" clip-path="url(#${prefix}-${index})"/>
    </svg>
    <svg class="slain-mark" viewBox="0 0 100 100">
      <path d="M6 8l12 6-1-5 16 16 3-1 29 32 5 2 22 31-18-12 2 6-34-30-3 1-25-32 4 1zM2 88l23-27-5 3 32-31 1 2L88 5l-3 8 12-6-17 21-3-1-6 10-37 34-5 1-20 18 5-10z"/>
      <path d="M21 23l51 52M23 70l47-44" fill="none" stroke="#ff6b4f" stroke-width="2"/>
      <circle cx="17" cy="57" r="2.5"/><circle cx="31" cy="85" r="2"/><circle cx="70" cy="11" r="2"/>
    </svg>
  </span>`;
}
function gateButton(id){
  const castle=CASTLES[id];
  return `<button id="jump-${id}" class="castle-tile">
    <span class="gate-lock" id="status-${castle.gate}">
      <svg viewBox="0 0 28 26" aria-hidden="true">
        <path class="closed" d="M7 12V8a6 6 0 0 1 12 0v4"/>
        <path class="open" d="M17 12V7a4.5 4.5 0 0 1 9 0v2"/>
        <rect x="4" y="11" width="18" height="13" rx="2" fill="currentColor"/>
        <circle cx="13" cy="16" r="2" fill="#10171c"/><path d="M13 17v3" stroke="#10171c" stroke-width="2.5"/>
      </svg><span></span>
    </span>
    <span class="castle-name">${castle.name}</span>
  </button>`;
}
const heart=filled=>`<svg aria-hidden="true" viewBox="0 0 32 30" class="${filled?'full':'empty'}">
  <path d="M16 28 4 16C-4 6 8-4 16 6c8-10 20 0 12 10Z" stroke-width="1.7"/>
  ${filled?'<path d="M4 13L16 18 28 13 16 27Z" fill="#970f2c"/><path d="M5 10Q7 3 13 7L8 8Z" fill="#ffdeca"/>':''}
</svg>`;
function starRoom(star){
  return `<li style="--star:#${star.color.toString(16)}">
    <svg viewBox="0 0 28 28" aria-hidden="true"><path d="M14 1L17 10 26 14 17 17 14 27 11 17 2 14 11 10Z" stroke="currentColor" stroke-width="2"/></svg>
    ${star.label}<span class="found-mark" aria-hidden="true">✓</span>
  </li>`;
}

// Construct the art once. Only game state changes when a panel opens.
// Quest seeds are player input and are always written as text in main.js.
export function questPanel(){
  for(const panel of [$('pause'),$('travel'),$('tools')]){
    panel.addEventListener('keydown',event=>{
      if(event.altKey||event.ctrlKey||event.metaKey)return;
      const direction=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].indexOf(event.key);
      if(direction<0)return;
      event.preventDefault();
      const items=Array.from(panel.querySelectorAll('button:enabled:not([hidden])'));
      focusNeighbor(panel,items,event.target,direction%2?1:-1,direction>=2);
    });
  }
  $('castle-jumps').innerHTML=gates.map(gateButton).join('');
  $('dragon-roster').innerHTML=DENS.map((den,i)=>
    `<li>${portrait(i)}<div>${den.name}<small></small></div></li>`).join('');
  $('star-rooms').innerHTML=STARS.map(starRoom).join('');
  return function refresh(game,panel){
    const {run,gates:locks}=game;
    $(panel+'-gates').append($('gate-strip'));
    $('jump-note').textContent='';
    for(const id of gates){
      const {name,gate}=CASTLES[id],open=!!locks[gate];
      const status=open?'Open':'Locked';
      const button=$('jump-'+id);
      button.dataset.open=String(open);
      button.setAttribute('aria-label','Teleport to '+name+' · Gate '+status.toLowerCase()+' · Practice');
      button.title='Visit the '+name+' gate in practice. Your saved quest stays intact.';
      $('status-'+gate).querySelector('span').textContent=status;
    }
    if(panel==='travel')return;
    for(const id of ['pause-health','pause-dragons','stars-info'])$(id).hidden=!run;
    if(!run)return;
    const max=hearts(run.mode);
    $('pause-hearts').setAttribute('aria-label',run.health+' of '+max+' hearts');
    $('pause-hearts').innerHTML=Array.from({length:max},(_,i)=>heart(i<run.health)).join('');
    const recovery=$('pause-recovery');
    recovery.hidden=run.health===max||run.caught>0;
    if(!recovery.hidden)recovery.textContent=!game.won&&run.dragons.some(fighting)?'In combat':recoveryLabel(game);
    run.dragons.forEach((dragon,i)=>{
      const row=$('dragon-roster').children[i],slain=dragon.state==='slain';
      row.classList.toggle('slain',slain);
      row.querySelector('small').textContent=slain?'Slain':'Alive';
    });
    STARS.forEach(({room,label},i)=>{
      const row=$('star-rooms').children[i],found=run.stars?.includes(room)??false;
      row.classList.toggle('found',found);
      row.setAttribute('aria-label',label+(found?' star collected':' star missing'));
    });
    $('star-count').textContent=(run.stars?.length??0)+'/'+STARS.length;
    const {upgraded}=lanternReach;
    $('star-help').textContent=completed(run)?
      `All stars found! Your lantern now reaches ${upgraded} metres.`:
      `Your lantern reaches ${reachFor(run)} metres. Walk near each underground star to add 3 metres.`;
  };
}
