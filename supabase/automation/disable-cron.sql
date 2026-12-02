-- OPERATOR ONLY. Stop future executions, preserve job history and all business data.
begin;
do $$declare j record;begin
 perform private.require_automation_operator();
 update public.automation_settings set enabled=false where job_name in ('recurring','reminders');
 if to_regclass('cron.job') is not null then
  for j in select * from cron.job where jobname in ('ngekosaja-generate-recurring-invoices','ngekosaja-generate-payment-reminders') and username=current_user and database=current_database() loop perform cron.alter_job(job_id:=j.jobid,active:=false);end loop;
 end if;
end $$;
commit;
