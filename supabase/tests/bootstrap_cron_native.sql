-- TEST ADAPTER ONLY: no scheduling worker. Never install this into Supabase Cloud.
create schema cron;
create table cron.job(jobid bigint generated always as identity primary key,jobname text, schedule text,command text,username text default current_user,database text default current_database(),active boolean default true,unique(jobname,username));
create table cron.job_run_details(jobid bigint references cron.job(jobid),status text,start_time timestamptz,end_time timestamptz,return_message text);
create function cron.schedule(text,text,text) returns bigint language sql as $$insert into cron.job(jobname,schedule,command) values($1,$2,$3) on conflict(jobname,username) do update set schedule=excluded.schedule,command=excluded.command returning jobid$$;
create function cron.alter_job(job_id bigint,active boolean) returns void language sql as $$update cron.job set active=$2 where jobid=$1$$;
