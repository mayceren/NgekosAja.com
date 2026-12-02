// SELECT and GET/OPTIONS only. Never signs in, signs up, sends email or changes Cloud.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {PUBLIC_CONFIG} from './lib/pages-build.mjs';
const ref='wfmhsbdfdcugxblqsaob',out='docs/deployment/connected';mkdirSync(out,{recursive:true});
const all=v=>Array.isArray(v)?v.flatMap(all):v&&typeof v==='object'?[v,...Object.values(v).filter(x=>x&&typeof x==='object').flatMap(all)]:[];
const cli=args=>JSON.parse(execFileSync(process.execPath,[resolve('node_modules/supabase/dist/supabase.js'),...args],{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:55000,maxBuffer:16*1024*1024}));
const ensure=(ok,code)=>{if(!ok)throw Error(code);};
const report={checked_at:new Date().toISOString(),scope:'cloud-read-only-public-security-review',remote_mutations:false,login_attempts:0,signup_attempts:0,emails_requested:0,identities_saved:false,service_key_used:false,checks:{},limitations:[]};
const query=(file,key)=>{const sql=readFileSync(file,'utf8').replace(/^begin read only;\s*$/gim,'').replace(/^commit;\s*$/gim,'');mkdirSync('.database-test/pages-security',{recursive:true});const local='.database-test/pages-security/'+file.split('/').at(-1);writeFileSync(local,sql);const value=all(cli(['db','query','--remote='+ref,'--read-only','--file',local,'--output-format','json'])).find(x=>Object.hasOwn(x,key))?.[key];ensure(value!==undefined,'READ_ONLY_QUERY_INCOMPLETE');return typeof value==='string'?JSON.parse(value):value;};
try{
 ensure(readFileSync('supabase/.temp/project-ref','utf8').trim()===ref,'LINKED_PROJECT_MISMATCH');
 ensure(all(cli(['projects','list','--output-format','json'])).some(p=>(p.id===ref||p.ref===ref)&&p.name==='ngekosaja-development'&&p.status==='ACTIVE_HEALTHY'),'HEALTHY_DEVELOPMENT_PROJECT_REQUIRED');
 const core=query('supabase/review/phase6-postflight.sql','phase6_postflight');
 report.schema={migrations:core.history.length,tables:core.public_tables,policies:core.policies,rls_disabled:core.rls_disabled,invalid_constraints:core.invalid_constraints,invalid_indexes:core.invalid_indexes,unsafe_definer_paths:core.unsafe_definer_paths,browser_server_writer:core.server_writer_authenticated,anonymous_server_writer:core.server_writer_anon};
 report.checks.schema_security=core.history.length===16&&core.rls_disabled===0&&core.invalid_constraints===0&&core.invalid_indexes===0&&core.unsafe_definer_paths===0&&!core.server_writer_authenticated&&!core.server_writer_anon;
 report.privacy=query('supabase/review/pages-public-security.sql','pages_public_security');
 report.checks.private_storage=report.privacy.storage_buckets.length===5&&report.privacy.storage_buckets.every(b=>!b.public)&&report.privacy.storage_policies.length===3;
 report.checks.signup_role_guard=report.privacy.signup_trigger_enabled&&report.privacy.signup_prospect_default&&!report.privacy.browser_role_elevation&&!report.privacy.anonymous_role_elevation;
 report.checks.development_properties_not_published=report.privacy.published_development_properties===0;
 report.checks.payment_rpc_server_only=report.privacy.payment_writers.length>0&&report.privacy.payment_writers.every(p=>!p.anonymous&&!p.authenticated);
 const cron=query('supabase/review/phase6-cron-inventory.sql','phase6_cron_inventory');report.scheduler={jobs:cron.jobs.length,active:cron.jobs.filter(j=>j.active).length,enabled_settings:core.settings.filter(s=>s.enabled).length};
 const diff=cli(['config','diff','--remote='+ref,'--output-format','json']);
 const local=readFileSync('supabase/config.toml','utf8');
 const selected=['auth.site_url','auth.additional_redirect_urls','auth.enable_signup','auth.email.enable_signup','auth.email.enable_confirmations','auth.email.max_frequency','auth.rate_limit.email_sent','auth.rate_limit.sign_in_sign_ups','auth.rate_limit.token_refresh','auth.rate_limit.token_verifications','auth.captcha.enabled'];
 report.hosted_config={};
 for(const path of selected){
  const change=diff.changes?.find(c=>c.path.join('.')===path);
  if(change){report.hosted_config[path]={observed:true,value:change.remote};continue;}
  const parts=path.split('.'),key=parts.pop(),section=parts.join('.'),escaped=section.replaceAll('.','\\.');
  const body=local.match(new RegExp('^\\['+escaped+'\\]\\s*\\n([\\s\\S]*?)(?=^\\[|$(?![\\s\\S]))','m'))?.[1];
  const raw=body?.match(new RegExp('^'+key+'\\s*=\\s*([^\\r\\n]+)','m'))?.[1]?.trim();
  let value;try{value=JSON.parse(raw);}catch{}
  report.hosted_config[path]=value!==undefined?{observed:true,value,source:'local field equals hosted config per CLI diff'}:{observed:false};
 }
 const headers={apikey:PUBLIC_CONFIG.publishableKey,Origin:'https://mayceren.github.io'};
 const response=await fetch(PUBLIC_CONFIG.supabaseUrl+'/auth/v1/settings',{headers,signal:AbortSignal.timeout(20000)});ensure(response.ok,'PUBLIC_AUTH_SETTINGS_UNAVAILABLE');const settings=await response.json();
 report.public_auth={http_status:response.status,disable_signup:settings.disable_signup??null,email_enabled:settings.external?.email??null,mailer_autoconfirm:settings.mailer_autoconfirm??null,captcha_enabled:settings.captcha_enabled??null,allow_origin:response.headers.get('access-control-allow-origin')};
 const listingsResponse=await fetch(PUBLIC_CONFIG.supabaseUrl+'/rest/v1/rpc/public_listings',{method:'POST',headers:{...headers,'content-type':'application/json'},body:'{}',signal:AbortSignal.timeout(20000)});ensure(listingsResponse.ok,'PUBLIC_LISTINGS_READ_UNAVAILABLE');const listings=await listingsResponse.json();ensure(Array.isArray(listings),'PUBLIC_LISTINGS_SHAPE');
 report.catalogue={http_status:listingsResponse.status,published_rows:listings.length,private_identity_fields_present:listings.some(row=>['owner_id','tenant_id','email','phone','room_id'].some(k=>Object.hasOwn(row,k))),development_marker_visible:listings.some(row=>/DEVELOPMENT|PHASE6B|QA/i.test(row.name||'')),allow_origin:listingsResponse.headers.get('access-control-allow-origin')};
 report.private_reads=[];
 for(const table of ['profiles','user_roles','properties','tenants','invoices','transactions','messages','notifications']){
  const r=await fetch(PUBLIC_CONFIG.supabaseUrl+'/rest/v1/'+table+'?select=*&limit=1',{headers,signal:AbortSignal.timeout(20000)});const body=await r.json();
  report.private_reads.push({table,status:r.status,rows_visible:r.ok&&Array.isArray(body)?body.length:0,denied_or_empty:!r.ok||Array.isArray(body)&&body.length===0});
 }
 report.edge_metadata=all(cli(['functions','list','--remote='+ref,'--output-format','json'])).filter(f=>f.slug&&f.status).map(f=>({name:f.slug,status:f.status,verify_jwt:f.verify_jwt,version:f.version}));
 report.payment_preflight=[];
 for(const name of ['simulate-rent-payment','simulate-boost-payment']){
  const r=await fetch(PUBLIC_CONFIG.supabaseUrl+'/functions/v1/'+name,{method:'OPTIONS',headers:{Origin:'https://mayceren.github.io','Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,apikey,content-type'},signal:AbortSignal.timeout(20000)});
  report.payment_preflight.push({function:name,status:r.status,pages_origin_allowed:r.headers.get('access-control-allow-origin')==='https://mayceren.github.io'});
 }
 report.checks.anonymous_isolation=report.private_reads.every(r=>r.denied_or_empty);
 report.checks.safe_catalogue=!report.catalogue.private_identity_fields_present&&!report.catalogue.development_marker_visible;
 report.checks.pages_payment_origin_not_allowed=report.payment_preflight.every(p=>!p.pages_origin_allowed&&p.status===403);
 report.status='read-only-review-completed-public-release-not-approved';
 report.limitations=['No real Cloud login/signup or email.','No authenticated cross-user/Realtime/Storage E2E repeated; earlier results remain historical.','Rate configuration is not evidence of load/abuse resilience.','Public registration readiness requires manual hosted-config review and separate approval.'];
}catch(e){report.status='incomplete';report.error_code=/^[A-Z_]+$/.test(e.message)?e.message:'READ_ONLY_REVIEW_FAILED';process.exitCode=1;}
writeFileSync(out+'/cloud-readonly-review.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({status:report.status,checks:report.checks,remote_mutations:false,login_attempts:0,emails_requested:0,report:out+'/cloud-readonly-review.json'}));
