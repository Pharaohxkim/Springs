-- Dashboard counts need only these fields; row access remains controlled by RLS.
grant select (id, status, medical_alert)
  on table public.students to authenticated;

grant select (id, deleted_at)
  on table public.guardians to authenticated;

notify pgrst, 'reload schema';
