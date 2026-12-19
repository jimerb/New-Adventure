import { readFileSync, lstatSync } from 'node:fs';
import { resolve } from 'node:path';

// Only explicitly named game events are public. Never list this directory
// or package spare tracks, notes, links or the old public/audio directory.
const folder='user-audio/celebratory-music';
const filename='chalice-victory.wav';
export function chaliceTrack(root){
  const path=resolve(root,folder,filename);
  const info=lstatSync(path,{throwIfNoEntry:false});
  if(!info?.isFile())return {status:'empty'};
  const data=readFileSync(path);
  if(data.toString('ascii',0,4)!=='RIFF'||data.toString('ascii',8,12)!=='WAVE')return {status:'invalid'};
  // Cache key only. Replacing a track should refresh the browser's copy.
  return {status:'ready',data,version:Math.trunc(info.mtimeMs)+'-'+info.size};
}
function index(track){
  return JSON.stringify({chalice:track.data?filename+'?v='+track.version:null,status:track.status});
}

export function celebrationAudio(){
  let root;
  return {
    name:'celebration-audio',
    configResolved(config){root=config.root;},
    configureServer(server){
      server.middlewares.use('/audio/chalice-victory.wav',(_req,res)=>{
        res.writeHead(404);res.end();
      });
      // Read-only. Adding a track takes effect on refresh, without a restart.
      server.middlewares.use('/'+folder,(req,res)=>{
        if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
        const track=chaliceTrack(server.config.root),path=req.url.split('?')[0];
        res.setHeader('Cache-Control','no-store');
        if(path==='/index.json'){
          res.setHeader('Content-Type','application/json');res.end(index(track));
        }else if(path==='/'+filename&&track.data){
          res.setHeader('Content-Type','audio/wav');res.end(track.data);
        }else{res.writeHead(404);res.end();}
      });
    },
    generateBundle(){
      const track=chaliceTrack(root);
      if(track.status==='invalid')this.warn('Invalid chalice WAV. Building the visual celebration only.');
      this.emitFile({type:'asset',fileName:folder+'/index.json',source:index(track)});
      if(track.data)this.emitFile({type:'asset',fileName:folder+'/'+filename,source:track.data});
    },
  };
}
