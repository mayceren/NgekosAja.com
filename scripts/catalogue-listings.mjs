// Default: Cloud SELECT only. Remote INSERT requires explicit approval fingerprint.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {target,listings,counts,validateContent,preflightSQL,applySQL,verificationSQL,fingerprint} from './lib/catalogue-listings.mjs';
import {PUBLIC_CONFIG} from './lib/pages-build.mjs';
const dir='docs/catalogue',cli=resolve('node_modules/supabase/dist/supabase.js');
const apply=process.argv.includes('--apply'),approval=process.argv.find(a=>a.startsWith('--approve-remote='))?.slice(17);
const all=v=>Array.isArray(v)?v.flatMap(all):v&&typeof v==='object'?[v,...Object.values(v).filter(x=>x&&typeof x==='object').flatMap(all)]:[];
const run=args=>{
 try{return JSON.parse(execFileSync(process.execPath,[cli,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:55000,maxBuffer:16*1024*1024}));}
 catch(e){
   const diagnostic=String(e.stderr||'');
   const category=/Access token not provided|not logged in|Unauthorized|expired|invalid.*token/i.test(diagnostic)?'CLI_AUTH_REQUIRED':/no such host|ENOTFOUND|network|connection|timeout|timed out|dial tcp/i.test(diagnostic)?'CLI_CONNECTION_UNAVAILABLE':'CLI_COMMAND_FAILED';
   throw Error(category+'_'+args[0].toUpperCase());
 }
};
const ensure=(ok,code)=>{if(!ok)throw Error(code);};
const query=(file,key,readonly=true)=>{
  const results=all(run(['db','query','--remote='+target.ref,...(readonly?['--read-only']:['--yes']),'--file',file,'--output-format','json']));
  const value=results.find(r=>Object.hasOwn(r,key))?.[key];
  ensure(value!==undefined,'QUERY_RESULT_INCOMPLETE');return typeof value==='string'?JSON.parse(value):value;
};
let started=false;
try{
 validateContent();mkdirSync(dir,{recursive:true});
 const sql=applySQL(),hash=fingerprint(sql);
 if(apply){ensure(approval===hash,'EXPLICIT_PLAN_APPROVAL_REQUIRED');const plan=JSON.parse(readFileSync(dir+'/plan.json','utf8'));ensure(plan.fingerprint===hash&&plan.status==='ready-for-approval','REVIEWED_PLAN_REQUIRED');}
 writeFileSync(dir+'/listings.json',JSON.stringify(listings,null,2)+'\n');
 writeFileSync(dir+'/insert-listings.sql',sql);
 writeFileSync(dir+'/preflight.sql',preflightSQL());
 writeFileSync(dir+'/verification.sql',verificationSQL());
 ensure(readFileSync('supabase/.temp/project-ref','utf8').trim()===target.ref,'LINKED_PROJECT_MISMATCH');
 ensure(all(run(['projects','list','--output-format','json'])).some(p=>(p.id===target.ref||p.ref===target.ref)&&p.name===target.name&&p.status==='ACTIVE_HEALTHY'),'HEALTHY_DEVELOPMENT_PROJECT_REQUIRED');
 const preflight=query(dir+'/preflight.sql','catalogue_preflight');
 const ready=preflight.target_properties===0&&preflight.target_name_collisions===0&&preflight.owners?.length===2&&preflight.owners.every(o=>o.ready)&&preflight.rls_enabled&&['wifi','ac','private_bathroom','furniture','shared_kitchen','parking','laundry'].every(c=>preflight.facility_codes.includes(c));
 if(!apply){
   const plan={checked_at:new Date().toISOString(),target,status:ready?'ready-for-approval':'blocked-review-existing-data',fingerprint:hash,counts,preflight,remote_mutations:false,auth_calls:0,emails_requested:0,apply_command:ready?`node scripts/catalogue-listings.mjs --apply --approve-remote=${hash}`:null};
   writeFileSync(dir+'/plan.json',JSON.stringify(plan,null,2)+'\n');
   console.log(JSON.stringify(plan));if(!ready)process.exitCode=1;
 }else{
   ensure(ready,'FRESH_PREFLIGHT_NOT_READY');started=true;
   const result=query(dir+'/insert-listings.sql','catalogue_verification',false);
   const postflight=query(dir+'/verification.sql','catalogue_verification');
   ensure(Object.entries(counts).every(([k,v])=>postflight[k]===v)&&postflight.published===20&&postflight.new_agreements===0&&postflight.promoted===0,'POSTFLIGHT_REVIEW_REQUIRED');
   const endpoint=new URL(PUBLIC_CONFIG.supabaseUrl+'/rest/v1/rpc/public_listings');
   ensure(endpoint.hostname===target.ref+'.supabase.co','PUBLIC_ENDPOINT_MISMATCH');
   endpoint.searchParams.set('id','in.('+listings.map(p=>p.id).join(',')+')');
   const response=await fetch(endpoint,{method:'POST',headers:{apikey:PUBLIC_CONFIG.publishableKey,'content-type':'application/json'},body:'{}',signal:AbortSignal.timeout(20000)});
   ensure(response.ok,'ANONYMOUS_CATALOGUE_READ_FAILED');const catalogue=await response.json();
   ensure(Array.isArray(catalogue)&&catalogue.length===20&&catalogue.every(p=>p.available_rooms===5&&!p.promoted&&!['owner_id','email','phone'].some(k=>Object.hasOwn(p,k))),'ANONYMOUS_CATALOGUE_VERIFICATION_FAILED');
   const report={completed_at:new Date().toISOString(),target,fingerprint:hash,status:'committed-and-verified',result,postflight,anonymous_catalogue:{http_status:response.status,listings:catalogue.length,private_identity_fields_absent:true},auth_calls:0,emails_requested:0};
   writeFileSync(dir+'/apply-results.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
 }
}catch(e){console.error(JSON.stringify({status:started?'apply-outcome-requires-read-only-review-do-not-rerun':'stopped-before-remote-write',code:/^[A-Z_]+$/.test(e.message)?e.message:'CATALOGUE_OPERATION_INCOMPLETE',credentials_printed:false,emails_requested:0}));process.exitCode=1;}
