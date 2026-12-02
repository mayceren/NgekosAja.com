-- READ ONLY: no scheduler invocation, extension installation, job registration or credentials.
select jsonb_build_object(
 'history',(select jsonb_agg(version order by version) from supabase_migrations.schema_migrations),
 'tables',(select count(*) from pg_tables where schemaname='public'),
 'rls_disabled',(select count(*) from pg_tables where schemaname='public' and not rowsecurity),
 'cron_available',exists(select 1 from pg_available_extensions where name='pg_cron'),
 'cron_installed',exists(select 1 from pg_extension where extname='pg_cron'),
 'cron_version',(select extversion from pg_extension where extname='pg_cron'),
 'scheduler_timezone',current_setting('cron.timezone',true),
 'database_timezone',current_setting('TimeZone'),
 'database_size_bytes',pg_database_size(current_database()),
 'schedules',(select count(*) from public.recurring_invoices),
 'active_schedules',(select count(*) from public.recurring_invoices where active),
 'invoices',(select count(*) from public.invoices),
 'notifications',(select count(*) from public.notifications),
 'complaints',(select count(*) from public.complaints),
 'server_functions',(select jsonb_agg(jsonb_build_object('name',p.proname,'browser',has_function_privilege('authenticated',p.oid,'EXECUTE'),'anon',has_function_privilege('anon',p.oid,'EXECUTE')) order by p.proname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('server_simulate_payment','owner_generate_recurring','generate_payment_reminders','owner_send_reminder'))
) phase6_preflight;
