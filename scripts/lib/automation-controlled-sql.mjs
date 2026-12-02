// Generates operator SQL for review. Never executes SQL or opens a network connection.
const uuid=v=>{if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v))throw Error('INVALID_FIXTURE_UUID');return "'"+v+"'::uuid";};
const literal=v=>"'"+String(v).replaceAll("'","''")+"'";
export function controlledSql(m,job,key,{deferred=false}={}){
 if(!['recurring','reminders'].includes(job)||!Object.hasOwn(m.controlled_execution.request_keys,key))throw Error('INVALID_CONTROLLED_JOB');
 const lease=m.existing_resources.find(a=>a.owner_key==='owner-a'),ids=m.new_manual_invoices.map(i=>i.id).concat(m.existing_overdue.id),complaints=m.complaints.filter(c=>c.id).map(c=>c.id),confirmation=m.complaints.find(c=>c.kind==='confirmation');
 const confirmationWhere=`agreement_id=${uuid(lease.id)} and title=${literal(confirmation.title)} and description=${literal(confirmation.description)}`;
 const confirmationId=confirmation.id?uuid(confirmation.id):`(select id from public.complaints where ${confirmationWhere})`;
 const fixedDate=deferred?`private.today() between date ${literal(m.business_date)}+2 and date ${literal(m.business_date)}+4`:`private.today()=date ${literal(m.business_date)} and clock_timestamp()<=timestamptz ${literal(m.initial_execution_expires_at)}`;
 return `-- REVIEW ONLY: requires new Stage B approval. Never run from browser or as a user JWT.
-- REPEATABLE READ pins the eligibility snapshot. Concurrent row updates fail/rollback safely.
begin isolation level repeatable read;
set local lock_timeout='5s';
set local statement_timeout='30s';
do $guard$
begin
 perform private.require_automation_operator();
 if not (${fixedDate}) then raise exception 'APPROVED_DATE_WINDOW_EXPIRED';end if;
 if (select count(*) from public.complaints where ${confirmationWhere})<>1 then raise exception 'EXACTLY_ONE_APPROVED_CONFIRMATION_COMPLAINT_REQUIRED';end if;
 ${deferred?`if not exists(select 1 from public.complaints where id=${confirmationId} and status='awaiting_confirmation' and updated_at<=now()-interval '48 hours' and updated_at>=now()-interval '72 hours') then raise exception 'REAL_CONFIRMATION_AGE_REQUIRED';end if;`:''}
 if not pg_try_advisory_xact_lock(hashtextextended(${literal('ngekosaja-automation:'+job)},0)) then raise exception 'CONTROLLED_JOB_BUSY';end if;
 perform 1 from public.automation_settings order by job_name for update;
 if exists(select 1 from public.automation_settings where enabled) then raise exception 'KILL_SWITCH_MUST_START_FALSE';end if;
 if (select count(*) from cron.job where jobname in ('ngekosaja-generate-recurring-invoices','ngekosaja-generate-payment-reminders') and not active and username=current_user and database=current_database())<>2 then raise exception 'PERMANENT_JOBS_MUST_STAY_INACTIVE';end if;
 if exists(select 1 from auth.users where id in (${m.accounts.map(a=>uuid(a.id)).join(',')}) and (raw_app_meta_data->>'development_fixture' is distinct from 'ngekosaja-development-auth-v1')) then raise exception 'FIXTURE_ACCOUNT_MARKER_CHANGED';end if;
 if (select count(*) from auth.users where id in (${m.accounts.map(a=>uuid(a.id)).join(',')}))<>6 then raise exception 'FIXTURE_ACCOUNT_SET_CHANGED';end if;
 if not exists(select 1 from public.recurring_invoices where id=${uuid(m.recurring.schedule_id)} and agreement_id=${uuid(m.recurring.agreement_id)} and amount=${m.recurring.amount} and payment_day=28 and start_month=date ${literal(m.recurring.start_month)}) then raise exception 'APPROVED_RECURRING_FIXTURE_REQUIRED';end if;
 if exists(select 1 from public.recurring_invoices s join public.rental_agreements a on a.id=s.agreement_id where s.active and a.status='active' and a.start_date<=private.today() and a.end_date>=private.today() and s.start_month<=date_trunc('month',private.today())::date and (s.last_generated_month is null or s.last_generated_month<date_trunc('month',private.today())::date) and s.id<>${uuid(m.recurring.schedule_id)}) then raise exception 'UNAPPROVED_RECURRING_CANDIDATE';end if;
 if exists(select 1 from public.invoices i where private.payment_reminder_needed(i,private.today()) and (not(i.id=any(array[${ids.map(uuid).join(',')}])) or i.agreement_id<>${uuid(lease.id)})) then raise exception 'UNAPPROVED_REMINDER_CANDIDATE';end if;
 if exists(select 1 from public.complaints c where private.complaint_followup_needed(c,private.today()) and (not(c.id=any(array[${complaints.map(uuid).join(',')},${confirmationId}])) or c.agreement_id<>${uuid(lease.id)})) then raise exception 'UNAPPROVED_COMPLAINT_CANDIDATE';end if;
 if exists(select 1 from public.automation_runs where started_at<now()-interval '30 days') or (select count(*) from public.automation_runs)>=1000 or exists(select 1 from cron.job_run_details d join cron.job j using(jobid) where j.jobname in ('ngekosaja-generate-recurring-invoices','ngekosaja-generate-payment-reminders') and d.end_time<now()-interval '30 days') then raise exception 'PREEXISTING_LOG_RETENTION_REVIEW_REQUIRED';end if;
end $guard$;
update public.automation_settings set enabled=true where job_name=${literal(job)};
select private.run_automation(${literal(job)},false,null,1000,${uuid(m.controlled_execution.request_keys[key])},'manual') as phase6_stage_b_result;
update public.automation_settings set enabled=false where job_name=${literal(job)};
commit;
`;
}
