import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
export async function runCronContracts(db,report){
 const value=async(q,args=[])=>Object.values((await db.query(q,args)).rows[0]||{})[0];
 const script=f=>db.query(readFileSync('supabase/automation/'+f,'utf8'));
 const test=async(name,fn)=>{await fn();report.passed.push('Cron SQL adapter: '+name);console.log('PASS Cron SQL adapter:',name);};
 const fail=async file=>{await assert.rejects(async()=>{try{await script(file);}catch(e){await db.query('rollback');throw e;}});};
 await db.query(readFileSync('supabase/tests/bootstrap_cron_native.sql','utf8'));await db.query("set cron.timezone='GMT';update public.automation_settings set enabled=false;insert into cron.job(jobname,schedule,command) values('unrelated-maintenance','0 0 * * *','select 1')");
 await test('registration creates two inactive jobs with effective GMT conversion; duplicate registration unchanged',async()=>{
  await script('register-cron.sql');await script('register-cron.sql');assert.equal(Number(await value("select count(*) from cron.job where jobname like 'ngekosaja-%'")),2);assert.equal(Number(await value("select count(*) from cron.job where jobname like 'ngekosaja-%' and active")),0);assert.equal(await value("select schedule from cron.job where jobname='ngekosaja-generate-recurring-invoices'"),'0 1 1 * *');assert.equal(await value("select schedule from cron.job where jobname='ngekosaja-generate-payment-reminders'"),'15 1 * * *');
 });
 await test('conflicting command and unknown timezone rejected without touching unrelated jobs',async()=>{
  const command=await value("select command from cron.job where jobname='ngekosaja-generate-recurring-invoices'");await db.query("update cron.job set command='select 0' where jobname='ngekosaja-generate-recurring-invoices'");await fail('register-cron.sql');await fail('activate-cron.sql');await db.query("update cron.job set command=$1 where jobname='ngekosaja-generate-recurring-invoices'",[command]);await db.query("set cron.timezone='Pacific/Auckland'");await fail('register-cron.sql');await db.query("set cron.timezone='GMT'");assert.equal(await value("select active from cron.job where jobname='unrelated-maintenance'"),true);
 });
 await test('activation and kill switch change only two owned jobs and settings, preserve history',async()=>{
  await script('activate-cron.sql');assert.equal(Number(await value("select count(*) from cron.job where jobname like 'ngekosaja-%' and active")),2);assert.equal(Number(await value('select count(*) from public.automation_settings where enabled')),2);
  await script('disable-cron.sql');assert.equal(Number(await value("select count(*) from cron.job where jobname like 'ngekosaja-%' and active")),0);assert.equal(await value("select active from cron.job where jobname='unrelated-maintenance'"),true);
 });
 await test('retention deletes only old owned cron logs and never settles payments',async()=>{
  await db.query("insert into cron.job(jobname,schedule,command,username) values('ngekosaja-generate-recurring-invoices','0 0 * * *','select 1','unrelated-operator')");
  await db.query("insert into cron.job_run_details(jobid,status,start_time,end_time,return_message) select jobid,'failed',now()-interval '32 days',now()-interval '31 days','SENSITIVE_MESSAGE_MUST_NOT_EXPOSE' from cron.job");await db.query("update public.automation_settings set enabled=true where job_name='reminders'");const count=await value('select count(*) from public.transactions');await db.query("select private.run_automation('reminders',false)");assert.equal(Number(await value('select count(*) from cron.job_run_details')),2);assert.equal(await value('select count(*) from public.transactions'),count);assert.equal(Number(await value("select count(*) from cron.job join cron.job_run_details using(jobid) where jobname='unrelated-maintenance' or username='unrelated-operator'")),2);
 });
 report.limitations??=[];report.limitations.push('Cron registration/activation/retention use a labelled native SQL adapter; no actual pg_cron worker execution.');
}
