-- verify_<domain>.sql — Run after all migrations apply.
-- Every check raises on failure. A silent pass means the domain is intact.

do $$
declare
  v_count int;
begin
  -- Example: all tables present
  -- select count(*) into v_count from information_schema.tables
  --   where table_schema = 'public' and table_name like '<domain>_%';
  -- if v_count < <N> then
  --   raise exception 'Expected <N> <domain> tables, got %', v_count;
  -- end if;

  -- Example: RLS enabled on every domain table
  -- for <each> table in <list> loop ... end loop;

  -- Example: functional invariants
  -- if not public.is_<domain>_<check>(...) then
  --   raise exception '<domain> invariant failed: <description>';
  -- end if;

  raise notice '✓ verify_<domain>: all checks passed';
end $$;