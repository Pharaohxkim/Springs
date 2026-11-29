do $$
declare
  v_count int;
begin
  -- Columns added
  if not exists (select 1 from information_schema.columns
    where table_schema='public' and table_name='import_batches' and column_name='file_path') then
    raise exception 'import_batches.file_path missing';
  end if;
  if not exists (select 1 from information_schema.columns
    where table_schema='public' and table_name='import_batches' and column_name='file_bytes') then
    raise exception 'import_batches.file_bytes missing';
  end if;

  -- Status allows 'running'
  if not exists (
    select 1 from pg_constraint
    where conname = 'import_batches_status_check'
      and pg_get_constraintdef(oid) like '%running%'
  ) then
    raise exception 'import_batches_status_check does not allow running';
  end if;

  -- Bucket
  if not exists (select 1 from storage.buckets where id = 'suzzie-springs-imports') then
    raise exception 'storage bucket suzzie-springs-imports missing';
  end if;

  -- RPC
  select count(*) into v_count from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'people_import_student_row';
  if v_count < 1 then
    raise exception 'people_import_student_row missing';
  end if;

  raise notice '✓ verify_imports_wiring: all checks passed';
end $$;