-- READ ONLY transaction as operator; CLI --read-only selects a different restricted role.
begin read only;
select jsonb_build_object('current_user',current_user,'session_user',session_user,
 'role_setting',current_setting('role',true),'transaction_read_only',current_setting('transaction_read_only'),
 'auth_uid_is_null',auth.uid() is null,
 'trusted_session',exists(select 1 from pg_roles where rolname=session_user and (rolsuper or rolname in ('postgres','supabase_admin'))),
 'operator_role',exists(select 1 from pg_roles where rolname=current_user and (rolsuper or rolname='postgres'))
) phase6_operator_context;
commit;
