import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { celebrationAudio } from './scripts/celebration-audio.mjs';

// Keep the original, non-module Classic harness available in the built site.
export default defineConfig({
  base: './',
  server: { port: 5173, strictPort: true, watch:{ignored:['**/user-audio/**']} },
  build: { chunkSizeWarningLimit: 2500, copyPublicDir:false },
  plugins: [celebrationAudio(), { name: 'local-review-recording', configureServer(server) {
    server.middlewares.use('/__review-recording', (req,res) => {
      if(req.method!=='POST'||req.headers['content-type']!=='video/webm'||req.headers.origin!==`http://${req.headers.host}`) {res.writeHead(403);res.end();return;}
      const chunks=[];let size=0;
      req.on('data',chunk=>{size+=chunk.length;if(size>30_000_000){req.destroy();return;}chunks.push(chunk);});
      req.on('end',()=>{mkdirSync('test-results',{recursive:true});writeFileSync('test-results/guided-walk.webm',Buffer.concat(chunks));res.writeHead(200);res.end('Saved');});
    });
  } }, { name: 'preserve-classic', apply: 'build', writeBundle({dir}) {
    // Personal audio has a separate event list. Only ship the public art.
    for (const file of ['crest.svg', 'models']) cpSync(resolve('public',file), resolve(dir,file), { recursive:true });
    mkdirSync(resolve(dir, 'src'), { recursive: true });
    for (const file of ['debug.html', 'spike-camera.html']) cpSync(file, resolve(dir, file));
    for (const folder of ['core', 'debug', 'spike']) cpSync(`src/${folder}`, resolve(dir, 'src', folder), { recursive: true });
    // Review documents and their local artwork/archive links stay portable.
    // They are static references, not assets downloaded during normal gameplay.
    cpSync('documentation', resolve(dir, 'documentation'), { recursive: true });
    cpSync('README.md', resolve(dir, 'README.md'));
  } }],
});
