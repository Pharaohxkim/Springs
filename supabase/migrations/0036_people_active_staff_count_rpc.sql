create or replace function public.people_count_active_staff()
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_total integer;
begin
  if v_actor is null or not public.has_permission(v_actor, 'people.staff.read') then
    raise exception 'Missing people.staff.read' using errcode = '42501';
  end if;

  select count(*)::integer
    into v_total
    from public.staff_records
   where school_id = public.ssa_school_id()
     and is_active;

  return v_total;
end;
$$;

revoke all on function public.people_count_active_staff() from public;
grant execute on function public.people_count_active_staff() to authenticated;

notify pgrst, 'reload schema';
