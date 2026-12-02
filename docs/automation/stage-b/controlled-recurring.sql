-- REVIEW ONLY: requires new Stage B approval. Never run from browser or as a user JWT.
-- REPEATABLE READ pins the eligibility snapshot. Concurrent row updates fail/rollback safely.
begin isolation level repeatable read;
set local lock_timeout='5s';
set local statement_timeout='30s';
do $guard$
begin
 perform private.require_automation_operator();
 if not (private.today()=date '2026-12-02' and clock_timestamp()<=timestamptz '2026-12-02T16:59:59.999Z') then raise exception 'APPROVED_DATE_WINDOW_EXPIRED';end if;
 if (select count(*) from public.complaints where agreement_id='2231cc5d-625d-40e6-a641-91d44b5b5eb5'::uuid and title='DEVELOPMENT PHASE6B e38100f3 Lampu kamar rusak' and description='Fixture testing: lampu rusak dengan percikan api, bukan laporan keadaan darurat nyata.')<>1 then raise exception 'EXACTLY_ONE_APPROVED_CONFIRMATION_COMPLAINT_REQUIRED';end if;
 
 if not pg_try_advisory_xact_lock(hashtextextended('ngekosaja-automation:recurring',0)) then raise exception 'CONTROLLED_JOB_BUSY';end if;
 perform 1 from public.automation_settings order by job_name for update;
 if exists(select 1 from public.automation_settings where enabled) then raise exception 'KILL_SWITCH_MUST_START_FALSE';end if;
 if (select count(*) from cron.job where jobname in ('ngekosaja-generate-recurring-invoices','ngekosaja-generate-payment-reminders') and not active and username=current_user and database=current_database())<>2 then raise exception 'PERMANENT_JOBS_MUST_STAY_INACTIVE';end if;
 if exists(select 1 from auth.users where id in ('c334a3b9-0dd8-4599-b6bd-c0dd5fc5880b'::uuid,'c7a8beb7-b8ed-4259-b0d8-de4ef14fffee'::uuid,'e7092f72-c814-4c1c-ba4d-65f7cd5ea8b6'::uuid,'9b37b9d6-1df5-4e1d-9ca5-a3c2e0bf0612'::uuid,'2030f457-0150-4da5-bf26-8aa66d51ae0f'::uuid,'939dad29-4833-4c45-b25b-4530e0e29cae'::uuid) and (raw_app_meta_data->>'development_fixture' is distinct from 'ngekosaja-development-auth-v1')) then raise exception 'FIXTURE_ACCOUNT_MARKER_CHANGED';end if;
 if (select count(*) from auth.users where id in ('c334a3b9-0dd8-4599-b6bd-c0dd5fc5880b'::uuid,'c7a8beb7-b8ed-4259-b0d8-de4ef14fffee'::uuid,'e7092f72-c814-4c1c-ba4d-65f7cd5ea8b6'::uuid,'9b37b9d6-1df5-4e1d-9ca5-a3c2e0bf0612'::uuid,'2030f457-0150-4da5-bf26-8aa66d51ae0f'::uuid,'939dad29-4833-4c45-b25b-4530e0e29cae'::uuid))<>6 then raise exception 'FIXTURE_ACCOUNT_SET_CHANGED';end if;
 if not exists(select 1 from public.recurring_invoices where id='8f1b7cb6-5b4d-48aa-8cdb-ddbf7c9c4fe1'::uuid and agreement_id='ddca09d1-7f2c-4354-ab73-c84c02590332'::uuid and amount=1700000 and payment_day=28 and start_month=date '2026-12-01') then raise exception 'APPROVED_RECURRING_FIXTURE_REQUIRED';end if;
 if exists(select 1 from public.recurring_invoices s join public.rental_agreements a on a.id=s.agreement_id where s.active and a.status='active' and a.start_date<=private.today() and a.end_date>=private.today() and s.start_month<=date_trunc('month',private.today())::date and (s.last_generated_month is null or s.last_generated_month<date_trunc('month',private.today())::date) and s.id<>'8f1b7cb6-5b4d-48aa-8cdb-ddbf7c9c4fe1'::uuid) then raise exception 'UNAPPROVED_RECURRING_CANDIDATE';end if;
 if exists(select 1 from public.invoices i where private.payment_reminder_needed(i,private.today()) and (not(i.id=any(array['b4630aed-def5-4399-8efa-212470a8ecdc'::uuid,'428565d0-f7c3-41e9-818d-2f7401dba989'::uuid,'1d7285b2-62fb-4d83-a210-7afd06ab8d4d'::uuid,'060b787e-49b2-41d9-943a-fb82e874755d'::uuid])) or i.agreement_id<>'2231cc5d-625d-40e6-a641-91d44b5b5eb5'::uuid)) then raise exception 'UNAPPROVED_REMINDER_CANDIDATE';end if;
 if exists(select 1 from public.complaints c where private.complaint_followup_needed(c,private.today()) and (not(c.id=any(array['d6c5332d-a895-46e3-a46e-9d5d1d459857'::uuid,'74b4ab6d-9ccb-43cc-8576-574f0748efb6'::uuid,(select id from public.complaints where agreement_id='2231cc5d-625d-40e6-a641-91d44b5b5eb5'::uuid and title='DEVELOPMENT PHASE6B e38100f3 Lampu kamar rusak' and description='Fixture testing: lampu rusak dengan percikan api, bukan laporan keadaan darurat nyata.')])) or c.agreement_id<>'2231cc5d-625d-40e6-a641-91d44b5b5eb5'::uuid)) then raise exception 'UNAPPROVED_COMPLAINT_CANDIDATE';end if;
 if exists(select 1 from public.automation_runs where started_at<now()-interval '30 days') or (select count(*) from public.automation_runs)>=1000 or exists(select 1 from cron.job_run_details d join cron.job j using(jobid) where j.jobname in ('ngekosaja-generate-recurring-invoices','ngekosaja-generate-payment-reminders') and d.end_time<now()-interval '30 days') then raise exception 'PREEXISTING_LOG_RETENTION_REVIEW_REQUIRED';end if;
end $guard$;
update public.automation_settings set enabled=true where job_name='recurring';
select private.run_automation('recurring',false,null,1000,'62459603-ef98-4072-a2c9-c4931f600558'::uuid,'manual') as phase6_stage_b_result;
update public.automation_settings set enabled=false where job_name='recurring';
commit;
