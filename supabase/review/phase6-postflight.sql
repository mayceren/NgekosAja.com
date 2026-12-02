-- Read-only AFTER migration 16. Does not call automation or create fixtures.
begin read only;
with writer as (select p.oid,p.proowner from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and p.proname='run_automation' and pg_get_function_identity_arguments(p.oid)='job text, dry_run boolean, on_date date, batch_size integer, run_key uuid, run_source text')
select jsonb_build_object(
 'history',(select jsonb_agg(version order by version) from supabase_migrations.schema_migrations),
 'public_tables',(select count(*) from pg_tables where schemaname='public'),
 'rls_disabled',(select count(*) from pg_tables where schemaname='public' and not rowsecurity),
 'policies',(select count(*) from pg_policies where schemaname='public'),
 'foreign_keys',(select count(*) from pg_constraint c join pg_namespace n on n.oid=c.connamespace where n.nspname='public' and c.contype='f'),
 'invalid_indexes',(select count(*) from pg_index i join pg_class t on t.oid=i.indrelid join pg_namespace n on n.oid=t.relnamespace where n.nspname='public' and not i.indisvalid),
 'invalid_constraints',(select count(*) from pg_constraint c join pg_namespace n on n.oid=c.connamespace where n.nspname='public' and not c.convalidated),
 'unsafe_definer_paths',(select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and p.prosecdef and not coalesce(p.proconfig @> array['search_path=""'],false)),
 'public_execute_grants',(select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where n.nspname in ('public','private') and a.grantee=0 and a.privilege_type='EXECUTE'),
 'automation_runs',(select count(*) from public.automation_runs),
 'complaint_suggestions',(select count(*) from public.complaint_suggestions),
 'browser_new_table_writes',has_table_privilege('authenticated','public.automation_settings','INSERT,UPDATE,DELETE') or has_table_privilege('authenticated','public.automation_runs','INSERT,UPDATE,DELETE') or has_table_privilege('authenticated','public.complaint_suggestions','INSERT,UPDATE,DELETE') or has_any_column_privilege('authenticated','public.automation_settings','UPDATE'),
 'settings',(select jsonb_agg(jsonb_build_object('job_name',job_name,'enabled',enabled,'schedule_utc',schedule_utc,'business_timezone',business_timezone)) from public.automation_settings),
 'server_writer_count',(select count(*) from writer),
 'server_writer_anon',has_function_privilege('anon',(select oid from writer),'EXECUTE'),
 'server_writer_authenticated',has_function_privilege('authenticated',(select oid from writer),'EXECUTE'),
 'server_writer_owner',(select pg_get_userbyid(proowner) from writer),
 'monitor_anon',has_function_privilege('anon','public.automation_overview()','EXECUTE'),
 'suggestion_trigger',(select count(*) from pg_trigger where tgrelid='public.complaints'::regclass and tgname='suggest_new_complaint' and not tgisinternal and tgenabled='O'),
 'monitoring_publication',(select count(*) from pg_publication_tables where pubname='supabase_realtime' and tablename in ('automation_settings','automation_runs')),
 'cron_installed',exists(select 1 from pg_extension where extname='pg_cron'),
 'cron_anon_schema_usage',(select has_schema_privilege('anon',oid,'USAGE') from pg_namespace where nspname='cron'),
 'cron_browser_schema_usage',(select has_schema_privilege('authenticated',oid,'USAGE') from pg_namespace where nspname='cron'),
 'cron_browser_function_execute',(select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='cron' and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE'))),
 'cron_effective_browser_function_access',(select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='cron' and ((has_schema_privilege('anon',n.oid,'USAGE') and has_function_privilege('anon',p.oid,'EXECUTE')) or (has_schema_privilege('authenticated',n.oid,'USAGE') and has_function_privilege('authenticated',p.oid,'EXECUTE')))),
 'scheduler_timezone',current_setting('cron.timezone',true)
) as phase6_postflight;
commit;
