-- Stage B1 SELECT only. Fixture IDs only; non-development invoice identity is redacted.
with clock as (select (now() at time zone 'Asia/Jakarta')::date d),
dev as (select id,replace(split_part(email,'@',1),'dev-','') key,
 raw_app_meta_data->>'development_fixture'='ngekosaja-development-auth-v1' fixture_owned,
 coalesce(raw_app_meta_data->>'development_fixture_run' ~ '^[a-f0-9]{32}$',false) run_valid,
 email_confirmed_at is not null confirmed, deleted_at is null not_deleted,
 banned_until is null or banned_until<now() not_banned
 from auth.users where email in ('dev-tenant-a@ngekosaja.test','dev-tenant-b@ngekosaja.test','dev-owner-a@ngekosaja.test','dev-owner-b@ngekosaja.test','dev-admin@ngekosaja.test','dev-prospect@ngekosaja.test')),
scoped_invoices as (select i.*,ag.tenant_id,p.owner_id,dt.key tenant_key,do_.key owner_key,
 coalesce(dt.fixture_owned and dt.run_valid and do_.fixture_owned and do_.run_valid,false) fixture_owned,
 i.status='pending' and i.due_date<=clock.d+3 and not exists(
 select 1 from public.notifications n where n.user_id=ag.tenant_id and
 (n.dedupe_key='reminder:'||i.id||':'||case when i.due_date<clock.d then 'overdue' when i.due_date=clock.d then 'due_today' else 'h3' end
 or n.invoice_id=i.id and n.dedupe_key like 'manual:'||i.id||':%' and case when i.due_date<clock.d then (n.created_at at time zone 'Asia/Jakarta')::date>i.due_date when i.due_date=clock.d then (n.created_at at time zone 'Asia/Jakarta')::date=i.due_date else (n.created_at at time zone 'Asia/Jakarta')::date between i.due_date-3 and i.due_date-1 end)) reminder_candidate
 from public.invoices i join public.rental_agreements ag on ag.id=i.agreement_id join public.rooms r on r.id=ag.room_id join public.properties p on p.id=r.property_id
 cross join clock left join dev dt on dt.id=ag.tenant_id left join dev do_ on do_.id=p.owner_id)
select jsonb_build_object(
 'business_date',(select d from clock),
 'accounts',(select jsonb_agg(to_jsonb(d)||jsonb_build_object('profile_exists',exists(select 1 from public.profiles p where p.id=d.id),'roles',(select jsonb_agg(role order by role) from public.user_roles where user_id=d.id)) order by key) from dev d),
 'agreements',(select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'tenant_key',dt.key,'owner_key',do_.key,'property_id',p.id,'property_name',p.name,'publication_status',p.publication_status,'room_id',r.id,'room_number',r.number,'status',a.status,'start_date',a.start_date,'end_date',a.end_date,'rent',a.rent,'payment_day',a.payment_day,
 'invoice_periods',(select coalesce(jsonb_agg(i.period_start order by i.period_start),'[]') from public.invoices i where i.agreement_id=a.id),
 'recurring_schedule',(select to_jsonb(s) from public.recurring_invoices s where s.agreement_id=a.id)) order by a.id),'[]')
 from public.rental_agreements a join dev dt on dt.id=a.tenant_id join public.rooms r on r.id=a.room_id join public.properties p on p.id=r.property_id left join dev do_ on do_.id=p.owner_id),
 'invoices',(select coalesce(jsonb_agg(jsonb_build_object('id',case when fixture_owned then id end,'non_development_ref',case when not fixture_owned then md5(id::text) end,'fixture_owned',fixture_owned,'tenant_key',coalesce(tenant_key,'non-development'),'owner_key',coalesce(owner_key,'non-development'),'agreement_id',case when fixture_owned then agreement_id end,'period_start',period_start,'due_date',due_date,'amount',case when fixture_owned then amount end,'status',status,'reminder_candidate',reminder_candidate) order by period_start,id),'[]') from scoped_invoices where fixture_owned or reminder_candidate),
 'outside_fixture_reminder_candidates',(select count(*) from scoped_invoices where reminder_candidate and not fixture_owned),
 'counts',jsonb_build_object('auth_users',(select count(*) from auth.users),'profiles',(select count(*) from public.profiles),'agreements',(select count(*) from public.rental_agreements),'schedules',(select count(*) from public.recurring_invoices),'invoices',(select count(*) from public.invoices),'notifications',(select count(*) from public.notifications),'complaints',(select count(*) from public.complaints),'transactions',(select count(*) from public.transactions),'payment_attempts',(select count(*) from public.payment_attempts),'storage_objects',(select count(*) from storage.objects)),
 'prior_phase5_properties',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'owner_key',d.key,'name',p.name,'status',p.publication_status,'image_count',(select count(*) from public.property_images pi where pi.property_id=p.id)) order by p.id),'[]') from public.properties p join dev d on d.id=p.owner_id where p.name like 'DEVELOPMENT E2E PHASE5%'),
 'publication',(select jsonb_agg(tablename order by tablename) from pg_publication_tables where pubname='supabase_realtime'),
 'storage_buckets',(select jsonb_agg(jsonb_build_object('id',id,'public',public,'limit',file_size_limit) order by id) from storage.buckets),
 'storage_policies',(select jsonb_agg(jsonb_build_object('name',policyname,'command',cmd) order by policyname) from pg_policies where schemaname='storage' and tablename='objects')
) phase6_stage_b_inventory;
