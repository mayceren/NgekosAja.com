// Explicitly approved Stage A only. No activation, live job, fixture, Auth or Edge mutation.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const dir='docs/automation',out=dir+'/cloud-stage-a-results.json',ref='wfmhsbdfdcugxblqsaob',name='ngekosaja-development';
const migration='20261202000100_smart_automation.sql',sha='c68514ee1dc4054d8d95c0fc67cde55916ed309f1831ec5a8f95d411a154ad2c';
const step=process.argv.find(x=>x.startsWith('--stage='))?.slice(8)||'prepare';
if(!['prepare','migration','postflight','install-cron','register-cron','verify'].includes(step))throw Error('UNKNOWN_STAGE');
if(['migration','install-cron','register-cron'].includes(step)&&!process.argv.includes('--apply-approved-stage-a'))throw Error('EXPLICIT_STAGE_A_FLAG_REQUIRED');
const hash=f=>createHash('sha256').update(readFileSync(f)).digest('hex');
const objects=v=>Array.isArray(v)?v.flatMap(objects):v&&typeof v==='object'?[v,...Object.values(v).filter(x=>x&&typeof x==='object').flatMap(objects)]:[];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const ensure=(ok,code)=>{if(!ok)throw Error(code);};
const r=existsSync(out)?JSON.parse(readFileSync(out,'utf8')):{started_at:new Date().toISOString(),project:{name,ref},approval:{user_message:'iya setuju',scope:'Phase 6 Stage A: migration 16, postflight, install pg_cron if absent, register two inactive jobs, read-only previews',migration_sha256:sha,activation:false,live_runs:false,fixtures:false},completed:[],events:[],checks:{}};
const save=()=>writeFileSync(out,JSON.stringify(r,null,2)+'\n');
const cli=args=>{
 try{return JSON.parse(execFileSync(process.execPath,[resolve('node_modules/supabase/dist/supabase.js'),...args],{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:55000,maxBuffer:16*1024*1024}));}
 catch(e){r.last_cli_error={stage:step,exit_code:e.status??null,code:e.code??null,raw_output_withheld:true};throw Error('CLI_REQUEST_FAILED');}
};
const query=(file,key,operatorReadOnly=false)=>{
 // CLI 3.2 --read-only rejects BEGIN even when it says READ ONLY; let CLI own that transaction.
 let queryFile=file;
 if(!operatorReadOnly){const sql=readFileSync(file,'utf8'),clean=sql.replace(/^begin read only;\s*$/gim,'').replace(/^commit;\s*$/gim,'');if(sql!==clean){mkdirSync('.database-test/phase6-stage-a',{recursive:true});queryFile='.database-test/phase6-stage-a/readonly-'+file.split('/').at(-1);writeFileSync(queryFile,clean);}}
 const value=cli(['db','query','--remote='+ref,...(operatorReadOnly?['--yes']:['--read-only']),'--file',queryFile,'--output-format','json']);
 const v=objects(value).find(x=>Object.hasOwn(x,key))?.[key];ensure(v!==undefined,'QUERY_RESULT_MISSING');return typeof v==='string'?JSON.parse(v):v;
};
const writeSQL=file=>cli(['db','query','--remote='+ref,'--file',file,'--yes','--output-format','json']);
const explainCronDenied=role=>{
 ensure(['anon','authenticated'].includes(role),'INVALID_PROBE_ROLE');
 const path='.database-test/phase6-stage-a/explain-cron-'+role+'.sql';
 // EXPLAIN without ANALYZE never executes the Cron function. No user session/JWT is forged.
 writeFileSync(path,"begin read only;\nset local role "+role+";\nexplain select cron.schedule('0 0 * * *','select 1');\nrollback;\n");
 try{execFileSync(process.execPath,[resolve('node_modules/supabase/dist/supabase.js'),'db','query','--remote='+ref,'--file',path,'--yes','--output-format','json'],{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:55000});}
 catch(e){const data=String(e.stdout||'');if(/permission denied for schema cron/i.test(data)&&/42501/.test(data))return {role,denied:true,sqlstate:'42501',mechanism:'schema USAGE denied',method:'EXPLAIN without ANALYZE inside READ ONLY transaction',function_executed:false};throw Error('CRON_DENIAL_PROBE_REVIEW_REQUIRED');}
 throw Error('CRON_DENIAL_NOT_CONFIRMED');
};
const fingerprintFile='.database-test/phase6-stage-a/fingerprints.sql';
const preflight=()=>query('supabase/review/phase6-preflight.sql','phase6_preflight');
const postflight=()=>query('supabase/review/phase6-postflight.sql','phase6_postflight');
const inventory=()=>query('supabase/review/phase6-preservation-inventory.sql','phase6_preservation_inventory');
const checkPost=p=>{
 ensure(p.history.length===16&&p.history.at(-1)===migration.slice(0,14),'MIGRATION_HISTORY_MISMATCH');
 ensure(p.public_tables===38&&p.policies===52&&p.foreign_keys===64&&p.rls_disabled===0&&p.invalid_indexes===0,'SCHEMA_POSTFLIGHT_MISMATCH');
 ensure(p.server_writer_count===1&&p.server_writer_anon===false&&p.server_writer_authenticated===false&&p.monitor_anon===false,'GRANT_POSTFLIGHT_MISMATCH');
 ensure(p.suggestion_trigger===1&&p.monitoring_publication===2,'TRIGGER_PUBLICATION_MISMATCH');
 ensure(p.settings.length===2&&p.settings.every(s=>s.enabled===false&&s.business_timezone==='Asia/Jakarta'),'SETTINGS_NOT_DISABLED');
};
try{
 ensure(readFileSync('supabase/.temp/project-ref','utf8').trim()===ref&&hash('supabase/migrations/'+migration)===sha,'TARGET_OR_APPROVED_FINGERPRINT_MISMATCH');
 ensure(objects(cli(['projects','list','--output-format','json'])).some(p=>(p.id===ref||p.ref===ref)&&p.name===name&&p.status==='ACTIVE_HEALTHY'),'TARGET_HEALTH_MISMATCH');
 if(step==='prepare'){
  ensure(!r.completed.length,'PREPARE_ALREADY_COMPLETED_DO_NOT_OVERWRITE');
  const approved=JSON.parse(readFileSync(dir+'/cloud-stage-a-approved-plan.json','utf8'));
  ensure(approved.local_migrations?.find(m=>m.file===migration)?.sha256===sha,'APPROVED_PLAN_MISMATCH');
  r.before=preflight();ensure(r.before.history.length===15&&!r.before.history.includes(migration.slice(0,14)),'UNEXPECTED_EXISTING_HISTORY');
  r.dry_run=cli(['db','push','--remote='+ref,'--dry-run','--skip-vault','--output-format','json']);
  ensure(same(r.dry_run.migrations,[migration])&&!(r.dry_run.seeds||[]).length&&!(r.dry_run.roles||[]).length,'UNEXPECTED_PENDING_CHANGES');
  r.before_inventory=inventory();ensure(r.before_inventory.tables.length===35,'UNEXPECTED_TABLE_INVENTORY');
  mkdirSync('.database-test/phase6-stage-a',{recursive:true});
  const parts=r.before_inventory.tables.map(t=>{ensure(/^[a-z_]+$/.test(t),'UNEXPECTED_TABLE_IDENTIFIER');return "'"+t+"',(select jsonb_build_object('count',count(*),'md5',md5(coalesce(string_agg(to_jsonb(t)::text,',' order by to_jsonb(t)::text),''))) from public.\""+t+'\" t)';});
  writeFileSync(fingerprintFile,'-- Read-only aggregate fingerprints; no row values returned.\nbegin read only;\nselect jsonb_build_object('+parts.join(',')+') phase6_data_fingerprints;\ncommit;\n');
  r.before_fingerprints=query(fingerprintFile,'phase6_data_fingerprints');
  r.sql_sha256=Object.fromEntries(['install-cron.sql','register-cron.sql','activate-cron.sql','disable-cron.sql'].map(f=>[f,hash('supabase/automation/'+f)]));
 }else{
  ensure(r.completed.includes('prepare'),'PREPARE_REQUIRED');ensure(!r.completed.includes(step),'STEP_ALREADY_COMPLETED_DO_NOT_REPEAT');
  if(step==='migration'){
   r.operator_context=query('supabase/review/phase6-operator-context.sql','phase6_operator_context',true);
   ensure(['none',''].includes(r.operator_context.role_setting)&&r.operator_context.auth_uid_is_null&&r.operator_context.trusted_session&&r.operator_context.operator_role&&r.operator_context.transaction_read_only==='on','OPERATOR_CONTEXT_REVIEW_REQUIRED');save();
   const before=preflight();ensure(same(before.history,r.before.history),'HISTORY_CHANGED_REVIEW_REQUIRED');
   const plan=cli(['db','push','--remote='+ref,'--dry-run','--skip-vault','--output-format','json']);ensure(same(plan.migrations,[migration])&&!(plan.seeds||[]).length&&!(plan.roles||[]).length,'PENDING_CHANGES_CHANGED');
   r.migration_result=cli(['db','push','--remote='+ref,'--skip-vault','--yes','--output-format','json']);
   // Persist confirmation before any postflight that could fail; never repeat apply blindly.
   r.migration_command_completed=true;r.events.push({step:'migration-command',at:new Date().toISOString()});save();
   r.after_migration=preflight();ensure(r.after_migration.history.length===16&&r.after_migration.history.at(-1)===migration.slice(0,14),'MIGRATION_NOT_CONFIRMED');
  }else if(step==='postflight'){
   ensure(r.migration_command_completed,'MIGRATION_REQUIRED');r.postflight=postflight();checkPost(r.postflight);
   r.after_inventory=inventory();r.after_fingerprints=query(fingerprintFile,'phase6_data_fingerprints');
   for(const key of ['functions','policies','constraints','indexes','triggers'])r.checks['existing_'+key+'_preserved']=r.before_inventory[key].every(x=>r.after_inventory[key].some(y=>same(x,y)));
   r.checks.existing_views_preserved=same(r.before_inventory.views,r.after_inventory.views);
   r.checks.existing_public_rows_preserved=same(r.before_fingerprints,r.after_fingerprints);
   r.checks.auth_user_count_preserved=r.before_inventory.auth_users===r.after_inventory.auth_users;
   r.checks.storage_object_count_preserved=r.before_inventory.storage_objects===r.after_inventory.storage_objects;
   ensure(Object.values(r.checks).every(x=>x===true),'PRESERVATION_REVIEW_REQUIRED');
  }else if(step==='install-cron'){
   ensure(r.completed.includes('postflight'),'POSTFLIGHT_REQUIRED');const p=postflight();checkPost(p);
   if(p.cron_installed)r.extension_action='already-installed-not-repeated';else{
    ensure(hash('supabase/automation/install-cron.sql')===r.sql_sha256['install-cron.sql'],'INSTALL_SCRIPT_CHANGED');writeSQL('supabase/automation/install-cron.sql');r.extension_action='installed';
   }
   r.after_extension=preflight();ensure(r.after_extension.cron_installed===true,'CRON_INSTALL_NOT_CONFIRMED');
  }else if(step==='register-cron'){
   ensure(r.completed.includes('install-cron'),'CRON_INSTALL_REVIEW_REQUIRED');checkPost(postflight());
   ensure(hash('supabase/automation/register-cron.sql')===r.sql_sha256['register-cron.sql'],'REGISTRATION_SCRIPT_CHANGED');
   r.before_cron=query('supabase/review/phase6-cron-inventory.sql','phase6_cron_inventory');
   ensure(r.before_cron.jobs.every(j=>j.active===false),'EXISTING_ACTIVE_JOB_REVIEW_REQUIRED');
   writeSQL('supabase/automation/register-cron.sql');r.after_cron=query('supabase/review/phase6-cron-inventory.sql','phase6_cron_inventory');
   ensure(r.after_cron.jobs.length===2&&r.after_cron.jobs.every(j=>j.active===false),'INACTIVE_REGISTRATION_NOT_CONFIRMED');
  }else if(step==='verify'){
   ensure(r.completed.includes('register-cron'),'REGISTRATION_REQUIRED');r.final_postflight=postflight();checkPost(r.final_postflight);
   ensure(r.final_postflight.invalid_constraints===0&&r.final_postflight.unsafe_definer_paths===0&&r.final_postflight.public_execute_grants===0&&r.final_postflight.browser_new_table_writes===false,'EXTENDED_SECURITY_POSTFLIGHT_MISMATCH');
   ensure(r.final_postflight.cron_anon_schema_usage===false&&r.final_postflight.cron_browser_schema_usage===false&&r.final_postflight.cron_effective_browser_function_access===0,'CRON_BROWSER_ACCESS_REVIEW_REQUIRED');
   r.cron_acl=query('supabase/review/phase6-cron-security.sql','phase6_cron_security');
   r.cron_acl_note={provider_owned_function_execute_acl_count:r.final_postflight.cron_browser_function_execute,owner:'supabase_admin',schema_usage_anon:false,schema_usage_authenticated:false,effective_browser_function_access:0,additional_remote_grant_changes:false};
   r.cron_denial_probes=['anon','authenticated'].map(explainCronDenied);
   ensure(r.final_postflight.automation_runs===0&&r.final_postflight.complaint_suggestions===0,'UNEXPECTED_AUTOMATION_DATA_REVIEW_REQUIRED');
   r.final_cron=query('supabase/review/phase6-cron-inventory.sql','phase6_cron_inventory');ensure(r.final_cron.jobs.length===2&&r.final_cron.jobs.every(j=>!j.active),'JOBS_NOT_INACTIVE');
   ensure(r.final_cron.other_job_count===r.before_cron.other_job_count&&r.final_cron.log_count===r.before_cron.log_count,'CRON_HISTORY_CHANGED_REVIEW_REQUIRED');
   const preview='.database-test/phase6-stage-a/preview.sql';
   // Explicit READ ONLY transaction as database operator: CLI --read-only uses a restricted role.
   writeFileSync(preview,"begin read only;\nselect jsonb_build_object('recurring',private.run_automation('recurring',true),'reminders',private.run_automation('reminders',true),'operator',current_user,'transaction_read_only',current_setting('transaction_read_only')) phase6_previews;\ncommit;\n");
   r.previews=query(preview,'phase6_previews',true);ensure(r.previews.transaction_read_only==='on'&&r.previews.recurring.dry_run&&r.previews.reminders.dry_run,'PREVIEW_NOT_READ_ONLY');
   r.final_preflight=preflight();r.final_fingerprints=query(fingerprintFile,'phase6_data_fingerprints');ensure(same(r.before_fingerprints,r.final_fingerprints),'FINAL_DATA_PRESERVATION_MISMATCH');
   r.pending=cli(['db','push','--remote='+ref,'--dry-run','--skip-vault','--output-format','json']);ensure(r.pending.upToDate&&!(r.pending.migrations||[]).length,'UNEXPECTED_PENDING_MIGRATIONS');
   r.final_checks={zero_business_row_changes:true,two_jobs_inactive:true,two_settings_disabled:true,preview_read_only:true,no_fixture_or_live_run:true,no_pending_migrations:true};
  }
 }
 r.completed.push(step);r.events.push({step,at:new Date().toISOString(),...(r.last_cli_error?{prior_cli_attempt_failed:true}: {})});r.status=step==='verify'?'stage-a-verified':'stage-a-in-progress';delete r.error;delete r.last_cli_error;
}catch(e){r.status='stage-a-stopped';r.error=/^[A-Z_]+$/.test(e.message)?e.message:'STAGE_A_REQUEST_FAILED';process.exitCode=1;}
r.updated_at=new Date().toISOString();save();console.log(JSON.stringify({step,status:r.status,error:r.error,completed:r.completed,report:out}));
