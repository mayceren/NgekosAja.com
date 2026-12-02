-- READ ONLY. Credential values/hashes/tokens are NEVER selected or returned.
-- password_configured is calculated server-side as a boolean only.
select jsonb_build_object('accounts',jsonb_agg(jsonb_build_object(
 'key',target.key,'exists',u.id is not null,'id',u.id,
 'email_confirmed',u.email_confirmed_at is not null,
 'password_configured',coalesce(length(u.encrypted_password)>0,false),
 'not_banned',coalesce(u.banned_until<=now(),true),
 'not_deleted',u.deleted_at is null,
 'profile_exists',p.id is not null,
 'fixture_owned',coalesce(u.raw_app_meta_data->>'development_fixture'='ngekosaja-development-auth-v1',false),
 'roles',(select coalesce(jsonb_agg(role order by role),'[]') from public.user_roles r where r.user_id=u.id)
) order by target.key)) phase5_denial_account_readiness
from (values ('prospect','dev-prospect@ngekosaja.test'),('admin','dev-admin@ngekosaja.test')) target(key,email)
left join auth.users u on u.email=target.email left join public.profiles p on p.id=u.id;
