do $$
declare
  v_count int;
  v_uniq int;
begin
  if to_regclass('public.teaching_allocations') is null then
    raise exception 'teaching_allocations missing';
  end if;
  if to_regclass('public.teaching_substitutes') is null then
    raise exception 'teaching_substitutes missing';
  end if;

  select count(*) into v_count
  from public.permissions
  where code = 'teaching.allocation.read' and scope_kind = 'stream';
  if v_count <> 1 then
    raise exception 'teaching.allocation.read must be stream-scoped';
  end if;

  for v_count in
    select count(*) from pg_tables
    where schemaname = 'public'
      and tablename in ('teaching_allocations','teaching_substitutes')
      and rowsecurity = true
  loop
    if v_count < 2 then
      raise exception 'RLS missing on allocation tables';
    end if;
  end loop;

  select count(*) into v_uniq from pg_indexes
  where schemaname = 'public' and tablename = 'teaching_allocations'
    and indexname = 'teaching_alloc_active_uniq';
  if v_uniq <> 1 then
    raise exception 'teaching_alloc_active_uniq missing';
  end if;

  select count(*) into v_count from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'teaching_is_eligible_teacher',
      'teaching_list_eligible_teachers',
      'teaching_list_allocations',
      'ta_stream_allowed',
      'teaching_get_stream_allocation_summary',
      'teaching_get_teacher_allocations',
      'teaching_get_allocation',
      'teaching_create_allocation',
      'teaching_update_allocation',
      'teaching_set_allocation_active',
      'teaching_bulk_allocate',
      'teaching_clone_allocations'
    );
  if v_count < 12 then
    raise exception 'Expected 12 allocation RPCs, found %', v_count;
  end if;

  raise notice '✓ verify_teaching_allocations: all checks passed';
end $$;