import {createServer} from 'node:http';
import {readFileSync,realpathSync,lstatSync} from 'node:fs';
import {resolve,extname,relative,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {verifyPages,PUBLIC_FILES,PAGES_BASE} from './lib/pages-build.mjs';
export function createPagesServer(root){
 verifyPages(root);
 const out=realpathSync(resolve(root,'dist')),allowed=new Set([...PUBLIC_FILES,'config/runtime.js','.nojekyll']);
 const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.ttf':'font/ttf','.txt':'text/plain'};
 return createServer((req,res)=>{
  try{
   if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
   const path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
   if(path===PAGES_BASE.slice(0,-1)){res.writeHead(308,{Location:PAGES_BASE}).end();return;}
   if(!path.startsWith(PAGES_BASE)){res.writeHead(404).end();return;}
   const file=path.slice(PAGES_BASE.length)||'index.html';
   if(!allowed.has(file)){res.writeHead(404).end();return;}
   const full=realpathSync(resolve(out,file)),rel=relative(out,full);
   if(isAbsolute(rel)||rel.startsWith('..')||!lstatSync(full).isFile()){res.writeHead(404).end();return;}
   res.writeHead(200,{'Content-Type':types[extname(file)]||'text/plain','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
   res.end(req.method==='HEAD'?undefined:readFileSync(full));
  }catch{res.writeHead(404).end();}
 });
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const port=Number(process.env.NGEKOSAJA_PAGES_PORT||5501);
  if(!Number.isInteger(port)||port<1024||port>65535)throw Error('INVALID_LOOPBACK_PORT');
  const server=createPagesServer(process.cwd());
  server.on('error',()=>{console.error('PAGES_PREVIEW_FAILED: periksa build dan ketersediaan port lokal.');process.exitCode=1;});
  server.listen(port,'127.0.0.1',()=>console.log('NgekosAja Pages preview: http://127.0.0.1:'+port+PAGES_BASE+' (dist only, public demo, no Cloud)'));
 }catch{console.error('PAGES_PREVIEW_FAILED: jalankan npm run build terlebih dahulu.');process.exitCode=1;}
}
