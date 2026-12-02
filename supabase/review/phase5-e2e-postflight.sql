-- READ ONLY, approved QA marker only. No credentials or unrelated personal records.
select jsonb_build_object(
 'invoices',(select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'agreement_id',i.agreement_id,'period',i.period_start,'status',i.status,'amount',i.amount,'admin_fee',i.admin_fee,
   'successful_transactions',(select count(*) from public.transactions t where t.invoice_id=i.id and t.status='succeeded'),
   'successful_attempts',(select count(*) from public.payment_attempts a where a.invoice_id=i.id and a.status='succeeded'),
   'simulation_only',not exists(select 1 from public.transactions t where t.invoice_id=i.id and not t.is_simulation)) order by i.id),'[]')
   from public.invoices i where i.notes like 'DEVELOPMENT E2E PHASE5%'),
 'properties',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'owner_id',p.owner_id,'name',p.name,'publication_status',p.publication_status,
   'images',(select count(*) from public.property_images m where m.property_id=p.id),
   'successful_boost_transactions',(select count(*) from public.transactions t where t.property_id=p.id and t.kind='boost' and t.status='succeeded'),
   'successful_boost_attempts',(select count(*) from public.payment_attempts a where a.property_id=p.id and a.kind='boost' and a.status='succeeded'),
   'campaigns',(select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'transaction_id',b.transaction_id,'days',b.end_date-b.start_date,'active',b.start_date<=(now() at time zone 'Asia/Jakarta')::date and b.end_date>(now() at time zone 'Asia/Jakarta')::date)),'[]') from public.boost_campaigns b where b.property_id=p.id)) order by p.id),'[]')
   from public.properties p where p.name like 'DEVELOPMENT E2E PHASE5%'),
 'counts',jsonb_build_object('auth_users',(select count(*) from auth.users),'profiles',(select count(*) from public.profiles),'invoices',(select count(*) from public.invoices),'transactions',(select count(*) from public.transactions),'attempts',(select count(*) from public.payment_attempts),'campaigns',(select count(*) from public.boost_campaigns),'storage_objects',(select count(*) from storage.objects)),
 'duplicate_successful_invoices',(select count(*) from (select invoice_id from public.transactions where kind='rent' and status='succeeded' group by invoice_id having count(*)>1) x)
) phase5_e2e_postflight;
