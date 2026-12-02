-- 0021_people_scope_filter.sql — Domain 2 v1.1.0 retrofit
-- Adds caller-scope filtering to the four list RPCs.
-- Behaviour is backwards-compatible: admins (broad roles + identity.user.read)
-- see everything. Class teachers see their streams. Guardians and students
-- see their linked rows. Scoped roles with no assignments see no rows.
-- Broad-read permission holders without a scoped role (bursar, staff)
-- continue to see everything.
--
-- RLS is unchanged. Scoping is enforced at the RPC layer. The security
-- boundary remains has_permission(); the experience boundary is scope.

-- =============================================================================
-- 1. people_list_students — scope filter
-- =============================================================================

create or replace function public.people_list_students(
  p_search     text,
  p_stream_id  uuid,
  p_grade_id   uuid,
  p_status     text,
  p_include_exited boolean default false,
  p_limit      int default 50,
  p_offset     int default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor       uuid := auth.uid();
  v_scope       jsonb;
  v_is_admin    boolean;
  v_is_scoped   boolean;
  v_stream_ids  uuid[];
  v_student_ids uuid[];
  v_total       int;
  v_items       jsonb;
begin
  if not public.has_permission(v_actor, 'people.student.read') then
    raise exception 'Missing people.student.read' using errcode = '42501';
  end if;

  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);
  v_is_scoped := coalesce((v_scope->>'is_scoped')::boolean, false);

  select coalesce(array_agg(x::uuid), '{}')
  into v_stream_ids
  from jsonb_array_elements_text(coalesce(v_scope->'stream_ids', '[]'::jsonb)) x;

  select coalesce(array_agg(x::uuid), '{}')
  into v_student_ids
  from jsonb_array_elements_text(coalesce(v_scope->'student_ids', '[]'::jsonb)) x;

  with base as (
    select
      st.id,
      st.admission_number,
      st.full_name,
      st.first_name,
      st.last_name,
      st.date_of_birth,
      public.people_age(st.date_of_birth) as age,
      st.gender,
      st.photo_url,
      st.status,
      st.enrolled_on,
      st.exited_on,
      st.exit_reason,
      st.medical_alert,
      st.current_stream_id,
      str.name as stream_name,
      gr.name  as grade_name,
      st.created_at
    from public.students st
    left join public.academic_streams str on str.id = st.current_stream_id
    left join public.academic_grades gr  on gr.id  = str.grade_id
    where
      (p_search is null or p_search = ''
        or st.full_name ilike '%' || p_search || '%'
        or st.admission_number ilike '%' || p_search || '%')
      and (p_stream_id is null or st.current_stream_id = p_stream_id)
      and (p_grade_id  is null or str.grade_id = p_grade_id)
      and (p_status    is null or p_status = '' or st.status = p_status)
      and (p_include_exited = true or st.status in ('active','suspended'))
      and (
        v_is_admin
        or (cardinality(v_student_ids) > 0 and st.id = any(v_student_ids))
        or (cardinality(v_stream_ids) > 0 and st.current_stream_id = any(v_stream_ids))
        or (
          not v_is_scoped
          and cardinality(v_student_ids) = 0
          and cardinality(v_stream_ids) = 0
        )
      )
  )
  select
    count(*)::int,
    coalesce(jsonb_agg(row_to_json(b.*) order by b.full_name), '[]'::jsonb)
  into v_total, v_items
  from base b;

  return jsonb_build_object(
    'total', v_total,
    'limit', p_limit,
    'offset', p_offset,
    'items', (
      select coalesce(jsonb_agg(elem order by ord), '[]'::jsonb)
      from (
        select value as elem, row_number() over () as ord
        from jsonb_array_elements(v_items)
        offset greatest(p_offset, 0)
        limit greatest(p_limit, 1)
      ) s
    )
  );
end;
$$;

revoke all on function public.people_list_students(text, uuid, uuid, text, boolean, int, int) from public;
grant execute on function public.people_list_students(text, uuid, uuid, text, boolean, int, int) to authenticated;

-- =============================================================================
-- 2. people_list_alumni — scope filter
-- =============================================================================

create or replace function public.people_list_alumni(
  p_search     text default null,
  p_exit_year  int  default null,
  p_limit      int  default 50,
  p_offset     int  default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor       uuid := auth.uid();
  v_scope       jsonb;
  v_is_admin    boolean;
  v_is_scoped   boolean;
  v_stream_ids  uuid[];
  v_student_ids uuid[];
  v_total       int;
  v_items       jsonb;
begin
  if not public.has_permission(v_actor, 'people.student.read') then
    raise exception 'Missing people.student.read' using errcode = '42501';
  end if;

  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);
  v_is_scoped := coalesce((v_scope->>'is_scoped')::boolean, false);

  select coalesce(array_agg(x::uuid), '{}')
  into v_stream_ids
  from jsonb_array_elements_text(coalesce(v_scope->'stream_ids', '[]'::jsonb)) x;

  select coalesce(array_agg(x::uuid), '{}')
  into v_student_ids
  from jsonb_array_elements_text(coalesce(v_scope->'student_ids', '[]'::jsonb)) x;

  with base as (
    select
      st.id, st.admission_number, st.full_name, st.photo_url, st.status,
      st.enrolled_on, st.exited_on, st.exit_reason,
      str.name as last_stream_name,
      gr.name  as last_grade_name
    from public.students st
    left join public.academic_streams str on str.id = st.current_stream_id
    left join public.academic_grades gr  on gr.id  = str.grade_id
    where st.status in ('graduated','transferred','withdrawn','expelled')
      and (p_search is null or p_search = ''
        or st.full_name ilike '%' || p_search || '%'
        or st.admission_number ilike '%' || p_search || '%')
      and (p_exit_year is null or extract(year from st.exited_on)::int = p_exit_year)
      and (
        v_is_admin
        or (cardinality(v_student_ids) > 0 and st.id = any(v_student_ids))
        or (cardinality(v_stream_ids) > 0 and exists (
          select 1 from public.student_stream_history h
          where h.student_id = st.id and h.stream_id = any(v_stream_ids)
        ))
        or (
          not v_is_scoped
          and cardinality(v_student_ids) = 0
          and cardinality(v_stream_ids) = 0
        )
      )
  )
  select
    count(*)::int,
    coalesce(jsonb_agg(row_to_json(b.*) order by b.exited_on desc nulls last), '[]'::jsonb)
  into v_total, v_items
  from base b;

  return jsonb_build_object(
    'total', v_total,
    'limit', p_limit,
    'offset', p_offset,
    'items', (
      select coalesce(jsonb_agg(elem order by ord), '[]'::jsonb)
      from (
        select value as elem, row_number() over () as ord
        from jsonb_array_elements(v_items)
        offset greatest(p_offset, 0)
        limit greatest(p_limit, 1)
      ) s
    )
  );
end;
$$;

revoke all on function public.people_list_alumni(text, int, int, int) from public;
grant execute on function public.people_list_alumni(text, int, int, int) to authenticated;

-- =============================================================================
-- 3. people_list_guardians — scope filter
-- =============================================================================

create or replace function public.people_list_guardians(
  p_search        text default null,
  p_has_students  boolean default null,
  p_limit         int default 50,
  p_offset        int default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor       uuid := auth.uid();
  v_scope       jsonb;
  v_is_admin    boolean;
  v_is_scoped   boolean;
  v_is_self_only boolean;
  v_stream_ids  uuid[];
  v_student_ids uuid[];
  v_total       int;
  v_items       jsonb;
begin
  if not public.has_permission(v_actor, 'people.guardian.read') then
    raise exception 'Missing people.guardian.read' using errcode = '42501';
  end if;

  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);
  v_is_scoped := coalesce((v_scope->>'is_scoped')::boolean, false);
  v_is_self_only := coalesce((v_scope->>'is_self_only')::boolean, false);

  select coalesce(array_agg(x::uuid), '{}')
  into v_stream_ids
  from jsonb_array_elements_text(coalesce(v_scope->'stream_ids', '[]'::jsonb)) x;

  select coalesce(array_agg(x::uuid), '{}')
  into v_student_ids
  from jsonb_array_elements_text(coalesce(v_scope->'student_ids', '[]'::jsonb)) x;

  with base as (
    select
      g.id,
      g.full_name,
      g.primary_phone,
      g.secondary_phone,
      g.email,
      g.relationship_default,
      g.address_city,
      g.created_at,
      (select count(*) from public.student_guardians sg
        where sg.guardian_id = g.id)::int as linked_students_count
    from public.guardians g
    where g.deleted_at is null
      and (p_search is null or p_search = ''
        or g.full_name ilike '%' || p_search || '%'
        or g.primary_phone ilike '%' || p_search || '%'
        or coalesce(g.email,'') ilike '%' || p_search || '%')
      and (
        v_is_admin
        or (cardinality(v_stream_ids) > 0 and exists (
          select 1 from public.student_guardians sg
          join public.students s on s.id = sg.student_id
          where sg.guardian_id = g.id and s.current_stream_id = any(v_stream_ids)
        ))
        or (cardinality(v_student_ids) > 0 and (
          g.profile_id = v_actor
          or exists (
            select 1 from public.student_guardians sg
            where sg.guardian_id = g.id and sg.student_id = any(v_student_ids)
          )
        ))
        or (v_is_self_only and g.profile_id = v_actor)
        or (
          not v_is_scoped
          and cardinality(v_student_ids) = 0
          and cardinality(v_stream_ids) = 0
        )
      )
  )
  select
    count(*)::int,
    coalesce(jsonb_agg(row_to_json(b.*) order by b.full_name), '[]'::jsonb)
  into v_total, v_items
  from base b
  where (p_has_students is null
    or (p_has_students = true and b.linked_students_count > 0)
    or (p_has_students = false and b.linked_students_count = 0));

  return jsonb_build_object(
    'total', v_total,
    'limit', p_limit,
    'offset', p_offset,
    'items', (
      select coalesce(jsonb_agg(elem order by ord), '[]'::jsonb)
      from (
        select value as elem, row_number() over () as ord
        from jsonb_array_elements(v_items)
        offset greatest(p_offset, 0)
        limit greatest(p_limit, 1)
      ) s
    )
  );
end;
$$;

revoke all on function public.people_list_guardians(text, boolean, int, int) from public;
grant execute on function public.people_list_guardians(text, boolean, int, int) to authenticated;

-- =============================================================================
-- 4. people_search_guardians — scope filter
-- =============================================================================

create or replace function public.people_search_guardians(
  p_query text,
  p_limit int default 10
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor       uuid := auth.uid();
  v_scope       jsonb;
  v_is_admin    boolean;
  v_is_scoped   boolean;
  v_is_self_only boolean;
  v_stream_ids  uuid[];
  v_student_ids uuid[];
begin
  if not public.has_permission(v_actor, 'people.guardian.read') then
    raise exception 'Missing people.guardian.read' using errcode = '42501';
  end if;
  if p_query is null or length(trim(p_query)) < 2 then
    return '[]'::jsonb;
  end if;

  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);
  v_is_scoped := coalesce((v_scope->>'is_scoped')::boolean, false);
  v_is_self_only := coalesce((v_scope->>'is_self_only')::boolean, false);

  select coalesce(array_agg(x::uuid), '{}')
  into v_stream_ids
  from jsonb_array_elements_text(coalesce(v_scope->'stream_ids', '[]'::jsonb)) x;

  select coalesce(array_agg(x::uuid), '{}')
  into v_student_ids
  from jsonb_array_elements_text(coalesce(v_scope->'student_ids', '[]'::jsonb)) x;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', g.id,
      'full_name', g.full_name,
      'primary_phone', g.primary_phone,
      'email', g.email,
      'linked_students_count',
        (select count(*) from public.student_guardians sg where sg.guardian_id = g.id)
    ) order by g.full_name)
    from (
      select * from public.guardians g2
      where g2.deleted_at is null
        and (
          g2.full_name ilike '%' || p_query || '%'
          or g2.primary_phone ilike '%' || p_query || '%'
        )
        and (
          v_is_admin
          or (cardinality(v_stream_ids) > 0 and exists (
            select 1 from public.student_guardians sg
            join public.students s on s.id = sg.student_id
            where sg.guardian_id = g2.id and s.current_stream_id = any(v_stream_ids)
          ))
          or (cardinality(v_student_ids) > 0 and exists (
            select 1 from public.student_guardians sg
            where sg.guardian_id = g2.id and sg.student_id = any(v_student_ids)
          ))
          or (v_is_scoped and v_is_self_only and g2.profile_id = v_actor)
          or (
            not v_is_scoped
            and cardinality(v_student_ids) = 0
            and cardinality(v_stream_ids) = 0
          )
        )
      order by g2.full_name
      limit greatest(p_limit, 1)
    ) g
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.people_search_guardians(text, int) from public;
grant execute on function public.people_search_guardians(text, int) to authenticated;