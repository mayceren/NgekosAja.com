// Disposable loopback PostgreSQL only. Tests the proposed B2 guards; never reads Cloud keys.
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {connect,localConfiguration,safeError} from './local-database.mjs';
import {seedAutomationFixtures} from '../supabase/tests/automation-contracts.mjs';
import {controlledSql} from './lib/automation-controlled-sql.mjs';
const report={scope:'local-postgresql-auth-cron-adapters-stage-b-guard',cloud_mutations:false,real_cron_worker:false,passed:[],failed:[]};let root,db,scratch,cfg;
try{
 const base=localConfiguration({native:true}).db;root=await connect(base);scratch='ngekosaja_test_'+randomUUID().replaceAll('-','');await root.query(`create database "${scratch}"`);cfg={...base,database:scratch};db=await connect(cfg);await db.query(readFileSync('supabase/tests/bootstrap_native.sql','utf8'));
 for(const f of readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql')).sort()){if(f.startsWith('20261119000300'))await db.query(readFileSync('supabase/tests/bootstrap_storage_native.sql','utf8'));await db.query(readFileSync('supabase/migrations/'+f,'utf8'));}
 const a=await seedAutomationFixtures(db),b=await seedAutomationFixtures(db),outsider=await seedAutomationFixtures(db);
 await db.query('update public.recurring_invoices set active=false where id=any($1)',[[a.sid,outsider.sid]]);await db.query('update public.recurring_invoices set amount=1700000 where id=$1',[b.sid]);
 let m=JSON.parse(readFileSync('docs/automation/stage-b/plan.json','utf8')).manifest;
 const idMap=new Map(m.accounts.map(x=>[x.id,{'owner-a':a.ids.owner,'tenant-a':a.ids.tenant,'owner-b':b.ids.owner,'tenant-b':b.ids.tenant,admin:a.ids.admin,prospect:a.ids.prospect}[x.key]]));
 for(const old of m.existing_resources){const f=old.owner_key==='owner-a'?a:b;idMap.set(old.id,f.aid);idMap.set(old.property_id,f.pid);idMap.set(old.room_id,f.rid);}idMap.set(m.recurring.schedule_id,b.sid);
 let json=JSON.stringify(m);for(const [old,id]of idMap)json=json.replaceAll(old,id);m=JSON.parse(json);
 for(const account of m.accounts)await db.query("update auth.users set raw_app_meta_data=jsonb_build_object('development_fixture','ngekosaja-development-auth-v1') where id=$1",[account.id]);
 const insertInvoice=async(id,agreement,period,due,status='pending')=>{await db.query("insert into public.invoices(id,agreement_id,period_start,due_date,amount,notes,tenant_name_snapshot,property_name_snapshot,room_number_snapshot) values($1,$2,$3,$4,1500000,'QA local guard','QA tenant','QA property','QA-01')",[id,agreement,period,due]);if(status==='cancelled')await db.query("update public.invoices set status='cancelled' where id=$1",[id]);};
 await insertInvoice(m.existing_overdue.id,a.aid,'2027-10-01',m.existing_overdue.due_date);
 for(const i of m.new_manual_invoices)await insertInvoice(i.id,a.aid,i.period_start,i.due_date,i.status_before_worker);
 for(const c of m.complaints){const id=c.id||randomUUID();await db.query("insert into public.complaints(id,agreement_id,title,description,category,priority,urgency,estimated_completion,created_at,updated_at) values($1,$2,$3,$4,'Lainnya','low','low',$5,now()-($6||' hours')::interval,now()-($6||' hours')::interval)",[id,a.aid,c.title,c.description,c.estimated_completion,String(c.created_age_hours)]);if(c.kind==='confirmation')await db.query("update public.complaints set status='awaiting_confirmation' where id=$1",[id]);}
 await db.query(readFileSync('supabase/tests/bootstrap_cron_native.sql','utf8'));await db.query("set cron.timezone='GMT'");await db.query(readFileSync('supabase/automation/register-cron.sql','utf8'));
 const value=async(sql,args=[])=>Object.values((await db.query(sql,args)).rows[0]||{})[0],run=async(job,key)=>{const result=await db.query(controlledSql(m,job,key));return result.flatMap(r=>r.rows||[]).find(x=>x.phase6_stage_b_result)?.phase6_stage_b_result;};
 const check=(ok,message)=>{if(!ok)throw Error(message);};
 check((await run('recurring','r1')).created===1,'recurring fixture was not generated');check((await run('recurring','r1')).created===1,'same-key response did not reuse original result');check((await run('recurring','r2')).created===0,'new-key retry duplicated invoice');check(Number(await value('select count(*) from public.invoices where agreement_id=$1',[b.aid]))===1,'duplicate invoice');report.passed.push('Guarded recurring commits one invoice; same/new key retries preserve unique period.');
 check((await run('reminders','m1')).created===5,'reminder/follow-up fixture count differs');check((await run('reminders','m2')).created===0,'duplicate reminder/follow-up');check(Number(await value('select count(*) from public.automation_settings where enabled'))===0,'kill switch was not restored');check(Number(await value("select count(*) from cron.job where jobname like 'ngekosaja-%' and active"))===0,'permanent job activated');report.passed.push('Three payment reminders plus waiting/ETA follow-ups; retry zero, settings restored, jobs inactive.');
 const c=await connect(cfg);try{
  const sql=controlledSql(m,'reminders','m3'),cut=sql.indexOf('update public.automation_settings set enabled=true');await c.query(sql.slice(0,cut));
  const foreign=randomUUID();await insertInvoice(foreign,outsider.aid,'2027-09-01',m.business_date);
  await c.query(sql.slice(cut));check(Number(await value("select count(*) from public.notifications where invoice_id=$1 and dedupe_key like 'reminder:%'",[foreign]))===0,'snapshot leaked new outside invoice');
 }finally{await c.query('rollback');await c.end();}
 report.passed.push('Outside invoice committed after eligibility guard remains invisible to worker in REPEATABLE READ.');
 const notices=await value('select count(*) from public.notifications');let rejected=false;try{await run('reminders','m4');}catch(e){await db.query('rollback');rejected=/UNAPPROVED_REMINDER_CANDIDATE/.test(e.message);}check(rejected,'visible outside candidate was not rejected');check(await value('select count(*) from public.notifications')===notices,'rejected run changed notifications');check(Number(await value('select count(*) from public.automation_settings where enabled'))===0,'rejected run altered kill switch');report.passed.push('Outside candidate visible before snapshot aborts before any notification/configuration change.');
 rejected=false;try{await db.query(controlledSql(m,'reminders','m5',{deferred:true}));}catch(e){await db.query('rollback');rejected=/APPROVED_DATE_WINDOW_EXPIRED|REAL_CONFIRMATION_AGE_REQUIRED/.test(e.message);}check(rejected,'fresh confirmation was accepted as aged');report.passed.push('Deferred confirmation cannot run before approved date/real age; no timestamp or trigger bypass.');
}catch(e){report.failed.push(safeError(e));process.exitCode=1;}
finally{if(db)await db.end();if(root&&scratch)await root.query(`drop database "${scratch}" with (force)`);if(root)await root.end();report.executed_at=new Date().toISOString();writeFileSync('docs/automation/stage-b/local-sql-results.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({passed:report.passed.length,failed:report.failed,cloud_mutations:false}));}
