-- The readiness check only reads the singleton key; RLS still gates the row.
grant select (id)
  on table public.people_settings to authenticated;

notify pgrst, 'reload schema';
