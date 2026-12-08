-- Keep audit and system-health access limited to the Principal and Super Admin roles.
delete from public.role_permissions rp
using public.roles r
where rp.role_id = r.id
  and r.school_id = public.ssa_school_id()
  and r.code = 'deputy'
  and rp.permission_code in ('identity.audit.read', 'foundation.health.read');
