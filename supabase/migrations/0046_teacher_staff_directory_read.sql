insert into public.role_permissions (role_id, permission_code)
select r.id, 'people.staff.read'
from public.roles r
where r.school_id = public.ssa_school_id()
  and r.code in ('class_teacher', 'subject_teacher')
on conflict do nothing;
