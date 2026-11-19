do $$
declare
  v_count int;
begin
  foreach v_count in array array[1] loop
    exit when true;
  end loop;

  -- Tables
  foreach v_count in array array[1] loop
    exit when true;
  end loop;

  if not exists (select 1 from information_schema.tables
                 where table_schema = 'public' and table_name = 'foundation_branding') then
    raise exception 'foundation_branding missing';
  end if;
  if not exists (select 1 from information_schema.tables
                 where table_schema = 'public' and table_name = 'jobs') then
    raise exception 'jobs missing';
  end if;
  if not exists (select 1 from information_schema.tables
                 where table_schema = 'public' and table_name = 'document_exports') then
    raise exception 'document_exports missing';
  end if;
  if not exists (select 1 from information_schema.tables
                 where table_schema = 'public' and table_name = 'import_batches') then
    raise exception 'import_batches missing';
  end if;

  -- Singleton branding row
  select count(*) into v_count from public.foundation_branding;
  if v_count != 1 then
    raise exception 'foundation_branding must have exactly 1 row, found %', v_count;
  end if;

  -- RLS enabled
  select count(*) into v_count from pg_tables
  where schemaname = 'public'
    and tablename in ('foundation_branding','jobs','document_exports','import_batches')
    and rowsecurity = true;
  if v_count != 4 then
    raise exception 'RLS missing on document tables (%/4)', v_count;
  end if;

  -- Bucket exists
  if not exists (select 1 from storage.buckets where id = 'suzzie-springs-documents') then
    raise exception 'storage bucket missing';
  end if;

  -- Realtime
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime'
                   and schemaname = 'public' and tablename = 'jobs') then
    raise exception 'jobs not in realtime publication';
  end if;

  -- RPCs granted
  select count(*) into v_count
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in ('update_branding', 'submit_job', 'cancel_job')
    and has_function_privilege('authenticated', p.oid, 'execute');
  if v_count != 3 then
    raise exception 'Expected 3 document RPCs granted, found %', v_count;
  end if;

  raise notice '✓ verify_document_foundation: all checks passed';
end $$;