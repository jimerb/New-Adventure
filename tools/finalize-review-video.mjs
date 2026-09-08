// MediaRecorder omits WebM duration. Add it without re-encoding any image frames.
// This narrow writer supports Chromium's unindexed, unknown-size Segment output.
import {readFileSync,writeFileSync} from 'node:fs';
const [input,output]=process.argv.slice(2);
if(!input||!output||input===output)throw new Error('Usage: node tools/finalize-review-video.mjs input.webm output.webm');
const bytes=readFileSync(input);
function vint(at,id=false){let n=1;while(n<=8&&!(bytes[at]&(1<<(8-n))))n++;if(n>8||at+n>bytes.length)throw new Error('Invalid EBML integer');let value=BigInt(id?bytes[at]:bytes[at]&((1<<(8-n))-1));for(let i=1;i<n;i++)value=(value<<8n)|BigInt(bytes[at+i]);return {n,value:Number(value),unknown:!id&&value===(1n<<BigInt(n*7))-1n};}
function header(at){const id=vint(at,true),size=vint(at+id.n),data=at+id.n+size.n;return {id:id.value,size:size.value,unknown:size.unknown,data,end:size.unknown?bytes.length:data+size.value,sizeAt:at+id.n,sizeBytes:size.n};}
function integer(h){let n=0;for(let i=h.data;i<h.end;i++)n=n*256+bytes[i];return n;}
let info=null,scale=1000000,cluster=0;const times=[];
function block(h){const track=vint(h.data);times.push(cluster+bytes.readInt16BE(h.data+track.n));}
for(let at=0;at<bytes.length;){const h=header(at);
  if(h.end>bytes.length)throw new Error('Truncated WebM');
  if(h.id===0x18538067){if(!h.unknown)throw new Error('Expected streaming segment');at=h.data;continue;}
  if(h.id===0x1f43b675){cluster=0;at=h.data;continue;}
  if(h.id===0x114d9b74||h.id===0x1c53bb6b)throw new Error('Indexed WebM is outside this writer contract');
  if(h.id===0x1549a966){info=h;for(let p=h.data;p<h.end;){const c=header(p);if(c.id===0x2ad7b1)scale=integer(c);if(c.id===0x4489)throw new Error('File already has duration');p=c.end;}}
  if(h.id===0xe7)cluster=integer(h);
  if(h.id===0xa3)block(h);
  if(h.id===0xa0)for(let p=h.data;p<h.end;){const c=header(p);if(c.id===0xa1)block(c);p=c.end;}
  if(h.unknown)throw new Error('Unexpected unknown-size element');at=h.end;
}
if(!info||info.sizeBytes!==1||info.size+11>=127||times.length<2)throw new Error('Unsupported recording layout');
times.sort((a,b)=>a-b);const duration=times.at(-1)+Math.max(1,times.at(-1)-times.at(-2));
const durationElement=Buffer.alloc(11);durationElement.set([0x44,0x89,0x88]);durationElement.writeDoubleBE(duration,3);
bytes[info.sizeAt]=0x80|info.size+11;
writeFileSync(output,Buffer.concat([bytes.subarray(0,info.end),durationElement,bytes.subarray(info.end)]));
console.log(JSON.stringify({frames:times.length,durationSeconds:duration*scale/1e9,output}));
