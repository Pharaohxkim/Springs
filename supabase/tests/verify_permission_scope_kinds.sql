do $$
declare
  v_count int;
begin
  select count(*) into v_count
  from public.permissions
  where (code, scope_kind) in (
    ('attendance.register.read', 'stream'),
    ('attendance.register.open', 'stream'),
    ('attendance.register.save', 'stream'),
    ('attendance.register.submit', 'stream'),
    ('assessment.exam.enter_marks', 'subject'),
    ('assessment.exam.submit_marks', 'subject'),
    ('assessment.exam.review_marks', 'subject'),
    ('teaching.allocation.read', 'stream'),
    ('teaching.timetable.read', 'stream')
  );

  if v_count <> 9 then
    raise exception 'Expected 9 scoped permissions, found %', v_count;
  end if;

  raise notice 'verify_permission_scope_kinds: all checks passed';
end $$;
