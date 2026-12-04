-- The People overview counts active staff under the existing staff_read RLS policy.
grant select (id, is_active) on table public.staff_records to authenticated;
