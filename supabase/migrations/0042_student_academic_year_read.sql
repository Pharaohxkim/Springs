-- Match the Section A student bundle: allow the academic overview but keep
-- student-directory access unavailable until students can be safely scoped.
delete from public.role_permissions rp
using public.roles r
where rp.role_id = r.id
  and r.school_id = public.ssa_school_id()
  and r.code = 'student'
  and rp.permission_code = 'people.student.read';

insert into public.role_permissions (role_id, permission_code)
select r.id, 'academic.year.read'
from public.roles r
where r.school_id = public.ssa_school_id()
  and r.code = 'student'
on conflict do nothing;
