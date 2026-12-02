-- OPERATOR ONLY, AFTER EXPLICIT EXTENSION-INSTALL APPROVAL.
-- Does not register or activate jobs. Abort if already installed; inspect existing setup instead.
begin;
do $$begin
 perform private.require_automation_operator();
 if not exists(select 1 from pg_catalog.pg_roles where rolname=current_user and (rolsuper or rolname='postgres')) then raise insufficient_privilege;end if;
 if exists(select 1 from pg_catalog.pg_extension where extname='pg_cron') then raise exception 'PG_CRON_ALREADY_INSTALLED_REVIEW_EXISTING_SETUP';end if;
 if not exists(select 1 from pg_catalog.pg_available_extensions where name='pg_cron') then raise exception 'PG_CRON_UNAVAILABLE';end if;
end $$;
create extension pg_cron with schema pg_catalog;
revoke all on schema cron from public,anon,authenticated;
revoke all on all tables in schema cron from public,anon,authenticated;
revoke all on all functions in schema cron from public,anon,authenticated;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;
commit;
