// Static artifact only. No environment secrets, npm install, backend commands or network.
import {readFileSync,writeFileSync,readdirSync,lstatSync,realpathSync,existsSync,mkdirSync,copyFileSync,rmSync} from 'node:fs';
import {resolve,relative,dirname,extname,sep,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
export const PAGES_BASE='/NgekosAja.com/';
export function validatePublicConfig(value){
 const keys=['supabaseUrl','publishableKey','deploymentMode','defaultMode','connectedEnabled','paymentSimulationEnabled'];
 assert(value&&JSON.stringify(Object.keys(value).sort())===JSON.stringify(keys.sort()),'PUBLIC_CONFIG_KEYS_REQUIRED');
 assert(value.supabaseUrl==='https://wfmhsbdfdcugxblqsaob.supabase.co'&&/^sb_publishable_[A-Za-z0-9_-]{12,}$/.test(value.publishableKey),'VALIDATED_PROJECT_AND_PUBLISHABLE_KEY_REQUIRED');
 assert(value.deploymentMode==='public-connected'&&value.defaultMode==='connected'&&value.connectedEnabled===true&&value.paymentSimulationEnabled===false,'PUBLIC_CONNECTED_FLAGS_REQUIRED');
 return Object.freeze({...value});
}
export const PUBLIC_CONFIG=validatePublicConfig(JSON.parse(readFileSync(fileURLToPath(new URL('../../config/pages-public.json',import.meta.url)),'utf8')));
const runtimeSource='// Validated public browser values only. No administrative credentials.\nwindow.NGEKOSAJA_PUBLIC_CONFIG = Object.freeze('+JSON.stringify(PUBLIC_CONFIG,null,2)+');\n';
const websocketOrigin=PUBLIC_CONFIG.supabaseUrl.replace('https:','wss:');
const publicMeta=`<meta name="referrer" content="no-referrer">\n  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: ${PUBLIC_CONFIG.supabaseUrl}; font-src 'self'; connect-src ${PUBLIC_CONFIG.supabaseUrl} ${websocketOrigin}; object-src 'none'; base-uri 'self'; form-action 'self'">`;
const manifestFile=fileURLToPath(new URL('../pages-public-files.json',import.meta.url));
const manifest=JSON.parse(readFileSync(manifestFile,'utf8'));
export const PUBLIC_FILES=Object.freeze([...manifest]);
const generated=['config/runtime.js','.nojekyll'];
function assert(ok,code){if(!ok)throw Error(code);}
function inside(root,path){const rel=relative(root,path);return rel!==''&&!rel.startsWith('..'+sep)&&rel!=='..'&&!isAbsolute(rel)&&!rel.includes(':');}
function safeFile(root,file){
 assert(!file.includes('\\')&&!file.startsWith('/')&&!file.split('/').some(x=>!x||x==='.'||x==='..'),'UNSAFE_PUBLIC_PATH');
 const full=resolve(root,file);assert(inside(root,full),'PATH_OUTSIDE_ROOT');
 let current=root;for(const part of file.split('/')){current=resolve(current,part);assert(!lstatSync(current).isSymbolicLink(),'SYMLINK_FORBIDDEN');}
 assert(lstatSync(full).isFile()&&inside(realpathSync(root),realpathSync(full)),'PUBLIC_FILE_REQUIRED');return full;
}
function filesIn(root,current=root){
 assert(!lstatSync(current).isSymbolicLink(),'OUTPUT_SYMLINK_FORBIDDEN');
 return readdirSync(current,{withFileTypes:true}).flatMap(entry=>{
  const full=resolve(current,entry.name);assert(!lstatSync(full).isSymbolicLink(),'OUTPUT_SYMLINK_FORBIDDEN');
  return entry.isDirectory()?filesIn(root,full):[relative(root,full).split(sep).join('/')];
 });
}
function outputDirectory(root){
 const source=realpathSync(root),out=resolve(source,'dist');
 assert(inside(source,out)&&dirname(out)===source,'FIXED_DIST_REQUIRED');
 if(existsSync(out)){assert(lstatSync(out).isDirectory()&&!lstatSync(out).isSymbolicLink(),'REAL_DIST_DIRECTORY_REQUIRED');filesIn(out);}
 return out;
}
export function secretFindings(text){
 const findings=[];
 for(const [name,pattern] of Object.entries({server_key:/sb_secret_[A-Za-z0-9_-]+/,supabase_cli_token:/\bsbp_[A-Za-z0-9_-]{20,}/,private_key:/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,github_token:/\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/,database_uri:/postgres(?:ql)?:\/\/[^\s"']+:[^\s"']+@/i,secret_assignment:/(?:service[_-]?role[_-]?key|SUPABASE_SERVICE_ROLE_KEY|DATABASE_PASSWORD)\s*["']?\s*[:=]\s*["'][^"']{8,}["']/i}))if(pattern.test(text))findings.push(name);
 for(const jwt of text.matchAll(/eyJ[A-Za-z0-9_-]+\.([A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+/g)){
  try{if(JSON.parse(Buffer.from(jwt[1],'base64url').toString()).role==='service_role')findings.push('service_role_jwt');}catch{}
 }
 return findings;
}
function validateText(path,text){
 assert(!secretFindings(text).length,'CREDENTIAL_PATTERN_IN_PUBLIC_FILE');
 if(/\.(?:html|js|css)$/.test(path))assert(!/(?:src|href)\s*=\s*["']\/(?!\/)|url\(\s*["']?\/(?!\/)|\bfetch\(\s*["']\/(?!\/)/.test(text),'ROOT_ABSOLUTE_ASSET_PATH');
}
function validateReference(out,from,ref){
 if(!ref||ref.startsWith('#')||/^(?:data:|blob:)/.test(ref))return;
 assert(!/^(?:\/|[a-z]+:)/i.test(ref),'NONLOCAL_ASSET_REFERENCE');
 const target=resolve(dirname(resolve(out,from)),ref.split(/[?#]/)[0]);
 assert(inside(out,target)&&existsSync(target)&&lstatSync(target).isFile(),'MISSING_OR_ESCAPING_ASSET');
 // Linux/Pages is case sensitive even when building on Windows.
 let dir=out;for(const part of relative(out,target).split(sep)){assert(readdirSync(dir).includes(part),'ASSET_PATH_CASE_MISMATCH');dir=resolve(dir,part);}
}
export function verifyPages(root){
 const out=outputDirectory(root);assert(existsSync(out),'DIST_MISSING');
 const files=filesIn(out).sort(),expected=[...PUBLIC_FILES,...generated].sort();
 assert(JSON.stringify(files)===JSON.stringify(expected),'ARTIFACT_ALLOWLIST_MISMATCH');
 let assetReferences=0;
 for(const file of files){
  if(!['.js','.html','.css','.svg','.txt'].includes(extname(file))&&!file.endsWith('_LICENSE'))continue;
  const text=readFileSync(resolve(out,file),'utf8');validateText(file,text);
  if(file==='index.html')for(const match of text.matchAll(/(?:src|href)=["']([^"']+)["']/g)){validateReference(out,file,match[1]);assetReferences++;}
  if(extname(file)==='.css')for(const match of text.matchAll(/url\(\s*["']?([^\s)'";]+)["']?\s*\)/g)){validateReference(out,file,match[1]);assetReferences++;}
 }
 assert(readFileSync(resolve(out,'config/runtime.js'),'utf8')===runtimeSource,'VALIDATED_PUBLIC_RUNTIME_REQUIRED');
 assert(!files.filter(f=>f.endsWith('.js')).some(f=>/dev-(?:owner-[ab]|tenant-[ab]|prospect|admin)@ngekosaja\.test/.test(readFileSync(resolve(out,f),'utf8'))),'DEVELOPMENT_IDENTITY_IN_PUBLIC_ARTIFACT');
 const index=readFileSync(resolve(out,'index.html'),'utf8');
 assert(index.includes('config/runtime.js')&&index.includes(publicMeta),'PUBLIC_RUNTIME_AND_NETWORK_POLICY_REQUIRED');
 return {success:true,scope:'local-static-artifact',files:files.length,asset_references:assetReferences,base_path:PAGES_BASE,connected_enabled:true,default_mode:'connected',cloud_payment_enabled:false,credentials_found:0,remote_operations:0};
}
export function buildPages(root){
 assert(new Set(PUBLIC_FILES).size===PUBLIC_FILES.length&&PUBLIC_FILES.includes('index.html')&&!PUBLIC_FILES.includes('config/runtime.js'),'INVALID_PUBLIC_MANIFEST');
 const source=realpathSync(root),out=outputDirectory(source);
 // Validate every source before removing only the fixed, checked dist directory.
 for(const file of PUBLIC_FILES){
  assert(file==='index.html'||/^(?:css\/.*\.css|js\/.*\.js|assets\/(?:images\/.*\.jpg|icons\/.*\.svg|fonts\/.*\.(?:ttf|txt)|vendor\/(?:supabase\.js|SUPABASE_LICENSE)))$/.test(file),'DISALLOWED_SOURCE_FILE');
  const path=safeFile(source,file);if(['.js','.html','.css','.svg','.txt'].includes(extname(file)))validateText(file,readFileSync(path,'utf8'));
 }
 if(existsSync(out))rmSync(out,{recursive:true,force:false});
 mkdirSync(out,{recursive:true});
 for(const file of PUBLIC_FILES){const dest=resolve(out,file);mkdirSync(dirname(dest),{recursive:true});copyFileSync(safeFile(source,file),dest);}
 // Public settlement is disabled. Do not publish the development account names
 // embedded in the local-only UI allowlist. Server restrictions are untouched.
 const paymentFile=resolve(out,'js/services/payment-service.js');
 writeFileSync(paymentFile,readFileSync(paymentFile,'utf8').replace(/dev-(?:owner-[ab]|tenant-[ab])@ngekosaja\.test/g,'development-only'));
 const indexFile=resolve(out,'index.html'),index=readFileSync(indexFile,'utf8');assert(index.includes('<head>'),'HTML_HEAD_REQUIRED');
 writeFileSync(indexFile,index.replace('<head>','<head>\n  '+publicMeta));
 mkdirSync(resolve(out,'config'),{recursive:true});
 writeFileSync(resolve(out,'config/runtime.js'),runtimeSource);
 writeFileSync(resolve(out,'.nojekyll'),'');
 return verifyPages(source);
}
