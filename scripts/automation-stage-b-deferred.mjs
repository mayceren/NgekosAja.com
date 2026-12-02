// --review-only is SELECT-only. --run-deferred is gated by the real DB clock and private TTY.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {createClient} from '@supabase/supabase-js';
import {fingerprint} from './lib/automation-stage-b-plan.mjs';
import {controlledSql} from './lib/automation-controlled-sql.mjs';
import {reviewDeferred,deferredTenantFetch} from './lib/automation-deferred-checks.mjs';
import {hiddenPrompt} from './lib/hidden-prompt.mjs';
const base='docs/automation/stage-b',live=base+'/live',out=live+'/deferred';
const plan=JSON.parse(readFileSync(base+'/plan.json','utf8')),m=plan.manifest,receipt=JSON.parse(readFileSync(live+'/callback-fixed-results.json','utf8'));
const cid=receipt.fixture_ids.confirmation_complaint,account=m.accounts.find(a=>a.key==='tenant-a'),spec=m.complaints.find(c=>c.kind==='confirmation');
const requireOk=(ok,code)=>{if(!ok)throw Error(code);},literal=v=>"'"+String(v).replaceAll("'","''")+"'";
const uuid=v=>{requireOk(/^[a-f0-9-]{36}$/.test(v),'INVALID_APPROVED_UUID');return literal(v)+'::uuid';};
const all=v=>Array.isArray(v)?v.flatMap(all):v&&typeof v==='object'?[v,...Object.values(v).filter(x=>x&&typeof x==='object').flatMap(all)]:[];
const cli=args=>JSON.parse(execFileSync(process.execPath,[resolve('node_modules/supabase/dist/supabase.js'),...args],{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:60000,maxBuffer:16*1024*1024}));
function query(sql,key,readOnly=true){
 mkdirSync('.database-test/phase6-stage-b',{recursive:true});const file='.database-test/phase6-stage-b/deferred-'+process.pid+'.sql';writeFileSync(file,sql);
 const result=all(cli(['db','query','--remote='+m.project.ref,'--file',file,...(readOnly?['--read-only']:['--yes']),'--output-format','json'])).find(x=>Object.hasOwn(x,key))?.[key];
 requireOk(result!==undefined,'DEFERRED_QUERY_RESULT_UNAVAILABLE');return typeof result==='string'?JSON.parse(result):result;
}
function validate(){
 requireOk(fingerprint(m)===plan.fingerprint&&receipt.approval_fingerprint===plan.fingerprint&&receipt.status==='immediate-stage-b2-passed-deferred-and-scope-gaps-pending'&&!receipt.failed.length,'COMPLETED_APPROVED_IMMEDIATE_RUN_REQUIRED');
 requireOk(readFileSync('supabase/.temp/project-ref','utf8').trim()===m.project.ref,'PROJECT_LINK_CHANGED');
 for(const a of [...m.execution_artifacts.sources,...m.execution_artifacts.guarded_sql.map(a=>({...a,file:base+'/'+a.file}))])requireOk(createHash('sha256').update(readFileSync(a.file)).digest('hex')===a.sha256,'FROZEN_APPROVAL_ARTIFACT_CHANGED');
 requireOk(createHash('sha256').update(readFileSync('supabase/migrations/20261202000100_smart_automation.sql')).digest('hex')===m.migration_sha256,'APPLIED_MIGRATION_CHANGED');
 const health=all(cli(['projects','list','--output-format','json']));requireOk(health.some(x=>(x.id===m.project.ref||x.ref===m.project.ref)&&x.name===m.project.name&&x.status==='ACTIVE_HEALTHY'),'DEVELOPMENT_PROJECT_HEALTH_CHANGED');
}
function inventory(priorIds){
 const fixtureIds=m.new_manual_invoices.map(i=>i.id).concat(receipt.fixture_ids.recurring_invoice);
 return query(`select jsonb_build_object('server_now',clock_timestamp(),'history',(select count(*) from supabase_migrations.schema_migrations),
 'confirmation',(select to_jsonb(c) from public.complaints c where id=${uuid(cid)}),
 'other_complaints',(select jsonb_agg(to_jsonb(c) order by id) from public.complaints c where id in (${m.complaints.filter(c=>c.id).map(c=>uuid(c.id)).join(',')})),
 'invoices',(select jsonb_agg(to_jsonb(i) order by id) from public.invoices i where id in (${fixtureIds.map(uuid).join(',')})),
 'schedule',(select to_jsonb(s) from public.recurring_invoices s where id=${uuid(m.recurring.schedule_id)}),
 'settings',(select jsonb_agg(to_jsonb(s) order by job_name) from public.automation_settings s),'cron',(select jsonb_agg(to_jsonb(j) order by jobid) from cron.job j),
 'cron_logs',(select count(*) from cron.job_run_details),
 'workflow_notifications',(select count(*) from public.notifications where dedupe_key like ${literal('workflow:'+cid+':confirmation:%')}),
 'workflow_recipient_correct',(select coalesce(bool_and(user_id=${uuid(account.id)}),true) from public.notifications where dedupe_key like ${literal('workflow:'+cid+':confirmation:%')}),
 'notification_ids',(select jsonb_agg(id order by id) from public.notifications),
 'old_invoices_hash',(select md5(coalesce(string_agg(to_jsonb(i)::text,'' order by id),'')) from public.invoices i where id not in (${fixtureIds.map(uuid).join(',')})),
 'prior_notifications_hash',(select md5(coalesce(string_agg(to_jsonb(n)::text,'' order by id),'')) from public.notifications n ${priorIds?'where id in('+priorIds.map(uuid).join(',')+')':''}),
 'runs',(select jsonb_agg(to_jsonb(r) order by request_key) from public.automation_runs r where request_key in (${Object.values(m.controlled_execution.request_keys).map(uuid).join(',')})),
 'hashes',jsonb_build_object(${['transactions','payment_attempts','boost_campaigns','properties','rooms','rental_agreements','invoices','profiles','user_roles','recurring_invoices','complaint_analyses','complaint_suggestions','complaint_attachments','media_uploads'].map(t=>literal(t)+",(select md5(coalesce(string_agg(to_jsonb(x)::text,'' order by to_jsonb(x)::text),'')) from public."+t+' x)').join(',')},'other_complaints',(select md5(coalesce(string_agg(to_jsonb(c)::text,'' order by id),'')) from public.complaints c where id<>${uuid(cid)})),
 'counts',jsonb_build_object(${['automation_runs','notifications','complaint_histories','complaint_notes','activity_logs'].map(t=>literal(t)+', (select count(*) from public.'+t+')').join(',')},'storage_objects',(select count(*) from storage.objects))) deferred_inventory;`,'deferred_inventory');
}
const result={scope:'actual-cloud-deferred-confirmation-only',started_at:new Date().toISOString(),status:'running',passed:[],failed:[],emails_requested:0,passwords_saved:false,service_role_used:false,personal_account_used:false,scheduled_worker_tested:false,approval_fingerprint:plan.fingerprint};
let client,writeResult=false,stage='read-only-review';
const save=()=>{if(writeResult)writeFileSync(out+'/results.json',JSON.stringify(result,null,2)+'\n');};
try{
 const reviewOnly=process.argv.length===3&&process.argv[2]==='--review-only',run=process.argv.length===4&&process.argv[2]==='--run-deferred'&&process.argv[3]==='--approve-remote='+plan.fingerprint;
 requireOk(reviewOnly||run,'EXPLICIT_REVIEW_OR_APPROVED_DEFERRED_MODE_REQUIRED');
 mkdirSync(out,{recursive:true});validate();
 const before=inventory(),review=reviewDeferred(m,receipt,before),prior=JSON.parse(readFileSync(live+'/postflight.json','utf8'));
 requireOk(JSON.stringify(before.cron)===JSON.stringify(prior.cron)&&before.cron_logs===0,'PERMANENT_CRON_CHANGED');
 requireOk(['transactions','payment_attempts','boost_campaigns','properties','rooms','rental_agreements','profiles','user_roles'].every(k=>before.hashes[k]===prior.preserved[k])&&before.old_invoices_hash===prior.preserved.old_invoices&&before.counts.storage_objects===prior.counts.storage_objects,'PREEXISTING_DATA_DRIFT_REQUIRES_REVIEW');
 const functions=query(readFileSync('supabase/review/phase6-preservation-inventory.sql','utf8').replace(/^begin read only;\s*$/gim,'').replace(/^commit;\s*$/gim,''),'phase6_preservation_inventory').functions;
 requireOk(JSON.stringify(functions)===JSON.stringify(JSON.parse(readFileSync(live+'/final-review.json','utf8')).function_fingerprints),'DATABASE_FUNCTIONS_CHANGED');
 const core=query(readFileSync('supabase/review/phase6-postflight.sql','utf8').replace(/^begin read only;\s*$/gim,'').replace(/^commit;\s*$/gim,''),'phase6_postflight');
 requireOk(core.history.length===16&&core.public_tables===38&&core.foreign_keys===64&&core.policies===52&&core.rls_disabled===0&&core.invalid_constraints===0&&core.invalid_indexes===0&&core.unsafe_definer_paths===0&&core.public_execute_grants===0&&!core.server_writer_anon&&!core.server_writer_authenticated&&core.cron_effective_browser_function_access===0,'SCHEMA_OR_SECURITY_DRIFT');
 writeFileSync(out+'/review.json',JSON.stringify({checked_at:new Date().toISOString(),scope:'cloud-select-only-no-login-no-worker',approval_fingerprint:plan.fingerprint,review,inventory:before,functions_unchanged:true,schema_security_checks:true,remote_mutations:false},null,2)+'\n');
 if(reviewOnly||!review.eligible){
  console.log(JSON.stringify({success:true,scope:'deferred-read-only-review',eligible:review.eligible,reason:review.reason,not_before:review.not_before,not_after:review.not_after,remote_mutations:false}));
 }else{
  requireOk(process.stdin.isTTY&&process.stdout.isTTY,'PRIVATE_INTERACTIVE_TERMINAL_REQUIRED');
  requireOk(!existsSync(out+'/results.json'),'PRIOR_DEFERRED_RUN_REQUIRES_REVIEW');
  writeResult=true;result.before=before;save();stage='tenant-a-existing-login';
  const sandbox={window:{}};vm.runInNewContext(readFileSync('config/runtime.js','utf8'),sandbox,{timeout:1000});const config=sandbox.window.NGEKOSAJA_PUBLIC_CONFIG;
  requireOk(config.supabaseUrl==='https://'+m.project.ref+'.supabase.co'&&config.publishableKey?.startsWith('sb_publishable_'),'PUBLIC_CONFIG_CHANGED');
  const note=m.marker+' konfirmasi penyelesaian setelah pengingat 48 jam',email='dev-tenant-a@ngekosaja.test';
  console.log('Window48-72jam DB valid. Hanya reminder konfirmasi existing dan Tenant A resolve; tidak ada fixture baru/Cron/email.');
  let password=await hiddenPrompt('Password EXISTING '+email+' (tersembunyi): ');requireOk(password,'EXISTING_PASSWORD_NOT_SUPPLIED');
  client=createClient(config.supabaseUrl,config.publishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:deferredTenantFetch({email,userId:account.id,complaintId:cid,note,authorized:true})}});
  const signed=await client.auth.signInWithPassword({email,password});password=null;
  if(signed.error||signed.data.user?.id!==account.id||!signed.data.session){result.auth_failure={http_status:signed.error?.status||null};throw Error('EXISTING_LOGIN_FAILED_NO_RETRY');}
  const verified=await client.auth.getUser(),roles=await client.from('user_roles').select('role').eq('user_id',account.id);
  requireOk(!verified.error&&verified.data.user.id===account.id&&verified.data.user.app_metadata?.development_fixture==='ngekosaja-development-auth-v1'&&!roles.error&&roles.data.some(r=>r.role==='tenant'),'VERIFIED_EXISTING_TENANT_A_REQUIRED');
  result.passed.push('Actual Tenant A JWT and existing tenant role verified');save();
  stage='fresh-real-age-before-operator';requireOk(reviewDeferred(m,receipt,inventory()).eligible,'REAL_WINDOW_OR_FIXTURE_CHANGED_BEFORE_WORKER');
  for(const key of ['m5','m5','m6']){
   stage='approved-guarded-worker-'+key;const committed=query(controlledSql(m,'reminders',key,{deferred:true}),'phase6_stage_b_result',false);
   requireOk(committed.errors===0&&committed.created===(key==='m5'?1:0),'DEFERRED_COMMIT_OR_REPLAY_UNEXPECTED');
   (result.worker_results??=[]).push({key,result:committed});save();
  }
  result.passed.push('Real48h confirmation reminder once; same-key replay and new-key retry no duplicate');save();
  stage='tenant-read-and-confirm';
  const notification=await client.from('notifications').select('id,user_id,dedupe_key').eq('user_id',account.id).like('dedupe_key','workflow:'+cid+':confirmation:%');
  requireOk(!notification.error&&notification.data.length===1,'TENANT_OWN_REMINDER_NOT_VISIBLE');
  const resolved=await client.rpc('transition_complaint',{target_complaint:cid,next_status:'resolved',treatment_note:note});requireOk(!resolved.error,'TENANT_CONFIRMATION_FAILED');
  result.passed.push('Actual Tenant A sees one own follow-up and confirms resolution through protected RPC');save();
  stage='independent-read-only-postflight';const after=inventory(before.notification_ids);result.after=after;
  requireOk(after.confirmation.status==='resolved'&&after.confirmation.confirmed_at&&after.workflow_notifications===1&&after.workflow_recipient_correct,'DEFERRED_FINAL_STATE_INVALID');
  requireOk(JSON.stringify(before.hashes)===JSON.stringify(after.hashes)&&before.prior_notifications_hash===after.prior_notifications_hash&&JSON.stringify(before.cron)===JSON.stringify(after.cron)&&after.settings.every(s=>!s.enabled)&&after.cron_logs===0,'PREEXISTING_DATA_OR_CRON_CHANGED');
  requireOk(after.counts.automation_runs-before.counts.automation_runs===2&&after.runs.length===10&&after.counts.notifications-before.counts.notifications===2&&after.counts.complaint_histories-before.counts.complaint_histories===1&&after.counts.complaint_notes-before.counts.complaint_notes===1&&after.counts.storage_objects===before.counts.storage_objects,'DEFERRED_ROW_BUDGET_INVALID');
  result.passed.push('Read-only final state, dedupe, row budget and preexisting hashes verified; all three complaints now resolved');
  requireOk(!(await client.auth.signOut({scope:'local'})).error,'LOGOUT_FAILED');client=null;result.status='passed-deferred-b2-complete-scheduler-still-pending';
 }
}catch(e){result.status='failed-or-stopped';result.failed.push({stage,code:/^[A-Z0-9_]+$/.test(e.message)?e.message:'DEFERRED_CHECK_FAILED'});process.exitCode=1;}
finally{
 if(client)try{await client.auth.signOut({scope:'local'});}catch{}
 result.finished_at=new Date().toISOString();save();if(writeResult||result.failed.length)console.log(JSON.stringify({status:result.status,passed:result.passed.length,failed:result.failed,emails_requested:0}));
}
