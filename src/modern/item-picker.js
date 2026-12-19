import {ITEM_DEFS,SLOT_COUNT} from './interactions.js';
import ladder from '../../documentation/Adventure-Art-Assets/Items/ladder-reference.png';
import sword from '../../documentation/Adventure-Art-Assets/Items/sword-reference.png';
import magnet from '../../documentation/Adventure-Art-Assets/Items/magnet-reference.png';
import dot from '../../documentation/Adventure-Art-Assets/Items/magic-dot-reference.png';
import keys from '../../documentation/Adventure-Art-Assets/Items/keys-reference.png';
import chalice from '../../documentation/Adventure-Art-Assets/Items/chalice-reference.png';

// Each 1536 × 1024 reference sheet shows several views of the same object.
// Frame one silhouette, including the open space inside each key.
const art={
  ladder:[ladder,'888 75 220 420',
    'M914 117L962 109Q992 69 1031 121L1084 137 1081 445 1063 459 1050 451 1049 469 1032 480 1008 461 1006 439 946 402 932 406 914 393Z M975 111Q996 85 1015 117Z'],
  sword:[sword,'53 12 884 676',
    'M146 568L296 448Q270 414 245 406L243 390 268 374Q280 406 319 424L790 94Q842 57 913 32Q879 94 824 131L377 481Q403 526 430 533L430 548 405 564Q374 511 337 497L171 615Q162 667 116 663C61 658 62 561 146 572Z'],
  magnet:[magnet,'45 65 640 660',
    'M132 599C29 341 57 216 181 141Q214 102 302 89Q389 87 490 145C567 184 623 302 653 488L666 588 658 597 502 635 493 630 477 536Q452 348 423 310Q363 240 274 295Q263 351 335 528L366 637 360 645 183 702 172 698Z'],
  'magic-dot':[dot,'42 50 420 430',
    'M92 244Q114 170 164 150Q238 102 284 119Q361 136 383 177L412 247Q420 319 365 371Q310 414 237 416Q172 411 119 346Q84 310 92 244Z'],
  'yellow-key':[keys,'16 102 484 342',
    'M42 203L75 193 72 145 103 153 136 143 152 124 170 151 189 162 220 165 206 192 210 223 242 239 259 236 271 251 364 287 379 283 392 299 479 331 483 345 474 365 460 362 444 420 423 415 432 385 421 381 410 409 394 403 405 369 392 365 381 397 363 392 378 338 363 333 357 322 262 284 244 286 227 279 194 268 155 287 128 313 114 287 94 276 60 281 67 250 62 230 35 207Z M90 218a46 42 0 1 0 92 0a46 42 0 1 0-92 0Z'],
  'white-key':[keys,'526 100 480 342',
    'M552 192L657 133 714 222 737 230 750 245 863 291 880 286 892 299 976 332 981 345 969 364 957 361 937 418 917 411 928 385 914 379 901 392 887 387 899 358 885 353 880 377 868 371 878 332 865 328 858 318 750 274 732 278 705 263 613 294Z M586 204L650 170 683 224 619 260Z'],
  'black-key':[keys,'1032 104 484 342',
    'M1055 199L1121 123Q1138 110 1155 122L1223 168Q1242 187 1226 214L1256 230 1266 247 1370 293 1386 288 1397 304 1488 344 1492 358 1480 378 1469 373 1449 431 1426 422 1436 398 1421 392 1412 405 1398 398 1406 374 1394 371 1382 401 1357 391 1376 346 1364 343 1357 332 1253 285 1231 283 1201 262 1170 290 1150 290 1061 231Z M1089 213L1142 154 1194 195 1146 252Z'],
  chalice:[chalice,'8 39 460 562',
    'M31 101C28 45 444 42 446 100L438 114C420 169 446 329 287 365L276 392Q300 406 277 421Q277 463 324 483Q380 494 385 534C388 591 84 591 91 534Q97 495 153 483Q199 464 200 422Q175 405 199 391L187 366C42 326 57 175 38 114Z'],
};

function tile(id){
  const [src,box,mask]=art[id];
  return `<button id="give-${id}" class="item-tile" data-item="${id}">
    <svg class="item-art" viewBox="${box}" aria-hidden="true">
      <clipPath id="cutout-${id}"><path clip-rule="evenodd" d="${mask}"/></clipPath>
      <image href="${src}" width="1536" height="1024" clip-path="url(#cutout-${id})"/>
      ${id==='magic-dot'?'<path fill="#ffffef" d="M340 134l8 48 38 8-38 8-8 43-8-43-38-8 38-8z"/>':''}
    </svg>
    <span>${ITEM_DEFS[id].name}</span>
    <small></small>
  </button>`;
}

const locationLabel={seated:'In the lock',returned:'On the pedestal',bat:'With the bat',deployed:'On a wall'};

export function itemPicker(give){
  const grid=document.getElementById('give-item');
  const status=document.getElementById('tool-result');
  let game;
  function refresh({error,dropped}={}){
    const slots=game.slots,count=slots.filter(Boolean).length;
    document.getElementById('tools-count').textContent=game.multiCarry?count+' / '+SLOT_COUNT:String(count);
    for(const button of grid.children){
      const id=button.dataset.item,state=game.items[id].state;
      button.dataset.state=state;
      button.setAttribute('aria-pressed',String(state==='held'));
      const slot=slots.indexOf(id)+1;
      button.querySelector('small').textContent=state==='held'?
        'In hand'+(game.multiCarry||count>1?' · Slot '+slot:''):
        state==='packed'?'Belt · Slot '+slot:locationLabel[state]??'';
    }
    const hint=game.held?ITEM_DEFS[game.held.id].name+' equipped.':'Choose an item to equip it.';
    const warning=game.willSwap?'A new item will drop your '+ITEM_DEFS[game.held.id].name+'.':'';
    const notice=dropped?ITEM_DEFS[dropped.id].name+' dropped '+game.dropDirection(dropped)+'. ':'';
    status.textContent=error||notice+(warning||hint);
  }
  grid.addEventListener('click',event=>{
    const id=event.target.closest('button')?.dataset.item;
    if(!id)return;
    const previous=game.held;
    if(previous?.id===id)return refresh();
    const result=give(id);
    if(previous===game.held)return refresh({error:result});
    refresh({dropped:previous?.state==='loose'?previous:null});
  });
  return {
    open(current){
      game=current;
      if(!grid.childElementCount)grid.innerHTML=Object.keys(art).map(tile).join('');
      refresh();
      const selected=grid.querySelector('[aria-pressed=true]')??grid.firstElementChild;
      selected.focus({preventScroll:true});
    },
  };
}
