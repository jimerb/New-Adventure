import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {buildWorld} from '../src/modern/kingdom.js';
import {GOLD_ROOMS,GOLD_PORTS,sourceCells,SOURCE_BANDS} from '../src/modern/lower-audit-layout.js';
const data=JSON.parse(readFileSync('data/rooms.json','utf8').replace(/^\uFEFF/,'')),map=JSON.parse(readFileSync('documentation/deliverables/adventure-map.json'));
const rom=readFileSync('Adventure (1978).bin'),world=buildWorld(map);
const records=[];
for(const [i,id] of GOLD_ROOMS.entries()){
  const r=data.rooms.find(r=>r.id===id),addr=parseInt(r.addr,16)&4095,gfx=rom[addr]+256*rom[addr+1];
  const decoded=[];
  for(let row=0;row<7;row++){
    const bytes=[0,1,2].map(n=>rom[(gfx+row*3+n)&4095]);let half='';
    for(const [b,bits] of [[0,[4,5,6,7]],[1,[7,6,5,4,3,2,1,0]],[2,[0,1,2,3,4,5,6,7]]])for(const bit of bits)half+=(bytes[b]&(1<<bit))?'#':'.';
    decoded.push(half+((rom[addr+4]&1)?[...half].reverse().join(''):half));
  }
  assert.deepEqual(decoded,r.walls,`ROM bitmap ${id}`);
  assert.deepEqual([5,6,7,8].map(n=>rom[addr+n]),Object.values(r.exits).map(x=>parseInt(x,16)),`ROM exits ${id}`);
  const current=world.rooms.find(r=>r.source_room===id&&r.group==='dark');
  const expected=sourceCells(id),mismatches=[],halfWalls=[];
  expected.forEach((row,z)=>[...row].forEach((c,x)=>{
    const px=current.x+x+.5,pz=current.y+z+.5;
    const b=world.boxes.find(b=>b.level===1&&['F','L'].includes(b.kind)&&px>b.x&&px<b.x+b.w&&pz>b.z&&pz<b.z+b.d);
    if((c==='#')!==!!b)mismatches.push({x,z,expected:c});
    if(b?.kind==='L')halfWalls.push({x,z});
  }));
  assert.equal(mismatches.length,0,`Built wall footprint differs in ${id}`);
  const old=map.rooms.find(r=>r.source_room===id&&r.group==='dark');let oldAddedWall=0,oldRemovedWall=0;
  for(let z=0;z<21;z++)for(let x=0;x<40;x++){
    const originalSolid=r.walls[Math.floor(z/3)][x]==='#';
    const wasFloor=map.floor_rects.some(f=>f.level===1&&old.x+x>=f.x&&old.x+x<f.x+f.w&&old.y+z>=f.y&&old.y+z<f.y+f.h);
    if(originalSolid&&wasFloor)oldRemovedWall++;if(!originalSolid&&!wasFloor)oldAddedWall++;
  }
  records.push({room:id,romBitmapVerified:true,romExitTableVerified:true,exits:r.exits,oldSize:[40,21],newSize:[40,24],oldAddedWallCells:oldAddedWall,oldRemovedWallCells:oldRemovedWall,checkedCells:960,footprintMismatches:mismatches,heightAdaptationCells:halfWalls.length});
}
const report={romSha256:createHash('sha256').update(rom).digest('hex'),baseline:'Games 2/3; direct ROM tables, not repaired map 1.1',rowHeightsMetres:SOURCE_BANDS,rooms:records,
  originalSideReturns:GOLD_PORTS,adaptations:[
    'Six opposite-edge screen returns become two shared physical exterior galleries. All twelve openings remain; original A-F pairing is documented but is not a one-to-one physical link. Extra junction choices remain.',
    '0B left/right exits connect directly to underground passages 0D/0C at the same elevation. Its fully solid bottom is restored; the non-original center exit is removed.',
    'A 4 by 4 metre section of the original 0B center divider is 1.8 m high for the folding ladder, substituting for the original bridge without changing its footprint.',
    'Enclosed lower rooms do not retain unreachable exit-table entries through solid walls, screen wraps, or variant-specific links to distant rooms.'
  ]};
writeFileSync('documentation/reviews/lower-accuracy.json',JSON.stringify(report,null,2)+'\n');
// Exact proportional diagram, with all source edge labels. No photo tracing.
let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 700"><rect width="680" height="700" fill="#132229"/><g font-family="sans-serif" fill="#eee3c8"><text x="25" y="30" font-size="19">Gold maze audit · ROM wall footprints</text><text x="25" y="54" font-size="13">Left: original 0A / 09 / 0B · Right: built core · 1 square = 1 metre</text>';
for(let side=0;side<2;side++)for(const [i,id] of GOLD_ROOMS.entries()){
  const ox=65+side*330,oy=95+i*168;
  svg+=`<text x="${ox}" y="${oy-9}" font-size="13">${id}</text>`;
  sourceCells(id).forEach((row,z)=>[...row].forEach((c,x)=>{
    let color=c==='#'?'#c5a04c':'#92968e';if(side&&id==='0B'&&x>=18&&x<22&&z>=18&&z<22)color='#cf8254';
    svg+=`<rect x="${ox+x*6}" y="${oy+z*6}" width="6" height="6" fill="${color}"/>`;
  }));
  if(i<2)for(const [n,band]of [1,3,5].entries())for(const edge of ['W','E']){
    const label=(i===0?(edge==='W'?'ABC':'DEF'):(edge==='W'?'DEF':'ABC'))[n],z=SOURCE_BANDS.slice(0,band).reduce((a,b)=>a+b,0)+2;
    svg+=`<text x="${ox+(edge==='W'?-14:245)}" y="${oy+z*6+4}" font-size="12">${label}</text>`;
  }
}
svg+='<text x="25" y="625" font-size="14">2,880 / 2,880 core cells match the ROM wall/floor footprint.</text><text x="25" y="650" font-size="13">Orange: optional low bridge-equivalent divider. Exterior return galleries omitted.</text><text x="25" y="674" font-size="13">See the audit for screen-wrap adaptations; core match is not full topology equivalence.</text></g></svg>';
writeFileSync('documentation/reviews/lower-accuracy.svg',svg);
console.log(JSON.stringify(report,null,2));
