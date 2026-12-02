import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {connect} from '../../scripts/local-database.mjs';
export async function seedAutomationFixtures(db){
 const ids=Object.fromEntries(['owner','otherOwner','tenant','otherTenant','admin','prospect'].map(k=>[k,randomUUID()]));
 for(const [key,id]of Object.entries(ids))await db.query('insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)',[id,key+'-'+id+'@automation.test',JSON.stringify({display_name:'Automation '+key})]);
 for(const [key,role]of [['owner','owner'],['otherOwner','owner'],['admin','admin'],['tenant','tenant'],['otherTenant','tenant']])await db.query('insert into public.user_roles(user_id,role) values($1,$2)',[ids[key],role]);
 const d=(await db.query("select private.today()::text d,date_trunc('month',private.today())::date::text m,(private.today()+400)::text finish")).rows[0];
 const prop=await db.query("insert into public.properties(owner_id,name,location,address,description,base_rent,gender_policy,publication_status) values($1,'Automation fixture','Grogol','Alamat testing lokal','Database scratch khusus pengujian',1500000,'mixed','published') returning id",[ids.owner]);
 const pid=prop.rows[0].id,rid=(await db.query("insert into public.rooms(property_id,number,rent) values($1,'AUTO-01',1500000) returning id",[pid])).rows[0].id;
 await db.query('insert into public.tenants(id) values($1)',[ids.tenant]);
 const aid=(await db.query('insert into public.rental_agreements(tenant_id,room_id,start_date,end_date,rent,payment_day) values($1,$2,$3,$4,1500000,5) returning id',[ids.tenant,rid,d.m,d.finish])).rows[0].id;
 const sid=(await db.query('insert into public.recurring_invoices(agreement_id,amount,payment_day,start_month) values($1,1600000,28,$2) returning id',[aid,d.m])).rows[0].id;
 return {ids,pid,rid,aid,sid,d};
}
export async function runAutomationContracts(db,cfg,r,f){
 const {ids,aid,sid,d,pid}=f,val=async(sql,args=[])=>Object.values((await db.query(sql,args)).rows[0]||{})[0];
 const test=async(name,fn)=>{await fn();r.passed.push(name);console.log('PASS Automation:',name);};
 const as=async(key,sql,args=[],role='authenticated',client=db)=>{await client.query('begin');try{await client.query('set local role '+role);await client.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role',$2,true)",[ids[key]||'',role]);const rows=(await client.query(sql,args)).rows;await client.query('commit');return rows;}catch(e){await client.query('rollback');throw e;}};
 const run=(job='recurring',dry=false,key=randomUUID(),client=db,date=null)=>valWith(client,'select private.run_automation($1,$2,$3,1000,$4)',[job,dry,date,key]);
 const valWith=async(client,sql,args=[])=>Object.values((await client.query(sql,args)).rows[0]||{})[0];
 await test('migration defaults disabled and registers no Cron jobs',async()=>{assert.equal(Number(await val('select count(*) from public.automation_settings where enabled')),0);assert.equal(await val("select to_regclass('cron.job') is null"),true);assert.equal((await run()).status,'disabled');});
 await test('anon, users, frontend admin cannot execute private jobs or mutate settings',async()=>{
  for(const key of ['owner','tenant','admin','prospect']){await assert.rejects(()=>as(key,"select private.run_automation('recurring',false)"));await assert.rejects(()=>as(key,'update public.automation_settings set enabled=true'));}
  await assert.rejects(()=>as(null,"select private.run_automation('recurring',false)",[],'anon'));
  assert.equal((await as('owner','select * from public.automation_runs')).length,0);await assert.rejects(()=>as('owner','select public.automation_overview()'));
 });
 await test('dry-run has zero writes and previews configured amount/due period',async()=>{
  await assert.rejects(()=>val("select private.run_automation(null,true)"),/INVALID_AUTOMATION_ARGUMENT/);
  await assert.rejects(()=>val("select private.run_automation('recurring',true,null,1000,gen_random_uuid(),null)"),/INVALID_AUTOMATION_ARGUMENT/);
  const before=await val('select count(*) from public.notifications');const preview=await run('recurring',true);assert.equal(preview.created,1);assert.equal(Number(await val('select count(*) from public.invoices')),0);assert.equal(await val('select count(*) from public.notifications'),before);assert.equal(Number(await val('select count(*) from public.automation_runs')),0);
 });
 await db.query('update public.automation_settings set enabled=true');
 let invoice;
 await test('recurring creates calendar invoice, valid snapshots, fee, notification and watermark',async()=>{
  const result=await run();assert.equal(result.created,1);const i=(await db.query('select *,period_start::text as period_text,extract(day from due_date)::int as due_day from public.invoices where agreement_id=$1',[aid])).rows[0];invoice=i.id;assert.equal(i.amount,'1600000');assert.equal(i.admin_fee,'2000');assert.equal(i.period_text,d.m);assert.equal(i.due_day,28);assert.equal(i.property_name_snapshot,'Automation fixture');assert.equal(Number(await val('select count(*) from public.notifications where invoice_id=$1',[invoice])),1);
 });
 await test('same key retry, different-key retry and concurrent runs never duplicate',async()=>{
  const key=randomUUID();assert.equal((await run('recurring',false,key)).created,0);const a=await run('recurring',false,key);assert.equal(a.request_key,key);
  const cs=await Promise.all([connect(cfg),connect(cfg)]);try{await Promise.all(cs.map(c=>run('recurring',false,randomUUID(),c)));}finally{await Promise.all(cs.map(c=>c.end()));}assert.equal(Number(await val('select count(*) from public.invoices where agreement_id=$1',[aid])),1);
 });
 await test('future live date rejected; disabled schedule not invoiced and cancelled history preserved',async()=>{
  await assert.rejects(()=>run('recurring',false,randomUUID(),db,'2099-01-01'));await db.query('update public.recurring_invoices set active=false where id=$1',[sid]);assert.equal((await run()).created,0);await db.query("update public.invoices set status='cancelled' where id=$1",[invoice]);await db.query('update public.recurring_invoices set active=true where id=$1',[sid]);assert.equal((await run()).created,0);assert.equal(await val('select status from public.invoices where id=$1',[invoice]),'cancelled');
 });
 const newInvoice=async(days,monthOffset)=>val("insert into public.invoices(agreement_id,period_start,due_date,amount,notes,tenant_name_snapshot,property_name_snapshot,room_number_snapshot) values($1,(date_trunc('month',private.today())+($3||' months')::interval)::date,private.today()+$2::int,1500000,'scratch','Tenant fixture','Automation fixture','AUTO-01') returning id",[aid,days,String(monthOffset)]);
 let h3,today,late;
 await test('H-3, due day and overdue reminders go to correct tenant exactly once',async()=>{
  h3=await newInvoice(3,1);today=await newInvoice(0,2);late=await newInvoice(-1,3);assert.equal((await run('reminders')).created,3);assert.equal((await run('reminders')).created,0);
  for(const [id,kind]of [[h3,'h3'],[today,'due_today'],[late,'overdue']])assert.equal(Number(await val('select count(*) from public.notifications where user_id=$1 and dedupe_key=$2',[ids.tenant,'reminder:'+id+':'+kind])),1);
 });
 await test('manual owner reminders suppress equivalent automatic reminder and paid invoices skipped',async()=>{
  const i=await newInvoice(-2,4);await as('owner','select public.owner_send_reminder($1)',[i]);assert.equal((await run('reminders')).created,0);
  await as(null,"select public.server_record_rent_payment($1,$2,true,'SIMULASI',true,now())",[h3,'automation-test-'+randomUUID()],'service_role');assert.equal((await run('reminders')).created,0);assert.equal(await val('select status from public.invoices where id=$1',[h3]),'paid');
 });
 await test('payment/reminder row-lock race leaves no unread old reminders after settlement',async()=>{
  const i=await newInvoice(-3,5),cs=await Promise.all([connect(cfg),connect(cfg)]);try{
   await Promise.all([run('reminders',false,randomUUID(),cs[0]),as(null,"select public.server_record_rent_payment($1,$2,true,'SIMULASI',true,now())",[i,'race-'+randomUUID()],'service_role',cs[1])]);
  }finally{await Promise.all(cs.map(c=>c.end()));}
  assert.equal(await val('select status from public.invoices where id=$1',[i]),'paid');assert.equal(Number(await val("select count(*) from public.notifications where invoice_id=$1 and dedupe_key like 'reminder:%' and read_at is null",[i])),0);
 });
 await test('per-item database failure rolls back item, logs SQLSTATE only, next item succeeds on retry',async()=>{
  const i=await newInvoice(-1,6);await newInvoice(-1,7);await db.query("create function private.fail_auto_notice() returns trigger language plpgsql as $$begin if new.dedupe_key='reminder:"+i+":overdue' then raise exception 'SECRET_OR_PII_MUST_NOT_LOG';end if;return new;end$$;create trigger fail_auto_notice before insert on public.notifications for each row execute function private.fail_auto_notice()");
  const bad=await run('reminders');assert.equal(bad.status,'partial');assert.equal(bad.errors,1);assert.equal(bad.created,1);assert.ok(!JSON.stringify(bad).includes('SECRET_OR_PII'));await db.query('drop trigger fail_auto_notice on public.notifications;drop function private.fail_auto_notice()');assert.equal((await run('reminders')).created,1);
 });
 await test('failure after invoice insert rolls back row, notification and counters before retry',async()=>{
  const fresh=await seedAutomationFixtures(db);
  await db.query("create function private.fail_auto_watermark() returns trigger language plpgsql as $$begin if new.id='"+fresh.sid+"'::uuid then raise exception 'SCRATCH_WATERMARK_FAILURE';end if;return new;end$$;create trigger fail_auto_watermark before update on public.recurring_invoices for each row execute function private.fail_auto_watermark()");
  const bad=await run();assert.equal(bad.status,'partial');assert.equal(bad.errors,1);assert.equal(bad.created,0);assert.equal(bad.skipped,0);
  assert.equal(Number(await val('select count(*) from public.invoices where agreement_id=$1',[fresh.aid])),0);
  assert.equal(Number(await val("select count(*) from public.notifications where user_id=$1 and dedupe_key like 'invoice:%'",[fresh.ids.tenant])),0);
  await db.query('drop trigger fail_auto_watermark on public.recurring_invoices;drop function private.fail_auto_watermark()');assert.equal((await run()).created,1);
 });
 await test('connection loss rolls back uncommitted run and safe retry can proceed',async()=>{
  const c=await connect(cfg);c.on('error',()=>{});try{await c.query('begin');await c.query("select private.run_automation('reminders',false)");const id=(await c.query('select pg_backend_pid() id')).rows[0].id;await db.query('select pg_terminate_backend($1)',[id]);}finally{await c.end().catch(()=>{});}assert.equal((await run('reminders')).errors,0);
 });
 const ctx=vm.createContext({});for(const path of ['js/core/complaint-rules.js','js/core/complaint-engine.js'])vm.runInContext(readFileSync(path,'utf8'),ctx);
 await test('JS/SQL rules agree on categories, typo correction, emergencies, false positives and version',async()=>{
  for(const [title,description]of [['AC tidak dingin','AC mengeluarkan bunyi keras'],['kran bocorr','Keran air terus bocorr'],['Wiffi putus','Koneksi internet mati total'],['Kesetrum','Kabel terbakar dan percikan api'],['Bau gas','Tercium bau gas di dapur'],['Tidak ada kebakaran','Tidak ada kebakaran hanya noda kecil'],['Kursi rusak','Kursi sedikit gores'],['Chair error','Kendala belum jelas'],['Catatan','Ada kebakaran di dapur tetapi tidak ada kebakaran di kamar'],['Catatan','Tidak ada kebakaran di kamar tetapi ada kebakaran di dapur'],['Catatan','Tidak ada kebakaran dan bukan bau gas']]){
   const a=ctx.NKA_COMPLAINT_ENGINE.analyze(title,description),b=await val('select private.analyze_complaint_text($1,$2)',[title,description]);assert.equal(b.category,a.category,title);assert.equal(b.emergency,a.emergency,title);assert.equal(b.rule_version,a.rule_version);assert.equal(b.priority,{Rendah:'low',Sedang:'medium',Tinggi:'high',Mendesak:'urgent'}[a.priority],title);assert.deepEqual(b.reasons,JSON.parse(JSON.stringify(a.reasons)),description);assert.equal(b.action,a.action);assert.equal(b.summary,a.summary);assert.equal(b.suggested_hours,a.suggested_hours);
  }
 });
 let complaint;
 await test('backend suggestion created without auto-acceptance or status/priority override',async()=>{
  complaint=await val("insert into public.complaints(agreement_id,title,description,category,urgency,priority) values($1,'Kesetrum kabel','Ada kabel terbakar di kamar','Lainnya','low','low') returning id",[aid]);
  assert.equal(Number(await val('select count(*) from public.complaint_suggestions where complaint_id=$1',[complaint])),1);assert.equal(Number(await val('select count(*) from public.complaint_analyses where complaint_id=$1',[complaint])),0);assert.equal(await val('select priority from public.complaints where id=$1',[complaint]),'low');assert.equal((await as('otherOwner','select * from public.complaint_suggestions where complaint_id=$1',[complaint])).length,0);
 });
 await test('workflow waiting/ETA/confirmation notifications deduplicate and never resolve complaints',async()=>{
  await db.query('alter table public.complaints disable trigger touch_updated_at');await db.query("update public.complaints set updated_at=now()-interval '3 days' where id=$1",[complaint]);await db.query('alter table public.complaints enable trigger touch_updated_at');
  assert.equal((await run('reminders')).created,1);assert.equal((await run('reminders')).created,0);assert.equal(await val('select status from public.complaints where id=$1',[complaint]),'waiting');
  await as('owner',"select public.transition_complaint($1,'in_progress','Perlu tindak lanjut',null,null,private.today()-1)",[complaint]);
  assert.equal((await run('reminders')).created,1);assert.equal((await run('reminders')).created,0);
  assert.equal(Number(await val("select count(*) from public.notifications where user_id=$1 and dedupe_key like $2",[ids.owner,'workflow:'+complaint+':eta:%'])),1);
  assert.equal(await val('select status from public.complaints where id=$1',[complaint]),'in_progress');
  await as('owner',"select public.transition_complaint($1,'awaiting_confirmation','Selesai diperiksa')",[complaint]);await db.query('alter table public.complaints disable trigger touch_updated_at');await db.query("update public.complaints set updated_at=now()-interval '3 days' where id=$1",[complaint]);await db.query('alter table public.complaints enable trigger touch_updated_at');assert.equal((await run('reminders')).created,1);assert.equal(await val('select status from public.complaints where id=$1',[complaint]),'awaiting_confirmation');
 });
 await test('admin monitoring read-only, logs bounded, secret-free, non-admin isolation',async()=>{
  const overview=(await as('admin','select public.automation_overview()')).at(0).automation_overview;assert.equal(overview.jobs.length,2);assert.ok(overview.runs.length>0);assert.ok(overview.jobs[0].next_planned_at);assert.equal((await as('owner','select * from public.automation_settings')).length,0);assert.equal((await as('tenant','select * from public.automation_runs')).length,0);assert.ok(!JSON.stringify(overview).includes('SECRET_OR_PII'));
 });
 await test('batch limits progress beyond already-notified items; cancelled invoices never reminded',async()=>{
  const x=await newInvoice(-4,8),y=await newInvoice(-5,9),z=await newInvoice(-6,10);await db.query("update public.invoices set status='cancelled' where id=$1",[z]);
  const once=()=>val("select private.run_automation('reminders',false,null,1)");assert.equal((await once()).created,1);assert.equal((await once()).created,1);assert.equal((await once()).created,0);assert.equal(Number(await val("select count(*) from public.notifications where invoice_id=$1 and dedupe_key like 'reminder:%'",[z])),0);
 });
 await test('operator service_role works, run retention cleans old logs without financial deletion',async()=>{
  await db.query("insert into public.automation_runs(request_key,job_name,source,business_date,status,started_at) values($1,'reminders','manual',private.today(),'failed',now()-interval '31 days')",[randomUUID()]);
  const count=await val('select count(*) from public.transactions');await as(null,"select private.run_automation('reminders',false)",[],'service_role');assert.equal(Number(await val("select count(*) from public.automation_runs where started_at<now()-interval '30 days'")),0);assert.equal(await val('select count(*) from public.transactions'),count);
 });
 await test('similar complaint counts enforce target-property and caller RLS',async()=>{
  assert.equal((await as('owner',"select public.complaint_similar($1,'Listrik')",[complaint]))[0].complaint_similar,0);await assert.rejects(()=>as('otherOwner',"select public.complaint_similar($1,'Listrik')",[complaint]));
 });
 await test('manual owner generation racing automation leaves one invoice and monotonic cursor',async()=>{
  const fresh=await seedAutomationFixtures(db),cs=await Promise.all([connect(cfg),connect(cfg)]);try{
   await Promise.all([run('recurring',false,randomUUID(),cs[0]),(async()=>{await cs[1].query('begin');await cs[1].query('set local role authenticated');await cs[1].query("select set_config('request.jwt.claim.sub',$1,true)",[fresh.ids.owner]);try{await cs[1].query("select public.owner_generate_recurring(date_trunc('month',private.today())::date)");await cs[1].query('commit');}catch(e){await cs[1].query('rollback');if(e.code!=='23505')throw e;}})()]);
  }finally{await Promise.all(cs.map(c=>c.end()));}
  assert.equal(Number(await val('select count(*) from public.invoices where agreement_id=$1',[fresh.aid])),1);
 });
 await test('checkout before generation excludes schedule, history retained; leases ending inclusive today eligible',async()=>{
  const fresh=await seedAutomationFixtures(db);await db.query('update public.rental_agreements set end_date=private.today() where id=$1',[fresh.aid]);assert.equal((await run('recurring',true)).created,1);await db.query("update public.rental_agreements set status='checked_out',closed_on=private.today() where id=$1",[fresh.aid]);assert.equal((await run()).created,0);assert.ok(Number(await val('select count(*) from public.invoices where agreement_id=$1',[aid]))>0);
 });
 await test('calendar business dates cover leap February, month/year boundary and UTC midnight',async()=>{
  for(const [stamp,expected]of [['2024-02-29T18:00:00Z','2024-03-01'],['2026-12-31T18:00:00Z','2027-01-01'],['2026-11-30T16:59:00Z','2026-11-30']])assert.equal(await val("select ($1::timestamptz at time zone 'Asia/Jakarta')::date::text",[stamp]),expected);
  assert.equal(await val("select (date_trunc('month',date '2024-02-29')+interval '1 month')::date::text"),'2024-03-01');
 });
 r.catalogue=(await db.query("select count(*)::int tables,count(*) filter(where rowsecurity)::int rls from pg_tables where schemaname='public'")).rows[0];
}
