-- Phase 6: additive logic only. NO extension install, job registration or activation.
begin;
create table public.automation_settings (
 job_name text primary key check(job_name in ('recurring','reminders')),
 enabled boolean not null default false,
 schedule_utc text not null check((job_name='recurring' and schedule_utc='0 1 1 * *') or (job_name='reminders' and schedule_utc='15 1 * * *')),
 business_timezone text not null default 'Asia/Jakarta' check(business_timezone='Asia/Jakarta'),
 complaint_followups boolean not null default false,
 retention_days integer not null default 30 check(retention_days=30),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
select private.secure_table('public.automation_settings');
insert into public.automation_settings(job_name,schedule_utc,complaint_followups) values('recurring','0 1 1 * *',false),('reminders','15 1 * * *',true);
create policy automation_settings_admin on public.automation_settings for select to authenticated using(private.is_admin());
revoke insert,update,delete on public.automation_settings from service_role;
grant update(enabled,complaint_followups) on public.automation_settings to service_role;
create table public.automation_runs (
 id uuid primary key default gen_random_uuid(),request_key uuid not null unique,
 job_name text not null references public.automation_settings(job_name),
 source text not null check(source in ('scheduled','manual')),
 business_date date not null,
 status text not null check(status in ('running','succeeded','partial','failed','disabled','locked')),
 processed integer not null default 0 check(processed>=0),created integer not null default 0 check(created>=0),
 skipped integer not null default 0 check(skipped>=0),errors integer not null default 0 check(errors>=0),deferred integer not null default 0 check(deferred>=0),
 error_summary jsonb not null default '[]'::jsonb check(jsonb_typeof(error_summary)='array' and jsonb_array_length(error_summary)<=20),
 started_at timestamptz not null default clock_timestamp(),finished_at timestamptz,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
select private.secure_table('public.automation_runs');
create index automation_runs_job_started_idx on public.automation_runs(job_name,started_at desc);
create policy automation_runs_admin on public.automation_runs for select to authenticated using(private.is_admin());

create function private.require_automation_operator() returns void language plpgsql security invoker set search_path='' as $$
begin
 if current_setting('role',true)='service_role' and auth.role()='service_role' then return;end if;
 if coalesce(current_setting('role',true),'none') in ('none','') and auth.uid() is null
  and exists(select 1 from pg_catalog.pg_roles where rolname=session_user and (rolsuper or rolname in ('postgres','supabase_admin'))) then return;end if;
 raise insufficient_privilege using message='AUTOMATION_OPERATOR_REQUIRED';
end $$;
revoke all on function private.require_automation_operator() from public,anon,authenticated;
grant execute on function private.require_automation_operator() to service_role;

create function private.complaint_rule_catalog() returns jsonb language sql immutable set search_path='' as $$
 select $catalog${"version":"indonesian-rules-v3","corrections":{"wiffi":"wifi","wiifi":"wifi","kran":"keran","koslet":"korslet","konslet":"korslet","bocorr":"bocor","acnya":"ac","nggak":"tidak","gak":"tidak","ga":"tidak","gk":"tidak"},"categories":[{"name":"AC","pattern":"\\b(ac|air conditioner|pendingin|freon|kompresor)\\b","action":"Catat gejala AC dan jadwalkan pemeriksaan oleh pengelola atau teknisi."},{"name":"Listrik","pattern":"\\b(listrik|lampu|kabel|stopkontak|colokan|korslet|percikan|kesetrum|tersetrum)\\b","action":"Hindari menyentuh kabel atau perangkat bermasalah. Minta pemeriksaan teknisi."},{"name":"Air","pattern":"\\b(air|keran|pipa|bocor|saluran|wastafel|toilet|banjir)\\b","action":"Sampaikan lokasi gangguan kepada pengelola dan hindari lantai licin."},{"name":"Internet","pattern":"\\b(wifi|wi-fi|internet|jaringan|koneksi|router)\\b","action":"Catat waktu gangguan dan perangkat terdampak untuk pemeriksaan jaringan."},{"name":"Kebersihan","pattern":"\\b(sampah|kotor|bau|jamur|kecoa|tikus)\\b","action":"Hindari area terkontaminasi dan minta bantuan petugas kebersihan."},{"name":"Keamanan","pattern":"\\b(kunci|pintu|maling|pencurian|hilang|keamanan|ancaman|gas|kebakaran)\\b","action":"Pindah ke tempat aman dan hubungi pengelola atau petugas keamanan."},{"name":"Furnitur","pattern":"\\b(lemari|meja|kursi|kasur|ranjang|engsel)\\b","action":"Hindari memakai furnitur tidak stabil sampai diperiksa pengelola."}],"emergencies":[{"pattern":"kebakaran|api menyala|bau gas|gas bocor|asap tebal|ancaman kekerasan|ancaman pembunuhan|orang membawa senjata","category":"Keamanan"},{"pattern":"kesetrum|tersetrum|percikan api|kabel terbakar","category":"Listrik"}],"negation":"\\b(tidak|bukan|tanpa|tak|belum)( ada| terjadi| tercium| terlihat)?\\s*$","high":"banjir|tidak ada air|mati total|tidak bisa dikunci|seluruh kamar|seharian|semalaman","low":"\\b(sedikit|ringan|gores|noda)\\b","emergencyAction":"Segera menjauh dari sumber bahaya dan cari bantuan petugas keamanan, pengelola atau layanan darurat setempat. Aplikasi ini bukan saluran penanganan darurat.","fallbackAction":"Jelaskan lokasi, waktu kejadian dan gejala kepada pengelola untuk penilaian lebih lanjut."}$catalog$::jsonb
$$;
create function private.analyze_complaint_text(ticket_title text,ticket_description text) returns jsonb language plpgsql immutable set search_path='' as $$
declare rules jsonb:=private.complaint_rule_catalog();txt text:=lower(coalesce(ticket_title,'')||' '||coalesce(ticket_description,''));r jsonb;pair record;m record;cat text:='Lainnya';action text;best integer:=0;score integer;em boolean:=false;phrase text;priority text;why text;reasons jsonb;scan_from integer;hit integer;
begin
 for pair in select key,value from jsonb_each_text(rules->'corrections') loop
  txt:=regexp_replace(txt,'\m'||pair.key||'\M',pair.value,'g');
 end loop;
 txt:=btrim(regexp_replace(txt,'\s+',' ','g'));action:=rules->>'fallbackAction';
 for r in select value from jsonb_array_elements(rules->'categories') loop
  select count(*) into score from regexp_matches(txt,replace(r->>'pattern','\b','\y'),'g');
  if score>best then best:=score;cat:=r->>'name';action:=r->>'action';end if;
 end loop;
 for r in select value from jsonb_array_elements(rules->'emergencies') loop
  scan_from:=1;
  for m in select (regexp_matches(txt,'('||(r->>'pattern')||')','g')) parts loop
   hit:=scan_from+strpos(substr(txt,scan_from),m.parts[1])-1;
   if not (substr(txt,greatest(1,hit-50),least(50,hit-1)) ~ replace(rules->>'negation','\b','\y')) then em:=true;cat:=r->>'category';phrase:=m.parts[1];exit;end if;
   scan_from:=hit+length(m.parts[1]);
  end loop;
 end loop;
 priority:=case when em then 'urgent' when txt ~ replace(rules->>'high','\b','\y') then 'high' when txt ~ replace(rules->>'low','\b','\y') then 'low' else 'medium' end;
 why:=case when em then 'Indikasi bahaya: '||phrase when best>0 then 'Kata kunci terkait '||cat||' ditemukan.' else 'Belum ada kata kunci kategori yang cukup.' end;
 reasons:=jsonb_build_array(why,case priority when 'urgent' then 'Prioritas mendesak perlu penilaian dan bantuan segera.' when 'high' then 'Gangguan luas atau fungsi utama tidak tersedia.' when 'low' then 'Teks menyebut gangguan ringan.' else 'Prioritas sedang menunggu penilaian pengelola.' end);
 return jsonb_build_object('rule_version',rules->>'version','category',cat,'priority',priority,'summary',left(btrim(regexp_replace(coalesce(nullif(ticket_description,''),nullif(ticket_title,''),'Tuliskan detail kendala untuk memulai analisis.'),'\s+',' ','g')),180),'action',case when em then rules->>'emergencyAction' else action end,'emergency',em,'reasons',reasons,'suggested_hours',case priority when 'urgent' then 0 when 'high' then 24 when 'low' then 72 else 48 end);
end $$;

-- Pending machine suggestions are distinct from complaint_analyses.accepted_by.
-- Existing accepted analyses and human decisions are never rewritten.
create table public.complaint_suggestions (
 complaint_id uuid primary key references public.complaints(id) on delete restrict,
 rule_version text not null,result jsonb not null check(jsonb_typeof(result)='object'),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
select private.secure_table('public.complaint_suggestions');
create policy complaint_suggestions_read on public.complaint_suggestions for select to authenticated using(private.can_read_complaint(complaint_id));
create function private.suggest_new_complaint() returns trigger language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 result:=private.analyze_complaint_text(new.title,new.description);
 insert into public.complaint_suggestions(complaint_id,rule_version,result) values(new.id,result->>'rule_version',result);
 return new;
end $$;
create trigger suggest_new_complaint after insert on public.complaints for each row execute function private.suggest_new_complaint();
create function public.complaint_similar(target_complaint uuid,suggested_category text) returns integer language plpgsql stable security definer set search_path='' as $$
declare pid uuid;n integer;
begin
 if auth.uid() is null or not private.can_read_complaint(target_complaint) then raise insufficient_privilege;end if;
 select r.property_id into pid from public.complaints c join public.rental_agreements a on a.id=c.agreement_id join public.rooms r on r.id=a.room_id where c.id=target_complaint;
 select count(*) into n from public.complaints c join public.rental_agreements a on a.id=c.agreement_id join public.rooms r on r.id=a.room_id where r.property_id=pid and c.id<>target_complaint and c.category=suggested_category and c.status<>'resolved' and private.can_read_complaint(c.id);
 return n;
end $$;
revoke all on function public.complaint_similar(uuid,text) from public,anon;
grant execute on function public.complaint_similar(uuid,text) to authenticated;

create function private.payment_reminder_needed(inv public.invoices,d date) returns boolean language sql stable set search_path='' as $$
 select inv.status='pending' and inv.due_date<=d+3 and not exists(
  select 1 from public.notifications n join public.rental_agreements ag on ag.id=inv.agreement_id
  where n.user_id=ag.tenant_id and (n.dedupe_key='reminder:'||inv.id||':'||case when inv.due_date<d then 'overdue' when inv.due_date=d then 'due_today' else 'h3' end
   or n.invoice_id=inv.id and n.dedupe_key like 'manual:'||inv.id||':%' and case when inv.due_date<d then (n.created_at at time zone 'Asia/Jakarta')::date>inv.due_date when inv.due_date=d then (n.created_at at time zone 'Asia/Jakarta')::date=inv.due_date else (n.created_at at time zone 'Asia/Jakarta')::date between inv.due_date-3 and inv.due_date-1 end))
$$;
create function private.complaint_followup_needed(ticket public.complaints,d date) returns boolean language sql stable set search_path='' as $$
 with scope as (select p.owner_id,a.tenant_id from public.rental_agreements a join public.rooms r on r.id=a.room_id join public.properties p on p.id=r.property_id where a.id=ticket.agreement_id),
 candidate as (select case when ticket.status='awaiting_confirmation' and ticket.updated_at<=now()-interval '48 hours' then 'confirmation' when ticket.status in ('waiting','in_progress') and ticket.estimated_completion<d then 'eta:'||ticket.estimated_completion when ticket.status='waiting' and ticket.updated_at<=now()-interval '48 hours' then 'waiting' end kind,
 case when ticket.status='awaiting_confirmation' then tenant_id else owner_id end recipient from scope)
 select coalesce((select kind is not null and not exists(select 1 from public.notifications n where n.user_id=recipient and n.dedupe_key='workflow:'||ticket.id||':'||kind||':'||extract(epoch from ticket.updated_at)::text) from candidate),false)
$$;
revoke all on function private.payment_reminder_needed(public.invoices,date),private.complaint_followup_needed(public.complaints,date) from public,anon,authenticated,service_role;

create function private.run_automation(job text,dry_run boolean default true,on_date date default null,batch_size integer default 1000,run_key uuid default gen_random_uuid(),run_source text default 'manual') returns jsonb language plpgsql security definer set search_path='' as $$
<<automation>>
declare cfg public.automation_settings;d date:=coalesce(on_date,private.today());mon date:=date_trunc('month',d)::date;item record;ri public.recurring_invoices;a public.rental_agreements;i public.invoices;c public.complaints;owner_id uuid;tenant_id uuid;run_id uuid;prior public.automation_runs;processed integer:=0;made integer:=0;skips integer:=0;errs integer:=0;deferred integer:=0;total integer:=0;prior_created integer;prior_skipped integer;kind text;dedup text;recipient uuid;msg text;detail jsonb:='[]';locked boolean;result jsonb;
begin
 perform private.require_automation_operator();
 if job is null or job not in ('recurring','reminders') or dry_run is null or d is null or batch_size is null or batch_size not between 1 and 10000 or run_key is null or run_source is null or run_source not in ('manual','scheduled') then raise exception 'INVALID_AUTOMATION_ARGUMENT';end if;
 if not dry_run and d<>private.today() then raise exception 'LIVE_RUN_REQUIRES_CURRENT_JAKARTA_DATE';end if;
 select * into cfg from public.automation_settings where job_name=job;
 if not found then raise exception 'AUTOMATION_CONFIGURATION_MISSING';end if;
 if not dry_run then
  locked:=pg_try_advisory_xact_lock(hashtextextended('ngekosaja-automation:'||job,0));
  if not locked then return jsonb_build_object('status','locked','processed',0,'created',0,'skipped',0,'errors',0);end if;
  select * into prior from public.automation_runs where request_key=run_key;
  if found then if prior.job_name<>job or prior.business_date<>d then raise exception 'AUTOMATION_KEY_CONFLICT';end if;return to_jsonb(prior);end if;
  if not cfg.enabled then return jsonb_build_object('status','disabled','processed',0,'created',0,'skipped',0,'errors',0);end if;
  insert into public.automation_runs(request_key,job_name,source,business_date,status) values(run_key,job,run_source,d,'running') returning id into run_id;
 end if;
 if job='recurring' then
  select count(*) into total from public.recurring_invoices s join public.rental_agreements ag on ag.id=s.agreement_id where s.active and ag.status='active' and ag.start_date<=d and ag.end_date>=d and s.start_month<=mon and (s.last_generated_month is null or s.last_generated_month<mon);
  for item in select s.id,s.agreement_id from public.recurring_invoices s join public.rental_agreements ag on ag.id=s.agreement_id where s.active and ag.status='active' and ag.start_date<=d and ag.end_date>=d and s.start_month<=mon and (s.last_generated_month is null or s.last_generated_month<mon) order by s.id limit batch_size loop
   processed:=processed+1;prior_created:=made;prior_skipped:=skips;
   begin
    -- Compatible agreement SHARE locks permit manual invoice creation; checkout/set-schedule waits.
    if dry_run then select * into a from public.rental_agreements where id=item.agreement_id;select * into ri from public.recurring_invoices where id=item.id;
    else select * into a from public.rental_agreements where id=item.agreement_id for share;select * into ri from public.recurring_invoices where id=item.id for update;end if;
    if not ri.active or a.status<>'active' or a.start_date>d or a.end_date<d or ri.start_month>mon or ri.last_generated_month>=mon then skips:=skips+1;continue;end if;
    if exists(select 1 from public.invoices where agreement_id=a.id and period_start=mon) then skips:=skips+1;
    elsif dry_run then made:=made+1;
    else
     insert into public.invoices(agreement_id,period_start,due_date,amount,notes,tenant_name_snapshot,property_name_snapshot,room_number_snapshot)
     select a.id,mon,mon+(ri.payment_day-1),ri.amount,'Tagihan bulanan terjadwal',p.display_name,pr.name,r.number from public.profiles p join public.rooms r on r.id=a.room_id join public.properties pr on pr.id=r.property_id where p.id=a.tenant_id on conflict(agreement_id,period_start) do nothing;
     if found then made:=made+1;else skips:=skips+1;end if;
    end if;
    if not dry_run then update public.recurring_invoices set last_generated_month=mon where id=ri.id;end if;
   exception when others then made:=prior_created;skips:=prior_skipped;errs:=errs+1;if jsonb_array_length(detail)<20 then detail:=detail||jsonb_build_array(jsonb_build_object('scope','recurring','code',sqlstate));end if;
   end;
  end loop;
 else
  select count(*) into total from public.invoices inv where inv.status='pending' and inv.due_date<=d+3 and private.payment_reminder_needed(inv,d);
  for item in select inv.id from public.invoices inv where inv.status='pending' and inv.due_date<=d+3 and private.payment_reminder_needed(inv,d) order by inv.id limit batch_size loop
   processed:=processed+1;prior_created:=made;prior_skipped:=skips;
   begin
    if dry_run then select * into i from public.invoices where id=item.id;else select * into i from public.invoices where id=item.id for update;end if;
    if not private.payment_reminder_needed(i,d) then skips:=skips+1;continue;end if;
    select ag.tenant_id into tenant_id from public.rental_agreements ag where ag.id=i.agreement_id;
    kind:=case when i.due_date<d then 'overdue' when i.due_date=d then 'due_today' else 'h3' end;dedup:='reminder:'||i.id||':'||kind;
    if exists(select 1 from public.notifications n where n.user_id=tenant_id and (n.dedupe_key=dedup or n.invoice_id=i.id and n.dedupe_key like 'manual:'||i.id||':%' and case kind when 'overdue' then (n.created_at at time zone 'Asia/Jakarta')::date>i.due_date when 'due_today' then (n.created_at at time zone 'Asia/Jakarta')::date=i.due_date else (n.created_at at time zone 'Asia/Jakarta')::date between i.due_date-3 and i.due_date-1 end)) then skips:=skips+1;
    elsif dry_run then made:=made+1;
    else perform private.notify(tenant_id,dedup,'Pengingat pembayaran sewa',i.property_name_snapshot||' · jatuh tempo '||i.due_date,'#/tenant/bills',i.id);made:=made+1;end if;
   exception when others then made:=prior_created;skips:=prior_skipped;errs:=errs+1;if jsonb_array_length(detail)<20 then detail:=detail||jsonb_build_array(jsonb_build_object('scope','reminder','code',sqlstate));end if;
   end;
  end loop;
  if cfg.complaint_followups then
   select total+count(*) into total from public.complaints cc where cc.status<>'resolved' and private.complaint_followup_needed(cc,d);
   for item in select cc.id from public.complaints cc where cc.status<>'resolved' and private.complaint_followup_needed(cc,d) order by cc.id limit batch_size loop
    processed:=processed+1;prior_created:=made;prior_skipped:=skips;
    begin
     if dry_run then select * into c from public.complaints where id=item.id;else select * into c from public.complaints where id=item.id for update;end if;
     if not private.complaint_followup_needed(c,d) then skips:=skips+1;continue;end if;
     select p.owner_id,ag.tenant_id into owner_id,tenant_id from public.rental_agreements ag join public.rooms r on r.id=ag.room_id join public.properties p on p.id=r.property_id where ag.id=c.agreement_id;
     if c.status='awaiting_confirmation' and c.updated_at<=now()-interval '48 hours' then kind:='confirmation';recipient:=tenant_id;msg:='Tinjau hasil penanganan dan konfirmasikan jika sudah selesai.';
     elsif c.status in ('waiting','in_progress') and c.estimated_completion<d then kind:='eta:'||c.estimated_completion;recipient:=owner_id;msg:='Estimasi laporan terlewati. Tinjau perkembangan penanganan.';
     elsif c.status='waiting' and c.updated_at<=now()-interval '48 hours' then kind:='waiting';recipient:=owner_id;msg:='Laporan menunggu tindak lanjut pengelola.';
     else skips:=skips+1;continue;end if;
     dedup:='workflow:'||c.id||':'||kind||':'||extract(epoch from c.updated_at)::text;
     if exists(select 1 from public.notifications where user_id=recipient and dedupe_key=dedup) then skips:=skips+1;elsif dry_run then made:=made+1;else perform private.notify(recipient,dedup,'Tindak lanjut laporan fasilitas',msg,'#/complaints');made:=made+1;end if;
    exception when others then made:=prior_created;skips:=prior_skipped;errs:=errs+1;if jsonb_array_length(detail)<20 then detail:=detail||jsonb_build_array(jsonb_build_object('scope','workflow','code',sqlstate));end if;
    end;
   end loop;
  end if;
 end if;
 deferred:=greatest(total-processed,0);
 result:=jsonb_build_object('status',case when errs>0 or deferred>0 then 'partial' else 'succeeded' end,'job',job,'business_date',d,'dry_run',dry_run,'processed',processed,'created',made,'skipped',skips,'errors',errs,'deferred',deferred,'error_summary',detail);
 if not dry_run then
  update public.automation_runs set status=result->>'status',processed=automation.processed,created=made,skipped=skips,errors=errs,deferred=automation.deferred,error_summary=detail,finished_at=clock_timestamp() where id=run_id;
  delete from public.automation_runs where started_at<now()-interval '30 days';
  delete from public.automation_runs where id in (select id from public.automation_runs order by started_at desc offset 1000);
  if to_regclass('cron.job_run_details') is not null then
   execute $q$delete from cron.job_run_details where jobid in (select jobid from cron.job where jobname in ('ngekosaja-generate-recurring-invoices','ngekosaja-generate-payment-reminders') and username=current_user and database=current_database()) and end_time<now()-interval '30 days'$q$;
  end if;
 end if;
 return result;
end $$;
revoke all on function private.run_automation(text,boolean,date,integer,uuid,text) from public,anon,authenticated;
grant execute on function private.run_automation(text,boolean,date,integer,uuid,text) to service_role;

create function public.automation_capabilities() returns jsonb language sql stable set search_path='' as $$ select jsonb_build_object('version',6,'monitoring',true,'complaint_rules','indonesian-rules-v3') $$;
revoke all on function public.automation_capabilities() from public,anon;
grant execute on function public.automation_capabilities() to authenticated;
create function public.automation_overview() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;cron_jobs jsonb:='[]';cron_runs jsonb:='[]';
begin
 if auth.uid() is null or not private.is_admin() then raise insufficient_privilege;end if;
 if to_regclass('cron.job') is not null then
  execute $q$select coalesce(jsonb_agg(jsonb_build_object('name',jobname,'schedule',schedule,'active',active,'username',username)),'[]') from cron.job where jobname in ('ngekosaja-generate-recurring-invoices','ngekosaja-generate-payment-reminders') and username=current_user and database=current_database()$q$ into cron_jobs;
  execute $q$select coalesce(jsonb_agg(to_jsonb(r)),'[]') from (select j.jobname,d.status,d.start_time,d.end_time from cron.job_run_details d join cron.job j using(jobid) where j.jobname in ('ngekosaja-generate-recurring-invoices','ngekosaja-generate-payment-reminders') and j.username=current_user and j.database=current_database() order by d.start_time desc limit 20) r$q$ into cron_runs;
 end if;
 select jsonb_build_object('version',6,'server_time',now(),'business_date',private.today(),'cron_installed',to_regclass('cron.job') is not null,'scheduler_timezone',current_setting('cron.timezone',true),'cron_jobs',cron_jobs,'cron_runs',cron_runs,
 'jobs',(select jsonb_agg(to_jsonb(s)||jsonb_build_object('last_run',(select to_jsonb(r) from public.automation_runs r where r.job_name=s.job_name order by started_at desc limit 1),'last_successful_run',(select finished_at from public.automation_runs r where r.job_name=s.job_name and status='succeeded' order by started_at desc limit 1),'next_planned_at',case s.job_name when 'recurring' then ((date_trunc('month',now() at time zone 'Asia/Jakarta')+case when extract(day from now() at time zone 'Asia/Jakarta')=1 and (now() at time zone 'Asia/Jakarta')::time<time '08:00' then interval '0 months' else interval '1 month' end)+interval '8 hours') at time zone 'Asia/Jakarta' else ((private.today()+case when (now() at time zone 'Asia/Jakarta')::time<time '08:15' then 0 else 1 end)+time '08:15') at time zone 'Asia/Jakarta' end) order by job_name) from public.automation_settings s),
 'runs',(select coalesce(jsonb_agg(to_jsonb(r)),'[]') from (select *,extract(epoch from (finished_at-started_at))*1000 as duration_ms from public.automation_runs order by started_at desc limit 50) r)) into result;
 return result;
end $$;
revoke all on function public.automation_overview() from public,anon;
grant execute on function public.automation_overview() to authenticated;
-- Realtime is optional. Existing publication settings and membership remain intact.
do $$begin if exists(select 1 from pg_publication where pubname='supabase_realtime') then alter publication supabase_realtime add table public.automation_settings,public.automation_runs;end if;end $$;
revoke all on function private.complaint_rule_catalog(),private.analyze_complaint_text(text,text),private.suggest_new_complaint() from public,anon,authenticated,service_role;
commit;
