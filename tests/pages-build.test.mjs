import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,copyFileSync,writeFileSync,readFileSync,rmSync,symlinkSync,unlinkSync,existsSync,renameSync} from 'node:fs';
import {resolve,dirname,relative,isAbsolute} from 'node:path';
import vm from 'node:vm';
import {once} from 'node:events';
import {buildPages,verifyPages,PUBLIC_FILES,PUBLIC_CONFIG,secretFindings,validatePublicConfig} from '../scripts/lib/pages-build.mjs';
import {createPagesServer} from '../scripts/preview-pages.mjs';
const project=process.cwd(),scratch=resolve(project,'.database-test');mkdirSync(scratch,{recursive:true});
function fixture(t){
 const root=mkdtempSync(resolve(scratch,'pages-unit-'));
 for(const file of PUBLIC_FILES){const dest=resolve(root,file);mkdirSync(dirname(dest),{recursive:true});copyFileSync(resolve(project,file),dest);}
 t.after(()=>{const rel=relative(scratch,root);assert(!isAbsolute(rel)&&rel.startsWith('pages-unit-')&&!rel.includes('..'));rmSync(root,{recursive:true});});
 return root;
}
function authConfig(config,href='https://mayceren.github.io/NgekosAja.com/#/tenant',options={}){
 const local=options.local||new Map([['ngekosaja.mode.v3','demo']]),session=options.session||new Map();
 const storage=map=>({getItem:key=>map.get(key)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)});
 const location=new URL(href),window={localStorage:storage(local),sessionStorage:storage(session),NGEKOSAJA_PUBLIC_CONFIG:config};
 const cleared=[];const context={window,location,history:{replaceState:(_a,_b,url)=>cleared.push(url)},URL,URLSearchParams};
 vm.runInNewContext(readFileSync('js/auth/config.js','utf8'),context);
 return {A:window.NA,context,cleared,local,session};
}
test('Build copies explicit public files only; private config and environment never read',t=>{
 const root=fixture(t);mkdirSync(resolve(root,'config'));writeFileSync(resolve(root,'config/runtime.js'),'throw Error("PRIVATE_CONFIG_MUST_NOT_BE_READ")');
 writeFileSync(resolve(root,'.env'),'DO_NOT_PUBLISH=fixture');mkdirSync(resolve(root,'docs'));writeFileSync(resolve(root,'docs/private.txt'),'private');
 const result=buildPages(root);assert.equal(result.files,PUBLIC_FILES.length+2);assert.equal(result.connected_enabled,true);
 assert(!existsSync(resolve(root,'dist/.env'))&&!existsSync(resolve(root,'dist/docs')));
 assert.equal(readFileSync(resolve(root,'dist/config/runtime.js'),'utf8').includes('sb_publishable_'),true);
 assert.equal(readFileSync(resolve(root,'dist/js/services/payment-service.js'),'utf8').includes('@ngekosaja.test'),false);
 assert(existsSync(resolve(root,'dist/index.html'))&&existsSync(resolve(root,'dist/.nojekyll')));
 assert.match(readFileSync(resolve(root,'dist/index.html'),'utf8'),/connect-src https:\/\/wfmhsbdfdcugxblqsaob\.supabase\.co wss:\/\/wfmhsbdfdcugxblqsaob\.supabase\.co;/);
 assert.deepEqual(buildPages(root),result); // Rebuild removes stale output only within fixed dist.
});
test('Source credential is rejected before replacing a valid artifact',t=>{
 const root=fixture(t);buildPages(root);const before=readFileSync(resolve(root,'dist/js/ui.js'),'utf8');
 writeFileSync(resolve(root,'js/ui.js'),'const leaked="sb_secret_"+"not-a-real-key";'.replace('"+"',''));
 assert.throws(()=>buildPages(root),/CREDENTIAL_PATTERN/);assert.equal(readFileSync(resolve(root,'dist/js/ui.js'),'utf8'),before);
});
test('Verifier rejects extra files, unvalidated runtime, and source maps in artifact',t=>{
 const root=fixture(t);buildPages(root);writeFileSync(resolve(root,'dist/js/ui.js.map'),'{}');
 assert.throws(()=>verifyPages(root),/ALLOWLIST/);unlinkSync(resolve(root,'dist/js/ui.js.map'));
 writeFileSync(resolve(root,'dist/config/runtime.js'),'window.NGEKOSAJA_PUBLIC_CONFIG={connectedEnabled:true}');assert.throws(()=>verifyPages(root),/VALIDATED_PUBLIC_RUNTIME/);
});
test('Root paths, escaping references, missing assets and casing errors fail verification',t=>{
 const root=fixture(t);buildPages(root);const target=resolve(root,'dist/index.html'),html=readFileSync(target,'utf8');
 for(const bad of ['/css/style.css','../css/style.css','css/missing.css','css/Style.css']){
  writeFileSync(target,html.replace('css/style.css',bad));assert.throws(()=>verifyPages(root));
 }
});
test('Symlinked public directory is rejected without following it',t=>{
 const root=fixture(t),js=resolve(root,'js'),moved=resolve(root,'original-js');
 // Junctions work without Developer Mode on Windows; only this exact link is unlinked.
 renameSync(js,moved);symlinkSync(moved,js,'junction');
 try{assert.throws(()=>buildPages(root),/SYMLINK/);}finally{unlinkSync(js);renameSync(moved,js);}
});
test('Secret scanner catches key formats and service-role JWT without printing values',()=>{
 const token=['eyJhbGciOiJIUzI1NiJ9',Buffer.from(JSON.stringify({role:'service_role'})).toString('base64url'),'signature'].join('.');
 for(const sample of ['sb_secret_'+'fake123','sbp_'+'x'.repeat(24),'-----BEGIN PRIVATE KEY-----','postgresql://user:fixture@host/db',token])assert(secretFindings(sample).length>0);
 assert.deepEqual(secretFindings('sb_publishable_public_is_not_a_server_secret'),[]);
});
test('Public Connected ignores legacy automatic Demo preference and keeps real callback handling',()=>{
 const {A,cleared}=authConfig(PUBLIC_CONFIG,'https://mayceren.github.io/NgekosAja.com/index.html?auth_flow=recovery&code=offline-placeholder');
 assert.equal(A.mode,'connected');assert.equal(A.connectedAvailable,true);assert.equal(A.initialCallback.present,true);assert.equal(A.initialCallback.code,'offline-placeholder');assert.equal(cleared.length,0);
});
test('Only explicit per-tab Demo survives refresh; exit and real callbacks clear intent',()=>{
 const first=authConfig(PUBLIC_CONFIG);assert.equal(first.A.mode,'connected');
 assert.equal(first.A.setMode('demo'),true);assert.equal(first.session.get(first.A.demoIntentKey),'explicit');
 const reload=authConfig(PUBLIC_CONFIG,undefined,first);assert.equal(reload.A.mode,'demo');
 const fresh=authConfig(PUBLIC_CONFIG,undefined,{local:first.local});assert.equal(fresh.A.mode,'connected');
 reload.A.setMode('connected');assert.equal(authConfig(PUBLIC_CONFIG,undefined,first).A.mode,'connected');
 first.A.setMode('demo');const callback=authConfig(PUBLIC_CONFIG,'https://mayceren.github.io/NgekosAja.com/index.html?code=offline',first);assert.equal(callback.A.mode,'connected');assert.equal(first.session.has(first.A.demoIntentKey),false);
 callback.A.user={id:'synthetic'};assert.equal(callback.A.setMode('demo'),false);
});
test('Public config rejects unknown secrets, wrong project, secret keys, unsafe flags and payments',()=>{
 assert.equal(validatePublicConfig(PUBLIC_CONFIG).defaultMode,'connected');
 for(const value of [{...PUBLIC_CONFIG,serviceRoleKey:'synthetic'},{...PUBLIC_CONFIG,supabaseUrl:'https://other.supabase.co'},{...PUBLIC_CONFIG,publishableKey:'sb_secret_'+'synthetic'},{...PUBLIC_CONFIG,connectedEnabled:false},{...PUBLIC_CONFIG,paymentSimulationEnabled:true}])assert.throws(()=>validatePublicConfig(value));
});
test('Public payment guard fails before capability, Auth or settlement transport',async()=>{
 const A={mode:'connected',config:{paymentSimulationEnabled:false},clearIdentity:()=>{}},B={fail:message=>new Error(message),scope:()=>{throw Error('UNEXPECTED_SCOPE_OR_TRANSPORT');}};
 const context={window:{NA:A,NB:B,NK:{}},sessionStorage:{},crypto:{}};vm.runInNewContext(readFileSync('js/services/payment-service.js','utf8'),context);
 const P=context.window.NPay;assert.equal(await P.check(),false);P.serverEnabled=true;assert.equal(P.allowed('rent'),false);
 await assert.rejects(P.invoke('simulate-rent-payment',{}),/Mode Demo/);await assert.rejects(P.confirm('rent','synthetic','qris'),/Mode Demo/);
});
test('Local connected defaults and four exact subpath callback URLs remain supported',()=>{
 const {A}=authConfig({supabaseUrl:'https://example.supabase.co',publishableKey:'sb_publishable_fixture'});
 assert.equal(A.connectedAvailable,true);assert.equal(A.mode,'connected');
 for(const flow of ['verify','recovery','email-change'])assert.equal(A.callbackUrl(flow),'https://mayceren.github.io/NgekosAja.com/index.html?auth_flow='+flow);
 assert.equal(A.setMode('demo'),true);assert.equal(A.setMode('connected'),true);
 const local=authConfig({},'http://127.0.0.1:5500/#/login');assert.equal(local.A.callbackUrl('recovery'),'http://127.0.0.1:5500/index.html?auth_flow=recovery');
});
test('Preview serves subpath artifact only and refuses internal paths and writes',async t=>{
 const root=fixture(t);buildPages(root);const server=createPagesServer(root);server.listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 try{
  await Promise.all([...PUBLIC_FILES,'config/runtime.js','.nojekyll',''].map(async file=>{const response=await fetch(base+'/NgekosAja.com/'+file);assert.equal(response.status,200);await response.arrayBuffer();}));
  for(const path of ['/','/css/style.css','/.env','/NgekosAja.com/.env','/NgekosAja.com/scripts/build-pages.mjs','/NgekosAja.com/docs/auth/AUTH_SETUP.md','/NgekosAja.com/../package.json'])assert.equal((await fetch(base+path)).status,404);
  assert.equal((await fetch(base+'/NgekosAja.com/index.html',{method:'POST'})).status,405);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
test('Workflow uploads only dist with minimum deploy permissions and no backend mutation',()=>{
 const workflow=readFileSync('.github/workflows/deploy-pages.yml','utf8');
 assert.match(workflow,/path: dist\s/);assert.match(workflow,/pages: write/);assert.match(workflow,/id-token: write/);assert.match(workflow,/enablement: false/);
 assert(!/pull_request_target|secrets\.|supabase |db reset|functions deploy|git push|npm (?:ci|install)/.test(workflow));
 for(const action of workflow.matchAll(/uses: (\S+)/g))assert(action[1].startsWith('actions/'));
});
