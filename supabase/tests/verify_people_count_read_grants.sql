do $$
begin
  if not has_column_privilege('authenticated', 'public.students', 'id', 'select')
    or not has_column_privilege('authenticated', 'public.students', 'status', 'select')
    or not has_column_privilege('authenticated', 'public.students', 'medical_alert', 'select') then
    raise exception 'Authenticated users are missing student count column grants';
  end if;

  if not has_column_privilege('authenticated', 'public.guardians', 'id', 'select')
    or not has_column_privilege('authenticated', 'public.guardians', 'deleted_at', 'select') then
    raise exception 'Authenticated users are missing guardian count column grants';
  end if;

  if not has_column_privilege('authenticated', 'public.staff_records', 'id', 'select')
    or not has_column_privilege('authenticated', 'public.staff_records', 'is_active', 'select') then
    raise exception 'Authenticated users are missing staff count column grants';
  end if;

  if not has_function_privilege(
    'authenticated', 'public.people_count_active_staff()', 'execute'
  ) then
    raise exception 'Authenticated users are missing active staff count RPC grant';
  end if;

  if not has_column_privilege('authenticated', 'public.people_settings', 'id', 'select') then
    raise exception 'Authenticated users are missing people settings readiness grant';
  end if;

  raise notice '✓ verify_people_count_read_grants: all checks passed';
end $$;
