-- User preferences are self-scoped by RLS; authenticated users need table
-- privileges for the profile settings page to read and update their own row.
grant select, insert, update on table public.user_preferences to authenticated;
