// Approved Stage B2 only. Operator SQL runs through the linked CLI, never a forged JWT.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {controlledSql} from './lib/automation-controlled-sql.mjs';
import {fingerprint} from './lib/automation-stage-b-plan.mjs';
const directory='docs/automation/stage-b',live=directory+'/live';
const plan=JSON.parse(readFileSync(directory+'/plan.json','utf8')),m=plan.manifest;
const args=Object.fromEntries(process.argv.slice(2).map(a=>a.replace(/^--/,'').split('=')));
const ensure=(ok,code)=>{if(!ok)throw Error(code);};
const sha=b=>createHash('sha256').update(b).digest('hex');
const lit=s=>"'"+String(s).replaceAll("'","''")+"'";
const uuid=s=>{ensure(/^[a-f0-9-]{36}$/.test(s),'INVALID_UUID');return lit(s)+'::uuid';};
const all=v=>Array.isArray(v)?v.flatMap(all):v&&typeof v==='object'?[v,...Object.values(v).filter(x=>x&&typeof x==='object').flatMap(all)]:[];
const cli=a=>JSON.parse(execFileSync(process.execPath,[resolve('node_modules/supabase/dist/supabase.js'),...a],{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:65000,maxBuffer:16*1024*1024}));
function query(sql,key,{readOnly=true}={}){
 mkdirSync('.database-test/phase6-stage-b',{recursive:true});
 const file='.database-test/phase6-stage-b/operator-'+process.pid+'.sql';writeFileSync(file,sql);
 const result=cli(['db','query','--remote='+m.project.ref,'--file',file,...(readOnly?['--read-only']:['--yes']),'--output-format','json']);
 if(!key)return {committed:true};
 const value=all(result).find(x=>Object.hasOwn(x,key))?.[key];ensure(value!==undefined,'MISSING_QUERY_RESULT');return typeof value==='string'?JSON.parse(value):value;
}
function validate(){
 ensure(args['approve-remote']===plan.fingerprint&&fingerprint(m)===plan.fingerprint,'APPROVAL_FINGERPRINT_MISMATCH');
 ensure(readFileSync('supabase/.temp/project-ref','utf8').trim()===m.project.ref,'PROJECT_LINK_MISMATCH');
 ensure(Date.now()<=Date.parse(m.initial_execution_expires_at),'INITIAL_APPROVAL_WINDOW_EXPIRED');
 ensure(sha(readFileSync('supabase/migrations/20261202000100_smart_automation.sql'))===m.migration_sha256,'MIGRATION_CHANGED');
 for(const a of m.execution_artifacts.sources)ensure(sha(readFileSync(a.file))===a.sha256,'APPROVED_SOURCE_CHANGED');
 for(const a of m.execution_artifacts.guarded_sql)ensure(sha(readFileSync(directory+'/'+a.file))===a.sha256,'APPROVED_SQL_CHANGED');
}
const guard=`perform private.require_automation_operator();
 if private.today()<>date ${lit(m.business_date)} or clock_timestamp()>timestamptz ${lit(m.initial_execution_expires_at)} then raise exception 'DATE_WINDOW_CHANGED';end if;
 if exists(select 1 from public.automation_settings where enabled) or (select count(*) from cron.job)<>2 or (select count(*) from cron.job where not active and username='postgres' and database='postgres')<>2 then raise exception 'CRON_SAFETY_CHANGED';end if;
 if (select count(*) from supabase_migrations.schema_migrations)<>16 then raise exception 'SCHEMA_HISTORY_CHANGED';end if;`;
function snapshot(){
 const fixed=m.new_manual_invoices.map(i=>uuid(i.id)).join(','),complaints=m.complaints.filter(c=>c.id).map(c=>uuid(c.id)).join(',');
 return query(`select jsonb_build_object(
 'checked_at',now(),'settings',(select jsonb_agg(to_jsonb(s) order by job_name) from public.automation_settings s),
 'cron',(select jsonb_agg(to_jsonb(j) order by jobid) from cron.job j),
 'cron_runs',(select count(*) from cron.job_run_details),
 'history',(select jsonb_agg(version order by version) from supabase_migrations.schema_migrations),
 'counts',jsonb_build_object(${['invoices','recurring_invoices','complaints','complaint_suggestions','complaint_analyses','complaint_histories','complaint_notes','complaint_attachments','media_uploads','notifications','automation_runs','activity_logs','transactions','payment_attempts','boost_campaigns'].map(t=>lit(t)+', (select count(*) from public.'+t+')').join(',')},'storage_objects',(select count(*) from storage.objects)),
 'preserved',jsonb_build_object(${['transactions','payment_attempts','boost_campaigns','properties','rooms','rental_agreements','profiles','user_roles'].map(t=>lit(t)+",(select md5(coalesce(string_agg(to_jsonb(x)::text,'' order by to_jsonb(x)::text),'')) from public."+t+' x)').join(',')},
 'old_invoices',(select md5(coalesce(string_agg(to_jsonb(i)::text,'' order by i.id),'')) from public.invoices i where id not in (${fixed}) and not(agreement_id=${uuid(m.recurring.agreement_id)} and period_start=date ${lit(m.recurring.period_start)})),
 'old_notifications',(select md5(coalesce(string_agg(to_jsonb(n)::text,'' order by n.id),'')) from public.notifications n ${existsSync(live+'/baseline.json')?`where id=any(array(select (v->>'id')::uuid from jsonb_array_elements(${lit(JSON.stringify(JSON.parse(readFileSync(live+'/baseline.json','utf8')).notification_ids))}::jsonb) v))`:''}),
 'auth_identity',(select md5(string_agg(id::text||coalesce(email,'')||raw_app_meta_data::text,'' order by id)) from auth.users)),
 'notification_ids',(select coalesce(jsonb_agg(jsonb_build_object('id',id) order by id),'[]') from public.notifications),
 'invoices',(select coalesce(jsonb_agg(to_jsonb(i) order by i.id),'[]') from public.invoices i where id in (${fixed}) or (agreement_id=${uuid(m.recurring.agreement_id)} and period_start=date ${lit(m.recurring.period_start)})),
 'schedules',(select coalesce(jsonb_agg(to_jsonb(s)),'[]') from public.recurring_invoices s where id=${uuid(m.recurring.schedule_id)}),
 'complaints',(select coalesce(jsonb_agg(to_jsonb(c) order by c.id),'[]') from public.complaints c where id in (${complaints}) or title=${lit(m.complaints[2].title)}),
 'suggestions',(select coalesce(jsonb_agg(to_jsonb(s) order by complaint_id),'[]') from public.complaint_suggestions s where complaint_id in (select id from public.complaints where title like ${lit(m.marker+'%')})),
 'analyses',(select coalesce(jsonb_agg(to_jsonb(a) order by id),'[]') from public.complaint_analyses a where complaint_id in (select id from public.complaints where title like ${lit(m.marker+'%')})),
 'notifications',(select coalesce(jsonb_agg(to_jsonb(n) order by created_at,id),'[]') from public.notifications n where created_at>=(select coalesce(min(created_at),now()) from public.invoices where id in (${fixed})) or invoice_id=${uuid(m.existing_overdue.id)} and dedupe_key like 'reminder:%'),
 'runs',(select coalesce(jsonb_agg(to_jsonb(r) order by started_at),'[]') from public.automation_runs r where request_key=any(array[${Object.values(m.controlled_execution.request_keys).map(uuid).join(',')}])),
 'attachment_count',(select count(*) from public.complaint_attachments where complaint_id in(select id from public.complaints where title=${lit(m.complaints[2].title)}))
 ) stage_b_snapshot;`,'stage_b_snapshot');
}
try{
 validate();mkdirSync(live,{recursive:true});let result;
 if(args.action==='final-review'){
  const receipt=JSON.parse(readFileSync(live+'/callback-fixed-results.json','utf8'));
  ensure(receipt.approval_fingerprint===plan.fingerprint&&receipt.status==='immediate-stage-b2-passed-deferred-and-scope-gaps-pending'&&!receipt.failed.length,'COMPLETED_IMMEDIATE_RECEIPT_REQUIRED');
  const baseline=JSON.parse(readFileSync(live+'/baseline.json','utf8')),actual=snapshot();
  const post=query(readFileSync('supabase/review/phase6-postflight.sql','utf8').replace(/^begin read only;\s*$/gim,'').replace(/^commit;\s*$/gim,''),'phase6_postflight');
  const schema=query(readFileSync('supabase/review/phase6-preservation-inventory.sql','utf8').replace(/^begin read only;\s*$/gim,'').replace(/^commit;\s*$/gim,''),'phase6_preservation_inventory');
  const stageA=JSON.parse(readFileSync('docs/automation/cloud-stage-a-results.json','utf8'));
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),delta=Object.fromEntries(Object.keys(baseline.counts).map(k=>[k,actual.counts[k]-baseline.counts[k]]));
  const reminders=id=>actual.notifications.filter(n=>n.dedupe_key.startsWith('reminder:'+id+':')).length;
  const checks={
   eighteen_actual_cloud_groups:receipt.passed.length===18,
   schema_history_rls:post.history.length===16&&post.public_tables===38&&post.foreign_keys===64&&post.policies===52&&post.rls_disabled===0&&post.invalid_constraints===0&&post.invalid_indexes===0,
   function_acl_paths:post.unsafe_definer_paths===0&&post.public_execute_grants===0&&post.server_writer_anon===false&&post.server_writer_authenticated===false,
   functions_unchanged:stageA.after_inventory.functions.length===schema.functions.length&&stageA.after_inventory.functions.every(f=>schema.functions.some(g=>same(f,g))),
   preserved_rows_and_financial_history:same(actual.preserved,baseline.preserved),
   permanent_cron_unchanged:same(actual.cron,baseline.cron)&&actual.cron.every(j=>!j.active)&&actual.cron_runs===baseline.cron_runs&&actual.cron_runs===0,
   settings_disabled:actual.settings.length===2&&actual.settings.every(s=>!s.enabled),
   effective_cron_browser_denial:post.cron_anon_schema_usage===false&&post.cron_browser_schema_usage===false&&post.cron_effective_browser_function_access===0,
   fixture_invoices_cancelled:actual.invoices.length===4&&actual.invoices.every(i=>i.status==='cancelled'),
   fixture_schedule_disabled:actual.schedules.length===1&&!actual.schedules[0].active&&actual.schedules[0].last_generated_month===m.recurring.period_start,
   reminder_recipients_dedupe:m.new_manual_invoices.slice(0,2).concat(m.existing_overdue).every(i=>reminders(i.id)===1&&actual.notifications.filter(n=>n.dedupe_key.startsWith('reminder:'+i.id+':')).every(n=>n.user_id===m.accounts.find(a=>a.key==='tenant-a').id)),
   paid_cancelled_no_new_reminders:[m.new_manual_invoices[2],...m.paid_negative_read_only].every(i=>reminders(i.id)===0),
   two_followups_once:m.complaints.slice(0,2).every(c=>actual.notifications.filter(n=>n.dedupe_key.startsWith('workflow:'+c.id+':')).length===1),
   genuine_confirmation_wait:actual.complaints.filter(c=>c.status==='awaiting_confirmation').length===1&&actual.complaints.find(c=>c.id===receipt.fixture_ids.confirmation_complaint)?.updated_at===receipt.deferred_confirmation.transition_updated_at&&!actual.notifications.some(n=>n.dedupe_key.startsWith('workflow:'+receipt.fixture_ids.confirmation_complaint)),
   two_tenant_confirmed_resolutions:actual.complaints.filter(c=>c.status==='resolved'&&c.confirmed_at).length===2,
   suggestions_not_auto_applied:actual.suggestions.length===3&&actual.complaints.every(c=>c.priority==='low')&&actual.suggestions.every(s=>s.rule_version==='indonesian-rules-v3'),
   one_explicit_owner_analysis:actual.analyses.length===1&&actual.analyses[0].accepted_by===m.accounts.find(a=>a.key==='owner-a').id&&actual.analyses[0].rule_version==='indonesian-rules-v3',
   row_budget:delta.invoices===4&&delta.recurring_invoices===1&&delta.complaints===3&&delta.complaint_suggestions===3&&delta.complaint_analyses===1&&delta.complaint_attachments===1&&delta.media_uploads===1&&delta.storage_objects===1&&delta.complaint_histories<=m.expected_rows.complaint_histories&&delta.complaint_notes<=m.expected_rows.complaint_notes&&delta.notifications<=m.expected_rows.notifications_expected_full_flow&&delta.activity_logs<=m.expected_rows.activity_logs_upper_bound&&delta.automation_runs<=m.expected_rows.automation_runs_max,
   no_new_financial_settlement:delta.transactions===0&&delta.payment_attempts===0&&delta.boost_campaigns===0,
   eight_manual_successful_runs:actual.runs.length===8&&actual.runs.every(r=>r.source==='manual'&&r.status==='succeeded'&&r.errors===0)&&new Set(actual.runs.map(r=>r.request_key)).size===8,
   snapshot_matches_private_postflight:same(actual.counts,JSON.parse(readFileSync(live+'/postflight.json','utf8')).counts)
  };
  result={checked_at:new Date().toISOString(),scope:'independent-actual-cloud-read-only-postflight-after-completed-private-runner',fingerprint:plan.fingerprint,success:Object.values(checks).every(Boolean),checks,row_deltas:delta,receipt_groups_passed:receipt.passed.length,receipt_groups_failed:receipt.failed.length,postflight:post,function_fingerprints:schema.functions,snapshot:actual,deferred_confirmation:receipt.deferred_confirmation,not_run:receipt.not_run,additional_scope_gap:'Prospect/Admin BOOST Edge denial not exercised here: approved negatives used paid rent invoice only; do not generalize rent denial to boost.',remote_mutations:false,login_attempts:0,emails_requested:0};
  writeFileSync(live+'/final-review.json',JSON.stringify(result,null,2)+'\n');ensure(result.success,'INDEPENDENT_FINAL_REVIEW_FAILED');
 }else if(args.action==='auth-inventory'){
  result=query(`select jsonb_agg(jsonb_build_object('key',replace(split_part(email,'@',1),'dev-',''),'last_sign_in_at',last_sign_in_at) order by email) stage_b_auth_inventory from auth.users where id in (${m.accounts.map(x=>uuid(x.id)).join(',')});`,'stage_b_auth_inventory');
  writeFileSync(live+'/auth-signin-inventory.json',JSON.stringify({checked_at:new Date().toISOString(),scope:'read-only-existing-development-last-successful-login-not-password-proof',accounts:result},null,2)+'\n');
 }else if(args.action==='preflight'){
  ensure(!existsSync(live+'/setup.json'),'PRIOR_SETUP_REQUIRES_REVIEW');
  const p=all(cli(['projects','list','--output-format','json']));ensure(p.some(x=>(x.id===m.project.ref||x.ref===m.project.ref)&&x.name===m.project.name&&x.status==='ACTIVE_HEALTHY'),'PROJECT_HEALTH_MISMATCH');
  const inventory=query(readFileSync('supabase/review/phase6-stage-b-inventory.sql','utf8'),'phase6_stage_b_inventory');
  const previous=JSON.parse(readFileSync(directory+'/preflight.json','utf8')).inventory;
  ensure(JSON.stringify(inventory)===JSON.stringify(previous),'B1_INVENTORY_DRIFT_REVIEW_REQUIRED');
  const post=query(readFileSync('supabase/review/phase6-postflight.sql','utf8').replace(/^begin read only;\s*$/gim,'').replace(/^commit;\s*$/gim,''),'phase6_postflight');
  ensure(post.history.length===16&&post.rls_disabled===0&&post.invalid_constraints===0&&post.invalid_indexes===0&&post.settings.every(s=>!s.enabled),'POSTFLIGHT_MISMATCH');
  result={success:true,checked_at:new Date().toISOString(),fingerprint:plan.fingerprint,remote_mutations:false,inventory,postflight:post};writeFileSync(live+'/preflight.json',JSON.stringify(result,null,2)+'\n');
 }else if(args.action==='snapshot'){
  ensure(/^[a-z0-9-]+$/.test(args.label||''),'SNAPSHOT_LABEL_REQUIRED');result=snapshot();
  if(args.label==='baseline'){ensure(!existsSync(live+'/baseline.json'),'BASELINE_ALREADY_EXISTS');}
  writeFileSync(live+'/'+args.label+'.json',JSON.stringify(result,null,2)+'\n');
 }else if(args.action==='setup'){
  ensure(existsSync(live+'/baseline.json')&&!existsSync(live+'/setup.json'),'BASELINE_REQUIRED_OR_PRIOR_SETUP');
  const baseline=JSON.parse(readFileSync(live+'/baseline.json','utf8'));ensure(baseline.invoices.length===0&&baseline.complaints.length===0&&baseline.schedules.length===0,'EXISTING_FIXTURES_STOP');
  const a=m.existing_resources.find(x=>x.owner_key==='owner-a');
  const sql=`begin isolation level repeatable read;set local lock_timeout='5s';set local statement_timeout='30s';
  do $$begin ${guard}
  if (select count(*) from auth.users where id in (${m.accounts.map(x=>uuid(x.id)).join(',')}) and raw_app_meta_data->>'development_fixture'='ngekosaja-development-auth-v1')<>6 then raise exception 'FIXTURE_IDENTITIES_CHANGED';end if;
  if exists(select 1 from public.invoices where id in (${m.new_manual_invoices.map(x=>uuid(x.id)).join(',')}) or (agreement_id=${uuid(a.id)} and period_start in (${m.new_manual_invoices.map(x=>'date '+lit(x.period_start)).join(',')})) or (agreement_id=${uuid(m.recurring.agreement_id)} and period_start=date ${lit(m.recurring.period_start)})) then raise exception 'INVOICE_PERIOD_ALREADY_OCCUPIED';end if;
  if exists(select 1 from public.recurring_invoices) or exists(select 1 from public.complaints where title like ${lit(m.marker+'%')}) then raise exception 'PRIOR_OR_OUTSIDE_FIXTURE_STOP';end if;
  end $$;
  select 1 from public.rental_agreements where id in (${m.existing_resources.map(x=>uuid(x.id)).join(',')}) for share;
  ${m.new_manual_invoices.map(i=>`insert into public.invoices(id,agreement_id,period_start,due_date,amount,notes,tenant_name_snapshot,property_name_snapshot,room_number_snapshot)
  select ${uuid(i.id)},a.id,date ${lit(i.period_start)},date ${lit(i.due_date)},${i.amount},${lit(i.notes)},t.display_name,p.name,r.number from public.rental_agreements a join public.rooms r on r.id=a.room_id join public.properties p on p.id=r.property_id join public.profiles t on t.id=a.tenant_id where a.id=${uuid(i.agreement_id)} and a.status='active';`).join('\n')}
  insert into public.recurring_invoices(id,agreement_id,amount,payment_day,start_month) values(${uuid(m.recurring.schedule_id)},${uuid(m.recurring.agreement_id)},${m.recurring.amount},28,date ${lit(m.recurring.start_month)});
  ${m.complaints.filter(c=>c.id).map((c,i)=>`insert into public.complaints(id,agreement_id,title,description,category,urgency,priority,estimated_completion,created_at,updated_at) values(${uuid(c.id)},${uuid(c.agreement_id)},${lit(c.title)},${lit(c.description)},${lit(i===0?'AC':'Air')},'low','low',${c.estimated_completion?'date '+lit(c.estimated_completion):'null'},now()-interval '72 hours',now()-interval '72 hours');`).join('\n')}
  commit;`;
  result=query(sql,null,{readOnly:false});writeFileSync(live+'/setup.json',JSON.stringify({...result,fingerprint:plan.fingerprint,committed_at:new Date().toISOString(),emails_requested:0},null,2)+'\n');
 }else if(args.action==='run'){
  ensure(existsSync(live+'/setup.json'),'SETUP_RECEIPT_REQUIRED');ensure(/^[rm][1-4]$/.test(args.key||''),'IMMEDIATE_KEY_REQUIRED');
  const sql=controlledSql(m,args.key.startsWith('r')?'recurring':'reminders',args.key);
  result=query(sql,'phase6_stage_b_result',{readOnly:false});
  writeFileSync(live+'/run-'+args.key+'-'+Date.now()+'.json',JSON.stringify({key:args.key,checked_at:new Date().toISOString(),result},null,2)+'\n');
 }else throw Error('UNKNOWN_OPERATOR_ACTION');
 console.log(JSON.stringify({success:true,action:args.action,...(args.action==='run'?{result}:{}),remote_mutations:['setup','run'].includes(args.action)}));
}catch(e){
 // Inspect only fixed, non-secret failure markers; never print raw CLI stderr/headers.
 const detail=String(e.stderr||'')+String(e.stdout||'');
 const code=/CONTROLLED_JOB_BUSY/.test(detail)?'CONTROLLED_JOB_BUSY':/could not serialize access|40001/.test(detail)?'SERIALIZATION_RETRY_REJECTED':/^[A-Z0-9_]+$/.test(e.message)?e.message:'OPERATOR_ACTION_FAILED';
 console.log(JSON.stringify({success:false,action:args.action,code}));process.exitCode=1;
}
