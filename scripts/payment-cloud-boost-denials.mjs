// ACTUAL Cloud denial-only, separate from fixture/checkout/mock runners. No service key.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import vm from 'node:vm';
import {createClient} from '@supabase/supabase-js';
import {hiddenPrompt} from './lib/hidden-prompt.mjs';
import {boostDenialFetch} from './lib/boost-denial-guard.mjs';
const dir='docs/payment/boost-denials',ref='wfmhsbdfdcugxblqsaob',property='c5a40f26-3b9e-4196-ae81-8328fe7fd746';
const all=v=>Array.isArray(v)?v.flatMap(all):v&&typeof v==='object'?[v,...Object.values(v).filter(x=>x&&typeof x==='object').flatMap(all)]:[];
const requireOk=(ok,code)=>{if(!ok)throw Error(code);};
const cli=args=>JSON.parse(execFileSync(process.execPath,[resolve('node_modules/supabase/dist/supabase.js'),...args],{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:60000}));
function inventory(){
 requireOk(readFileSync('supabase/.temp/project-ref','utf8').trim()===ref,'PROJECT_LINK_MISMATCH');
 const sql=`select jsonb_build_object('checked_at',now(),'property',(select jsonb_build_object('id',p.id,'owner_id',p.owner_id,'status',p.publication_status,'fixture_owned',u.raw_app_meta_data->>'development_fixture'='ngekosaja-development-auth-v1','active_campaigns',(select count(*) from public.boost_campaigns where property_id=p.id and end_date>(now() at time zone 'Asia/Jakarta')::date)) from public.properties p join auth.users u on u.id=p.owner_id where p.id='${property}'),
 'accounts',(select jsonb_agg(jsonb_build_object('id',u.id,'key',replace(split_part(email,'@',1),'dev-',''),'fixture_owned',raw_app_meta_data->>'development_fixture'='ngekosaja-development-auth-v1','confirmed',email_confirmed_at is not null,'roles',(select jsonb_agg(role order by role) from public.user_roles where user_id=u.id))) from auth.users u where email in('dev-prospect@ngekosaja.test','dev-admin@ngekosaja.test')),
 'hashes',jsonb_build_object(${['transactions','payment_attempts','boost_campaigns','properties','rooms','rental_agreements','invoices','profiles','user_roles','notifications','complaints','automation_runs','automation_settings'].map(t=>"'"+t+"',(select md5(coalesce(string_agg(to_jsonb(x)::text,'' order by to_jsonb(x)::text),'')) from public."+t+' x)').join(',')}),
 'history',(select count(*) from supabase_migrations.schema_migrations),'jobs_active',(select count(*) from cron.job where active),'settings_enabled',(select count(*) from public.automation_settings where enabled)) boost_denial_inventory;`;
 mkdirSync('.database-test/phase6-stage-b',{recursive:true});const file='.database-test/phase6-stage-b/boost-denial-readonly.sql';writeFileSync(file,sql);
 const value=all(cli(['db','query','--remote='+ref,'--read-only','--file',file,'--output-format','json'])).find(x=>x.boost_denial_inventory)?.boost_denial_inventory;
 requireOk(value,'READ_ONLY_INVENTORY_UNAVAILABLE');const result=typeof value==='string'?JSON.parse(value):value;
 requireOk(result.property?.id===property&&result.property.status==='archived'&&result.property.fixture_owned&&result.property.active_campaigns===1,'EXISTING_ARCHIVED_ALREADY_BOOSTED_FIXTURE_REQUIRED');
 requireOk(result.accounts.length===2&&result.accounts.every(a=>a.fixture_owned&&a.confirmed&&a.roles.includes(a.key))&&result.history===16&&result.jobs_active===0&&result.settings_enabled===0,'DENIAL_CONTEXT_CHANGED');
 return result;
}
const report={scope:'actual-cloud-prospect-admin-boost-denial-only',started_at:new Date().toISOString(),status:'running',passed:[],failed:[],emails_requested:0,business_writes_permitted:false,passwords_saved:false,service_role_used:false,personal_account_used:false};
let client,stage='read-only-preflight',saveAllowed=false;
const save=()=>{if(saveAllowed)writeFileSync(dir+'/results.json',JSON.stringify(report,null,2)+'\n');};
try{
 mkdirSync(dir,{recursive:true});
 requireOk(process.argv.length===3&&['--review-only','--run-denials'].includes(process.argv[2]),'EXPLICIT_DENIAL_MODE_REQUIRED');
 const before=inventory();
 if(process.argv[2]==='--review-only'){
  writeFileSync(dir+'/review.json',JSON.stringify({scope:'cloud-read-only-plan',checked_at:new Date().toISOString(),authorized_context:'User requested continuation of remaining verification; denial-only, no fixture or business mutation.',property_id:property,expected:'Prospect and Admin each HTTP403 DEVELOPMENT_ACCOUNT_REQUIRED before any Boost; archived/already-promoted property also blocks settlement if a guard regresses.',inventory:before,emails_requested:0,business_writes_permitted:false},null,2)+'\n');
  console.log(JSON.stringify({success:true,scope:'read-only-boost-denial-plan',business_writes:false,accounts:before.accounts.map(a=>a.key)}));
 }else{
  requireOk(process.stdin.isTTY&&process.stdout.isTTY,'PRIVATE_INTERACTIVE_TERMINAL_REQUIRED');
  requireOk(!existsSync(dir+'/results.json'),'PRIOR_DENIAL_RUN_REQUIRES_REVIEW');
  saveAllowed=true;report.before=before;save();
  const sandbox={window:{}};vm.runInNewContext(readFileSync('config/runtime.js','utf8'),sandbox,{timeout:1000});const config=sandbox.window.NGEKOSAJA_PUBLIC_CONFIG;
  requireOk(config.supabaseUrl==='https://'+ref+'.supabase.co'&&config.publishableKey?.startsWith('sb_publishable_'),'PUBLIC_CONFIG_MISMATCH');
  console.log('Hanya penolakan BOOST Prospect/Admin existing. Tidak ada checkout, campaign, fixture, reset atau email.');
  for(const key of ['prospect','admin']){
   stage=key+'-existing-password-and-login';
   const account=before.accounts.find(a=>a.key===key),email='dev-'+key+'@ngekosaja.test';
   let password=await hiddenPrompt('Password EXISTING '+email+' (tersembunyi, Ctrl+C batal): ');
   requireOk(password,'EXISTING_PASSWORD_NOT_SUPPLIED');
   client=createClient(config.supabaseUrl,config.publishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:boostDenialFetch({email,userId:account.id,propertyId:property})}});
   const signed=await client.auth.signInWithPassword({email,password});password=null;
   if(signed.error||signed.data.user?.id!==account.id||!signed.data.session){report.auth_failure={account:key,http_status:signed.error?.status||null};throw Error('EXISTING_LOGIN_FAILED_NO_RETRY');}
   const current=await client.auth.getUser();
   requireOk(!current.error&&current.data.user.id===account.id&&current.data.user.email===email&&current.data.user.app_metadata?.development_fixture==='ngekosaja-development-auth-v1','VERIFIED_FIXTURE_IDENTITY_REQUIRED');
   const [profile,roles]=await Promise.all([client.from('profiles').select('id').eq('id',account.id),client.from('user_roles').select('role').eq('user_id',account.id)]);
   requireOk(!profile.error&&!roles.error&&profile.data.length===1&&roles.data.some(r=>r.role===key),'PROFILE_ROLE_MISMATCH');
   report.passed.push({account:key,check:'actual-cloud-existing-login-getUser-profile-role'});save();
   stage=key+'-boost-edge-denial';
   const edge=await client.functions.invoke('simulate-boost-payment',{body:{property_id:property,method:'qris',idempotency_key:randomUUID()}});
   let body;try{body=await edge.error?.context?.json();}catch{}
   requireOk(edge.error&&edge.error.context?.status===403&&body?.code==='DEVELOPMENT_ACCOUNT_REQUIRED','EXPECTED_BOOST_ROLE_DENIAL_NOT_OBSERVED');
   report.passed.push({account:key,check:'actual-boost-edge-denial',http_status:403,code:'DEVELOPMENT_ACCOUNT_REQUIRED'});save();
   requireOk(!(await client.auth.signOut({scope:'local'})).error,'LOCAL_SESSION_LOGOUT_FAILED');client=null;
   report.passed.push({account:key,check:'logout'});save();console.log('PASS:',key,'Boost HTTP403, semantik development account guard.');
  }
  stage='read-only-postflight';report.after=inventory();
  requireOk(JSON.stringify(before.hashes)===JSON.stringify(report.after.hashes),'EXISTING_BUSINESS_ROWS_CHANGED');
  report.passed.push({check:'independent-financial-and-business-hashes-unchanged'});report.status='passed';
 }
}catch(e){report.status='failed-or-cancelled';report.failed.push({stage,code:/^[A-Z_]+$/.test(e.message)?e.message:'DENIAL_CHECK_FAILED_OR_CANCELLED'});process.exitCode=1;}
finally{
 if(client)try{await client.auth.signOut({scope:'local'});}catch{}
 report.finished_at=new Date().toISOString();save();
 if(saveAllowed||report.failed.length)console.log(JSON.stringify({status:report.status,passed:report.passed.length,failed:report.failed,emails_requested:0,business_writes:false,report:dir+'/results.json'}));
}
