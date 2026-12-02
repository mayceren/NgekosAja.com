// Actual Cloud, existing Prospect/Admin only. Never reruns the successful fixture/payment suite.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import vm from 'node:vm';
import {randomUUID} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {hiddenPrompt} from './lib/hidden-prompt.mjs';
import {negativeFetch} from './lib/payment-negative-checks.mjs';
const dir='docs/payment/cloud-e2e',output=dir+'/authorization-results.json';
let client,stage='private-terminal-and-existing-evidence',writeAllowed=false;
const passwords=new Map();
const report={scope:'actual-cloud-existing-prospect-admin-jwt-negative-only',started_at:new Date().toISOString(),status:'running',passed:[],failed:[],not_run:[],business_writes:false,emails_requested:0,passwords_saved:false,service_role_used:false};
const save=()=>{if(writeAllowed)writeFileSync(output,JSON.stringify(report,null,2)+'\n');};
try{
 if(process.argv.length!==2||!process.stdin.isTTY||!process.stdout.isTTY)throw Error('PRIVATE_TTY_WITHOUT_PASSWORD_ARGUMENTS_REQUIRED');
 if(existsSync(output))throw Error('PRIOR_NEGATIVE_RUN_REQUIRES_REVIEW');
 const plan=JSON.parse(readFileSync(dir+'/plan.json','utf8')),approval=JSON.parse(readFileSync(dir+'/approval.json','utf8')),e2e=JSON.parse(readFileSync(dir+'/results.json','utf8')),post=JSON.parse(readFileSync(dir+'/postflight.json','utf8'));
 if(!approval.approved||plan.fingerprint!==approval.fingerprint||e2e.approval_fingerprint!==approval.fingerprint||e2e.failed.length||!post.success||readFileSync('supabase/.temp/project-ref','utf8').trim()!=='wfmhsbdfdcugxblqsaob')throw Error('APPROVAL_OR_PREVIOUS_EVIDENCE_MISMATCH');
 const sandbox={window:{}};vm.runInNewContext(readFileSync(resolve('config/runtime.js'),'utf8'),sandbox,{timeout:1000});
 const config=sandbox.window.NGEKOSAJA_PUBLIC_CONFIG;
 if(config.supabaseUrl!=='https://wfmhsbdfdcugxblqsaob.supabase.co'||!config.publishableKey?.startsWith('sb_publishable_'))throw Error('PUBLIC_CONFIG_MISMATCH');
 writeAllowed=true;
 console.log('Hanya tes PENOLAKAN akses dua akun DEVELOPMENT existing; tanpa fixture baru/pembayaran/email.');
 for(const key of ['prospect','admin']){
  const password=await hiddenPrompt(`Password EXISTING dev-${key}@ngekosaja.test (Enter = belum diuji): `);
  if(password)passwords.set(key,password);else report.not_run.push(key+': existing password not supplied');
 }
 for(const key of [...passwords.keys()]){
  stage=key+'-login-profile-role';const account=plan.manifest.accounts.find(a=>a.key===key),email=`dev-${key}@ngekosaja.test`;
  const invoiceId=e2e.fixture_ids.invoices['tenant-a'],propertyId=e2e.fixture_ids.property;
  client=createClient(config.supabaseUrl,config.publishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:negativeFetch({email,userId:account.id,invoiceId,propertyId})}});
  const signed=await client.auth.signInWithPassword({email,password:passwords.get(key)});passwords.delete(key);
  if(signed.error||!signed.data.session||signed.data.user?.id!==account.id){
   // Future approved attempts can diagnose failures without raw Auth messages/headers/input.
   report.auth_failure={account:key,http_status:Number.isInteger(signed.error?.status)?signed.error.status:null,code:/^[a-z0-9_]+$/i.test(signed.error?.code||'')?signed.error.code:null};
   throw Error('FIXTURE_LOGIN_FAILED');
  }
  const current=await client.auth.getUser();
  if(current.error||current.data.user?.email!==email||current.data.user.id!==account.id||current.data.user.app_metadata?.development_fixture!=='ngekosaja-development-auth-v1')throw Error('FIXTURE_IDENTITY_MISMATCH');
  const [profile,roles]=await Promise.all([client.from('profiles').select('id').eq('id',account.id),client.from('user_roles').select('role').eq('user_id',account.id)]);
  if(profile.error||roles.error||profile.data.length!==1||!roles.data.some(r=>r.role===key))throw Error('FIXTURE_PROFILE_ROLE_MISMATCH');
  report.passed.push({account:key,check:'actual-cloud-login-getUser-profile-role'});save();
  for(const [kind,resource]of [['rent',invoiceId],['boost',propertyId]]){
   stage=key+'-'+kind+'-negative';
   const result=await client.functions.invoke('simulate-'+kind+'-payment',{body:{[kind==='rent'?'invoice_id':'property_id']:resource,method:'qris',idempotency_key:randomUUID()}});
   let body;try{body=await result.error?.context?.json();}catch{}
   if(!result.error||result.error.context?.status!==403||body?.code!=='DEVELOPMENT_ACCOUNT_REQUIRED')throw Error('EXPECTED_DEVELOPMENT_ROLE_DENIAL_NOT_OBSERVED');
   report.passed.push({account:key,check:kind+'-settlement-denied',http_status:403,code:'DEVELOPMENT_ACCOUNT_REQUIRED'});save();
  }
  stage=key+'-server-only-probe';
  const server=await client.rpc('server_simulate_payment',{actor:null,payment_kind:'rent',resource_id:null,simulated_method:'qris',request_key:randomUUID()});
  if(!server.error||![401,403,404].includes(server.status))throw Error('SERVER_RPC_DENIAL_NOT_OBSERVED');
  report.passed.push({account:key,check:'server-only-rpc-denied',http_status:server.status});
  const logout=await client.auth.signOut({scope:'local'});if(logout.error)throw Error('LOGOUT_FAILED');client=null;
  report.passed.push({account:key,check:'session-logout'});save();console.log('PASS:',key,'login/profile/role, kedua Edge 403, server-only ditolak, logout.');
 }
 report.status=report.not_run.length?'incomplete-password-not-supplied':'passed';
}catch(error){
 report.status='failed-or-cancelled';report.failed.push({stage,code:/^[A-Z_]+$/.test(error.message)?error.message:'CHECK_FAILED_OR_CANCELLED'});process.exitCode=1;
}finally{
 passwords.clear();if(client)try{await client.auth.signOut({scope:'local'});}catch{}
 report.finished_at=new Date().toISOString();save();
 console.log(JSON.stringify({status:report.status,passed:report.passed.length,failed:report.failed.length,not_run:report.not_run.length,emails_requested:0,report:output}));
}
