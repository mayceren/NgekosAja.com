-- OPERATOR ONLY, AFTER SEPARATE APPROVAL. No extension install here. Jobs remain INACTIVE.
begin;
do $registration$
declare tz text:=current_setting('cron.timezone',true);s record;j record;expected_schedule text;expected_command text;new_id bigint;
begin
 perform private.require_automation_operator();
 if to_regclass('cron.job') is null then raise exception 'PG_CRON_NOT_INSTALLED';end if;
 if tz is null or tz not in ('GMT','UTC','Etc/UTC','Asia/Jakarta') then raise exception 'REVIEW_EFFECTIVE_CRON_TIMEZONE';end if;
 if not exists(select 1 from pg_roles where rolname=current_user and (rolsuper or rolname='postgres')) then raise insufficient_privilege;end if;
 if (select pg_get_userbyid(proowner) from pg_proc where oid='private.run_automation(text,boolean,date,integer,uuid,text)'::regprocedure)<>current_user then raise exception 'AUTOMATION_OWNER_MUST_MATCH_CRON_OPERATOR';end if;
 perform pg_advisory_xact_lock(hashtextextended('ngekosaja-register-automation',0));
 for s in select * from public.automation_settings order by job_name loop
  expected_schedule:=case when tz='Asia/Jakarta' then case s.job_name when 'recurring' then '0 8 1 * *' else '15 8 * * *' end else s.schedule_utc end;
  expected_command:=format('select private.run_automation(%L,false,null,1000,pg_catalog.gen_random_uuid(),%L);',s.job_name,'scheduled');
  if (select count(*) from cron.job where jobname=case s.job_name when 'recurring' then 'ngekosaja-generate-recurring-invoices' else 'ngekosaja-generate-payment-reminders' end)>1 then raise exception 'DUPLICATE_JOB_NAME_REVIEW_REQUIRED';end if;
  select * into j from cron.job where jobname=case s.job_name when 'recurring' then 'ngekosaja-generate-recurring-invoices' else 'ngekosaja-generate-payment-reminders' end;
  if found then
   if j.command<>expected_command or j.schedule<>expected_schedule or j.username<>current_user or j.database<>current_database() then raise exception 'EXISTING_JOB_CONFLICT_REVIEW_REQUIRED';end if;
   -- Matching jobs are left intact, including active state; no schedule() overwrite.
  else
   select cron.schedule(case s.job_name when 'recurring' then 'ngekosaja-generate-recurring-invoices' else 'ngekosaja-generate-payment-reminders' end,expected_schedule,expected_command) into new_id;
   perform cron.alter_job(job_id:=new_id,active:=false);
  end if;
 end loop;
end $registration$;
commit;
