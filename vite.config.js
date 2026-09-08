import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';

// Keep the original, non-module Classic harness available in the built site.
export default defineConfig({
  base: './',
  server: { port: 5173, strictPort: true },
  build: { chunkSizeWarningLimit: 2500 },
  plugins: [{ name: 'local-review-recording', configureServer(server) {
    server.middlewares.use('/__review-recording', (req,res) => {
      if(req.method!=='POST'||req.headers['content-type']!=='video/webm'||req.headers.origin!==`http://${req.headers.host}`) {res.writeHead(403);res.end();return;}
      const chunks=[];let size=0;
      req.on('data',chunk=>{size+=chunk.length;if(size>30_000_000){req.destroy();return;}chunks.push(chunk);});
      req.on('end',()=>{mkdirSync('documentation/reviews',{recursive:true});writeFileSync('documentation/reviews/milestone-1-walk.webm',Buffer.concat(chunks));res.writeHead(200);res.end('Saved');});
    });
  } }, { name: 'preserve-classic', closeBundle() {
    mkdirSync('dist/src', { recursive: true });
    for (const file of ['debug.html', 'spike-camera.html']) cpSync(file, resolve('dist', file));
    for (const dir of ['core', 'debug', 'spike']) cpSync(`src/${dir}`, `dist/src/${dir}`, { recursive: true });
  } }],
});
