-- OPERATOR ONLY. Requires separate approval AFTER reviewing eligible-data dry-run.
-- First re-run register-cron.sql to verify command, timezone, database and role; no job overwritten.
begin;
do $$declare j record;kind text;expected_schedule text;begin
 perform private.require_automation_operator();
 if current_setting('cron.timezone',true) not in ('GMT','UTC','Etc/UTC','Asia/Jakarta') or current_setting('cron.timezone',true) is null then raise exception 'REVIEW_EFFECTIVE_CRON_TIMEZONE';end if;
 if (select count(*) from cron.job where jobname in ('ngekosaja-generate-recurring-invoices','ngekosaja-generate-payment-reminders') and username=current_user and database=current_database())<>2 then raise exception 'REGISTER_VERIFIED_JOBS_FIRST';end if;
 for j in select * from cron.job where jobname in ('ngekosaja-generate-recurring-invoices','ngekosaja-generate-payment-reminders') loop
  kind:=case j.jobname when 'ngekosaja-generate-recurring-invoices' then 'recurring' else 'reminders' end;
  expected_schedule:=case when current_setting('cron.timezone',true)='Asia/Jakarta' then case kind when 'recurring' then '0 8 1 * *' else '15 8 * * *' end else case kind when 'recurring' then '0 1 1 * *' else '15 1 * * *' end end;
  if j.username<>current_user or j.database<>current_database() or j.schedule<>expected_schedule or j.command<>format('select private.run_automation(%L,false,null,1000,pg_catalog.gen_random_uuid(),%L);',kind,'scheduled') then raise exception 'EXISTING_JOB_CONFLICT_REVIEW_REQUIRED';end if;
  perform cron.alter_job(job_id:=j.jobid,active:=true);
 end loop;
 update public.automation_settings set enabled=true where job_name in ('recurring','reminders');
end $$;
commit;
