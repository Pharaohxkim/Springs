do $$
declare
  v_roster_def text;
  v_alumni_def text;
begin
  select pg_get_functiondef(p.oid) into v_roster_def
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'people_list_stream_roster';

  if v_roster_def is null
     or v_roster_def not like '%identity_can_access_stream%'
     or v_roster_def not like '%people.student.medical.read%' then
    raise exception 'Stream roster is missing stream-scope or medical-redaction enforcement';
  end if;

  if has_function_privilege(
    'authenticated',
    'public.people_list_stream_roster_scope_base_0039(uuid)',
    'EXECUTE'
  ) then
    raise exception 'Authenticated users can execute the unscoped stream roster function';
  end if;

  select pg_get_functiondef(p.oid) into v_alumni_def
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'people_list_alumni';

  if v_alumni_def is null
     or v_alumni_def not like '%people.student.profile.read%' then
    raise exception 'Alumni listing is missing the profile-read permission check';
  end if;

  if has_function_privilege(
    'authenticated',
    'public.people_list_alumni_profile_base_0039(text,integer,integer,integer)',
    'EXECUTE'
  ) then
    raise exception 'Authenticated users can execute the unwrapped alumni function';
  end if;

  raise notice '✓ verify_role_scope_boundaries: all checks passed';
end $$;
