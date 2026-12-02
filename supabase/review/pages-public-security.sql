-- Metadata and aggregate counts only. No identities, passwords or business writes.
select jsonb_build_object(
 'published_development_properties',(select count(*) from public.properties p join auth.users u on u.id=p.owner_id where p.publication_status='published' and u.raw_app_meta_data->>'development_fixture'='ngekosaja-development-auth-v1'),
 'storage_buckets',(select jsonb_agg(jsonb_build_object('id',id,'public',public,'file_size_limit',file_size_limit,'allowed_mime_types',allowed_mime_types) order by id) from storage.buckets),
 'storage_policies',(select jsonb_agg(jsonb_build_object('name',policyname,'command',cmd,'roles',roles,'predicate_hash',md5(coalesce(qual,'')||coalesce(with_check,''))) order by policyname) from pg_policies where schemaname='storage' and tablename='objects'),
 'signup_trigger_enabled',(select count(*)=1 from pg_trigger t where t.tgrelid='auth.users'::regclass and t.tgname='on_auth_user_created' and t.tgenabled='O'),
 'signup_prospect_default',(select position('values(new.id,''prospect'')' in p.prosrc)>0 from pg_proc p where p.oid='private.handle_auth_user()'::regprocedure),
 'signup_function_hash',(select md5(pg_get_functiondef('private.handle_auth_user()'::regprocedure))),
 'browser_role_elevation',has_function_privilege('authenticated','public.server_grant_role(uuid,text)','EXECUTE'),
 'anonymous_role_elevation',has_function_privilege('anon','public.server_grant_role(uuid,text)','EXECUTE'),
 'payment_writers',(select jsonb_agg(jsonb_build_object('name',p.proname,'anonymous',has_function_privilege('anon',p.oid,'EXECUTE'),'authenticated',has_function_privilege('authenticated',p.oid,'EXECUTE')) order by p.proname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('server_simulate_payment','server_record_rent_payment','server_record_boost')),
 'role_policies',(select jsonb_agg(jsonb_build_object('name',policyname,'command',cmd,'roles',roles,'predicate_hash',md5(coalesce(qual,'')||coalesce(with_check,''))) order by policyname) from pg_policies where schemaname='public' and tablename='user_roles')
) pages_public_security;
