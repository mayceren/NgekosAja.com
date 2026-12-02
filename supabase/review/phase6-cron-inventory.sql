-- READ ONLY. Do not expose commands/credentials from other unrelated jobs.
select jsonb_build_object('other_job_count',(select count(*) from cron.job where jobname not like 'ngekosaja-%'),
 'jobs',(select coalesce(jsonb_agg(jsonb_build_object('id',jobid,'name',jobname,'schedule',schedule,'username',username,'database',database,'active',active)),'[]') from cron.job where jobname in ('ngekosaja-generate-recurring-invoices','ngekosaja-generate-payment-reminders')),
 'log_count',(select count(*) from cron.job_run_details)) phase6_cron_inventory;
