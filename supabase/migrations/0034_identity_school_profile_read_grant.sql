-- Authenticated school-profile reads are constrained by school_profile_read RLS.
grant select on table public.school_profile to authenticated;
