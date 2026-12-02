-- 0023_permission_scope_kinds.sql
-- Keep persisted permission metadata aligned with the frontend catalog.
-- The original permission seed is already applied in existing environments.

update public.permissions as p
set scope_kind = expected.scope_kind
from (
  values
    ('attendance.register.read', 'stream'),
    ('attendance.register.open', 'stream'),
    ('attendance.register.save', 'stream'),
    ('attendance.register.submit', 'stream'),
    ('assessment.exam.enter_marks', 'subject'),
    ('assessment.exam.submit_marks', 'subject'),
    ('assessment.exam.review_marks', 'subject'),
    ('teaching.allocation.read', 'stream'),
    ('teaching.timetable.read', 'stream')
) as expected(code, scope_kind)
where p.code = expected.code
  and p.scope_kind is distinct from expected.scope_kind;

do $$
begin
  if exists (
    select 1
    from (
      values
        ('attendance.register.read', 'stream'),
        ('attendance.register.open', 'stream'),
        ('attendance.register.save', 'stream'),
        ('attendance.register.submit', 'stream'),
        ('assessment.exam.enter_marks', 'subject'),
        ('assessment.exam.submit_marks', 'subject'),
        ('assessment.exam.review_marks', 'subject'),
        ('teaching.allocation.read', 'stream'),
        ('teaching.timetable.read', 'stream')
    ) as expected(code, scope_kind)
    left join public.permissions p on p.code = expected.code
    where p.code is null
      or p.scope_kind is distinct from expected.scope_kind
  ) then
    raise exception 'Permission scope metadata does not match the catalog';
  end if;
end;
$$;
