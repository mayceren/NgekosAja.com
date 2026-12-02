-- READ ONLY. Fixture accounts/resources only; never selects passwords, tokens or personal PII.
select jsonb_build_object(
 'accounts',(select jsonb_agg(jsonb_build_object(
   'key',replace(split_part(u.email,'@',1),'dev-',''),'id',u.id,
   'fixture_owned',u.raw_app_meta_data->>'development_fixture'='ngekosaja-development-auth-v1',
   'run_valid',coalesce(u.raw_app_meta_data->>'development_fixture_run' ~ '^[a-f0-9]{32}$',false),
   'profile_exists',exists(select 1 from public.profiles p where p.id=u.id),
   'roles',(select jsonb_agg(role order by role) from public.user_roles r where r.user_id=u.id)) order by u.email)
   from auth.users u where u.email in ('dev-tenant-a@ngekosaja.test','dev-tenant-b@ngekosaja.test','dev-owner-a@ngekosaja.test','dev-owner-b@ngekosaja.test','dev-prospect@ngekosaja.test','dev-admin@ngekosaja.test')),
 'agreements',(select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'tenant_id',a.tenant_id,'owner_id',p.owner_id,'property_id',p.id,'property_status',p.publication_status,'room_id',r.id,'rent',a.rent,'status',a.status,'start_date',a.start_date,'end_date',a.end_date,
   'invoice_periods',(select coalesce(jsonb_agg(i.period_start order by i.period_start),'[]') from public.invoices i where i.agreement_id=a.id)) order by a.id),'[]')
   from public.rental_agreements a join public.rooms r on r.id=a.room_id join public.properties p on p.id=r.property_id
   where a.tenant_id in (select id from auth.users where email in ('dev-tenant-a@ngekosaja.test','dev-tenant-b@ngekosaja.test'))),
 'prior_e2e_properties',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'status',publication_status)),'[]') from public.properties where name like 'DEVELOPMENT E2E PHASE5%'),
 'counts',jsonb_build_object('auth_users',(select count(*) from auth.users),'profiles',(select count(*) from public.profiles),'invoices',(select count(*) from public.invoices),'transactions',(select count(*) from public.transactions),'attempts',(select count(*) from public.payment_attempts),'campaigns',(select count(*) from public.boost_campaigns),'storage_objects',(select count(*) from storage.objects)),
 'buckets',(select jsonb_agg(jsonb_build_object('id',id,'public',public,'limit',file_size_limit) order by id) from storage.buckets),
 'storage_policy_count',(select count(*) from pg_policies where schemaname='storage' and tablename='objects')
) phase5_e2e_inventory;
