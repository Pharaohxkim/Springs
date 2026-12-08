Complete role-by-role screen inventory + update opportunities

Read this as the testing script. Section A is what each role should see. Section B is what needs fixing/improving before Domain 4 opens.
Section A — Screen inventory per role

Every route was traced against the seeded permission bundle. If a role doesn't appear in a page's access list, navigating there triggers 403 or an empty state.
Global shell

Home — / (no permission, always accessible)

Every user sees a greeting ("Good morning, Sarah"), a subtitle showing their role labels, then:

    Primary section — role-tailored (detailed per role below)

    Quick links grid — from registered home widgets (People, Academic, Identity, Teaching widgets — filtered by permission)

Role	Primary section shown	Widgets shown
super_admin, principal, deputy	Teaching Admin Overview + People Admin Overview (People shows on all admin home pages — from Domain 2 register.ts)	All 4+ widgets
class_teacher (with allocations)	Subject Teacher Overview + Class Teacher Overview (stacked)	Academic, People
class_teacher (no allocations)	Class Teacher Overview	Academic, People
subject_teacher	Subject Teacher Overview	Academic, People
student	Student Home (Today's timetable)	Academic
guardian	Guardian Home (Today for each child)	Academic
bursar, staff	No primary section	Academic only

Settings — /settings/:section — always accessible, shows registered sections gated by permission.

Health — /admin/health — needs foundation.health.read. Only super_admin and principal have it.
Domain 0 — Identity
/identity/users

Access: identity.user.read
Roles that see it: super_admin, principal, deputy, class_teacher, subject_teacher, staff, bursar

What's shown: Split-view with full student list on left (no scope limit for these roles), preview on right.

    super_admin / principal: all columns, "Invite user" button, Disable/Enable on rows (principal only, super_admin always), impersonate preview on detail

    deputy: full read, no invite/disable buttons

    class_teacher, subject_teacher, staff: read-only view (no edit buttons)

    bursar: read-only view

Hidden: No <RoleNote> — the user list is not scoped by Phase N (only People lists are scoped).
/identity/users/invite

Access: identity.user.create
Roles: super_admin, principal
/identity/users/:id

Access: identity.user.read
Roles: everyone above

What's shown:

    Roles section — view list with sub_role badges

        Can remove/add roles: super_admin, principal (identity.role.manage)

        Read-only: deputy, class_teacher, subject_teacher, bursar, staff

    Direct permission overrides — view grants/revokes

        Can grant/revoke: super_admin only (needs identity.permission.grant + .revoke; principal lacks these per its bundle)

    Effective permissions panel (collapsible) — identity.permission.read required; all above roles have it

    Teaching schedule slot — renders if the user is a teaching staff (via teaching_profile_is_teaching); visible to all above

    Weekly schedule slot — renders if user has a published timetable

/identity/roles

Access: identity.role.read
Roles: super_admin, principal, deputy, class_teacher, subject_teacher, staff, bursar
/identity/roles/:id

Access: identity.role.read.
Edit controls: identity.role.manage — super_admin + principal
/identity/permissions

Access: identity.permission.read
Roles: super_admin, principal, deputy

Hidden: class_teacher, subject_teacher, staff, bursar lack this permission → 403.
/identity/audit

Access: identity.audit.read
Roles: super_admin, principal
/identity/school-profile

Access: identity.school_profile.read
Roles: super_admin, principal, deputy
Edit controls: identity.school_profile.manage — super_admin + principal
Domain 1 — Academic
/academic (overview)

Access: academic.year.read
Roles: super_admin, principal, deputy, class_teacher, subject_teacher, guardian, student, staff, bursar

What's shown: Setup checklist (if incomplete), 3 stat cards (years / active streams / grades active), links to sub-pages.
/academic/years and /academic/years/:id

Access: academic.year.read.
Edit controls: academic.year.manage — super_admin, principal, deputy

Deputy can manage years in addition to principal. Class teachers, guardians, etc. see read-only.
/academic/terms/:id

Access: academic.term.read.
Close/Reopen controls: academic.term.close — super_admin, principal
Set current: academic.term.manage — super_admin, principal, deputy
Deputy sees close/reopen buttons hidden — has manage but not close.
/academic/grades

Access: academic.grade.read — almost everyone.
Toggle active: academic.stream.manage — super_admin, principal, deputy
/academic/streams and /academic/streams/:id

Access: academic.stream.read.
Create/Edit: academic.stream.manage — super_admin, principal, deputy

What's shown on /academic/streams/:id for every role that can access:

    Base stream info (name, grade, year, capacity, class teacher)

    Students section (Domain 2 roster slot) — requires people.student.read

    Teaching team section (Domain 3.2 slot) — requires teaching.allocation.read

    Weekly timetable section (Domain 3.3 slot) — requires teaching.timetable.read

⚠ Guardian sees the base stream info BUT the Students section leaks all enrolled students. The people_list_stream_roster RPC only checks people.student.read — it doesn't scope. Guardian has that permission → sees all 40 students of the stream, not just their own child. This is a gap. (Flagged in Section C.)
/academic/calendar

Access: academic.calendar.read.
Manage: academic.calendar.manage — super_admin, principal, deputy
/academic/event-types

Access: academic.calendar.read.
Manage: academic.calendar.manage — super_admin, principal, deputy
Domain 2 — People
/people (home)

Access: people.student.read
Roles: super_admin, principal, deputy, class_teacher, subject_teacher, staff, guardian, bursar

What's shown: 5 cards (Active students, Guardians, Staff, Alumni, Promotions).

⚠ Card counts leak global totals to scoped roles. The PeopleHomeWidget and admin overview run direct Supabase select count — RLS returns ALL students because RLS is permission-global, not scope-aware. A guardian viewing /people sees "246 active students" — the whole school. This is a gap. (Flagged in Section C.)
/people/students

Access: people.student.read

What's shown (as super_admin/principal/deputy/bursar):

    Split-view with all students

    Full filters, search, status, grade, stream

    Bulk actions: transfer, change status, export

    Row click → preview on right (desktop) or navigate (mobile)

    Import button, New student button

What's shown (as class_teacher/subject_teacher):

    Same page, scoped to their streams via <RoleNote> ("Showing students in your streams")

    No import button (no people.student.import)

    No bulk transfer (no people.student.transfer_stream)

    No bulk status change (no people.student.change_status)

    New student button hidden (no people.student.create)

    Can click a student → detail page (read-only)

What's shown (as guardian):

    Same page, scoped to linked children via <RoleNote> ("Showing the students you are linked to")

    Same feature hiding as teachers

What's shown (as student):

    403 — students lack people.student.read

/people/students/new

Access: people.student.create
Roles: super_admin, principal

Deputy, bursar, teachers don't see this route — 403 on direct navigation.
/people/students/:id

Access: people.student.read.

What's shown for admins (super_admin, principal, deputy, bursar):

    Full detail with all tabs: Overview, Guardians, History

    Edit / Print ID / Transfer / Change status buttons — conditional on permission

    Medical notes visible (medical.read)

    Siblings section

    Timetable section (Domain 3.3 slot)

    Guardians tab: view, link new, unlink, change flags

What's shown for class_teacher:

    Same view

    Edit button hidden (no people.student.update)

    Transfer button hidden (no people.student.transfer_stream)

    Change status hidden (no people.student.change_status)

    Print ID visible (has foundation.document.print)

    Medical notes visible (has people.student.medical.read)

    Guardians tab read-only (no people.guardian.link)

What's shown for subject_teacher:

    Same but medical notes hidden (no people.student.medical.read) — shows "notes hidden"

    Print ID hidden (no foundation.document.print)

What's shown for guardian:

    Base RPC allows viewing (has people.student.read) but scope isn't enforced server-side — guardian CAN view ANY student by ID if they know it. ⚠ Gap.

    Medical notes hidden

    Guardians tab visible — clicking a guardian → 403 (guardian lacks people.guardian.read for the guardian detail route) ⚠ Gap.

    Timetable slot hidden (no teaching.timetable.read) ⚠ Gap.

/people/students/:id/edit

Access: people.student.update — super_admin, principal
/people/students/:id/id-card

Access: people.student.read. Client-side print page. Visible to any role that can view student detail.
/people/students/import

Access: people.student.import — super_admin, principal.
/people/guardians

Access: people.guardian.read

Roles that see it: super_admin, principal, deputy, class_teacher.
Bursar does NOT — bursar has create and update but no read. ⚠ Gap.
Guardian does NOT — even to view own record. ⚠ Gap.

What's shown (as super_admin/principal):

    Split-view with all guardians

    Full control: Link guardian (from student detail), Create new, Edit, Unlink

What's shown (as class_teacher):

    Scoped to guardians of their streams' students

    Read-only

/people/guardians/new

Access: people.guardian.create — super_admin, principal, deputy, bursar.
/people/guardians/:id

Access: people.guardian.read — super_admin, principal, deputy, class_teacher.
Edit: people.guardian.update — super_admin, principal, deputy, bursar.

Guardian can't access even their own record. ⚠ Gap.
/people/guardians/:id/edit

Access: people.guardian.update.
/people/staff

Access: people.staff.read

Roles: super_admin, principal, deputy, bursar, class_teacher, subject_teacher, staff

What's shown (as super_admin/principal):

    Split view of all staff, full filters

    New staff button, Edit inline, Deactivate

What's shown (as deputy/bursar/class_teacher/subject_teacher/staff):

    Read-only list

    Click through to staff detail

/people/staff/new

Access: people.staff.create — super_admin, principal
/people/staff/:id

Access: people.staff.read.
What's shown:

    Full employment, roles, statutory IDs, personal, quals, notes

    Teaching schedule section (Domain 3.2 slot) — requires teaching.allocation.read

    Weekly schedule section (Domain 3.3 slot) — requires teaching.timetable.read

    Edit button (needs people.staff.update)

    Deactivate/Reactivate button (needs people.staff.deactivate — only super_admin, principal)

    View user account link (needs identity.user.read to actually load destination)

/people/staff/:id/edit

Access: people.staff.update — super_admin, principal.
/people/alumni

Access: people.student.read. Same scoping as students list — teachers see their streams' alumni, guardians see their children's alumni, admins see all.
/people/promotions

Access: academic.promotion.plan — super_admin, principal, deputy.

What's shown: 4-step wizard (Years, Assign, Review, Execute).
Domain 3 — Teaching
/teaching/subjects

Access: teaching.subject.read
Roles: super_admin, principal, deputy, class_teacher, subject_teacher, staff

What's shown (as super_admin/principal — teaching.subject.update):

    Full admin list: code, name, color, type, grades count, status, deactivate action

    "Grade matrix" button (goes to /teaching/subjects/matrix)

    "New subject" button

What's shown (as deputy, class_teacher, subject_teacher, staff):

    Dispatched to SubjectCatalogPage — card grid, read-only

    Search, filter by grade

    No "New subject" or "Grade matrix" button

Bursar and guardian → 403
/teaching/subjects/matrix

Access: teaching.subject.update — super_admin, principal.

Deputy doesn't have update → 403.
/teaching/subjects/:id

Access: teaching.subject.update — super_admin, principal.
/teaching/allocations

Access: teaching.allocation.read
Roles: super_admin, principal, deputy, class_teacher, subject_teacher, staff, guardian? No. Let me confirm — guardian doesn't have teaching.allocation.read. So not guardians/students.

What's shown (as super_admin/principal — teaching.allocation.manage):

    Split-view: by stream or by teacher

    Full filters (year, grade, teacher, subject)

    Inline teacher picker on each row

    Inline periods editor

    Clone from year button

    View detail drawer

    Open stream editor, open teacher view

What's shown (as deputy):

    Same list, but no inline editing, no clone button

    "Allocations saved" — admin-only

    ⚠ Deputy can create substitutes from allocation detail drawer — the drawer has an "Assign substitute" button gated by teaching.allocation.substitute. Deputy HAS that permission. So deputy can access this flow. This is intentional.

What's shown (as class_teacher, subject_teacher, staff):

    Dispatched to MyAllocationsPage — read-only view of their own allocations

    Summary cards, grouped by stream

    No filters, no editing

Guardian, student, bursar → 403 (no teaching.allocation.read).
/teaching/allocations/stream/:id

Access: teaching.allocation.read + scope check.
Editable by: teaching.allocation.manage — super_admin, principal.

What's shown (as super_admin/principal):

    Full stream editor: all curriculum subjects, inline teacher pickers, periods inputs

    Bulk allocate button

    Stat cards: total, assigned, unassigned, periods target vs actual

    Full control

What's shown (as deputy, class_teacher, subject_teacher, staff):

    Same page, read-only (no pickers, no bulk allocate)

    Can view allocations for streams they're scoped to

Guardian, student, bursar → 403
/teaching/allocations/teacher/:id

Access: teaching.workload.read_all — super_admin, principal, deputy.

Deputy HAS this — can view any teacher's allocations.
/teaching/workload

Access: teaching.workload.read_all — super_admin, principal, deputy.

What's shown: Summary cards (teachers, total periods, over/under-loaded), sortable table, search, flagged-only filter.
/teaching/substitutes

Access: teaching.allocation.substitute — super_admin, principal, deputy.

Deputy's primary write area. Read, filter by active/upcoming/past.
/teaching/timetable (landing)

Access: teaching.timetable.read — super_admin, principal, deputy, class_teacher, subject_teacher, staff, student.
Guardian does NOT ⚠ Gap.

What's shown (as super_admin/principal):

    Stat cards (published / draft only / stale / not started)

    Stream list with click-through to editor

What's shown (as deputy, class_teacher, subject_teacher, staff, student):

    Same landing page — read-only list, click-through to read-only views

/teaching/timetable/templates and /teaching/timetable/templates/:id

Access: teaching.timetable.read.
Edit controls: teaching.timetable.amend — super_admin, principal.

Deputy can view but not edit.
/teaching/timetable/rooms

Access: teaching.timetable.read.
Manage: teaching.timetable.amend — super_admin, principal.
/teaching/timetable/stream/:id

Access: teaching.timetable.read. Dispatches on teaching.timetable.amend.

What's shown (as super_admin/principal — canAmend = true):

    Full admin editor: grid, generate, publish, clear, amend, stream settings

    Toolbar visible

    Cell clicks editable

What's shown (as deputy, class_teacher, subject_teacher, staff, student — canAmend = false):

    Dispatched to StreamTimetableViewPage — read-only grid, version badge, history toggle

    No toolbar

    Cell clicks disabled

/teaching/timetable/view/:id

Access: teaching.timetable.read + scope check.

What's shown: Read-only published timetable view. Works for anyone with scope (their streams, or their children's stream — if guardian had the permission).

⚠ Guardian can't access (no teaching.timetable.read).
/teaching/timetable/me

Access: teaching.timetable.read.

What's shown (as class_teacher, subject_teacher):

    Their personal weekly grid

    Substitutions marked with badges

    Week navigation

What's shown (as admin — super_admin/principal/deputy):

    Empty state "No scheduled classes this week" (admins don't teach usually)

    OR their own teaching week if they have allocations

What's shown (as staff):

    Empty state (staff don't teach)

/teaching/timetable/teacher/:id

Access: teaching.workload.read_all — super_admin, principal, deputy.
Home primary section walkthrough (per role)

This is worth verifying in isolation because it's the fastest way to spot role-mapping bugs.
As super_admin / principal

    Greeting "Good morning, [Name]"

    Subtitle "Super Administrator" / "Principal"

    Teaching Admin Overview panel — 6 quick actions (Subjects, Grade matrix, Allocations, Workload, Substitutes, Timetable) with live counts

    People Admin Overview panel — 4 cards (Students, Guardians, Staff, Alumni)

    Widget grid — Academic widget, People widget, Identity widget

As deputy

    Same greeting

    Subtitle "Deputy Principal"

    Teaching Admin Overview — but with reduced action set? ⚠ Currently all 6 actions render, but deputy can't edit 4 of them (Subjects, Matrix, Allocations, Timetable) — clicking them lands on read-only pages. Acceptable but slightly misleading.

    People Admin Overview — same as principal, BUT deputy lacks people.staff.deactivate so Deactivate buttons are hidden on staff detail. The overview card itself just shows count.

    Widget grid

As class teacher with allocations (e.g., teacher1@springs.test)

    Greeting "Good morning, Test"

    Subtitle "Class Teacher"

    Today's classes timeline — their teaching today

    My teaching panel — subject cards

    My class today — their stream's daily schedule

    My classes cards — their class-teacher streams

    Academic widget, People widget

As subject teacher (no class teacher role)

    Greeting

    Subtitle "Subject Teacher"

    Today's classes timeline

    My teaching panel

    Academic widget, People widget

As student

    Greeting

    Subtitle "Student"

    Today's timetable timeline — own stream

    Academic widget (only — no People widget for students)

⚠ Student has no way to view their own student record (no people.student.read).
As guardian

    Greeting "Good morning, Mary"

    Subtitle "Guardian"

    Today for your children — per-child timeline cards

    Academic widget, People widget

⚠ The GuardianHomeSection calls useStreamTimetable — but guardian lacks teaching.timetable.read → API returns 42501 → the "Today for each child" card shows a stuck skeleton or error. This is a critical bug. (Flagged below.)
As bursar

    Greeting

    Subtitle "Bursar"

    No primary section — falls through to widget grid only

    Academic widget, People widget (though People widget leaks global counts — see Gap)

As staff (librarian)

    Greeting

    Subtitle "Staff"

    No primary section

    Academic widget only

Section B — Pages that need updates now that Domains 0–3 are complete

These aren't bugs — they're improvements made possible by the data that now exists.
Domain 0 — Identity

/identity/users/:id — currently shows effective permissions + teaching schedule slots. Could improve:

    Add a "Staff record" summary card in the sidebar (link to /people/staff/:id) when the user has a staff record — one-click navigation

    Add "Today's classes" mini card for teaching users (uses teaching_get_my_timetable for that user if we expand the RPC to allow admin view)

    Show class teacher assignments ("Class teacher of Grade 5 · A, Grade 5 · B") — currently only visible from the staff teaching schedule slot if the user teaches those streams, but not called out as class teacher

/identity/users (list) — add columns:

    Staff record badge (Staff / Staff + Class teacher / Teacher / no staff)

    Teaching load number (total periods/week from allocations)

    Filter by "Is staff" / "Is teaching"

/identity/roles/:id — could show:

    Users holding this role (a small list, click through to /identity/users)

    Effective permission coverage (which domain areas this role fully covers)

Domain 1 — Academic

/academic (home) — add:

    "Timetables published" stat (X of Y streams) — link to /teaching/timetable

    "Subjects configured" count — link to /teaching/subjects

    "Current term days remaining" countdown

/academic/streams (list) — add columns:

    Students enrolled count (currently no such column)

    Timetable status badge (Published vN / Draft / None) — link to /teaching/timetable/stream/:id

    Class teacher column (currently shows name in detail but not list)

    Subjects assigned count (X of Y curriculum subjects have an allocation)

/academic/streams/:id — since we now have full data, add at the top:

    Class teacher card with their photo, name, and a "View full profile" link — currently the class teacher is only text in the overview

    Subject coverage bar — visual: "8 of 8 subjects have teachers assigned" or "6 of 8 — 2 unassigned"

    Timetable published badge at the top of the Weekly timetable slot

    Student enrollment vs capacity (e.g., "32 of 40 seats filled")

/academic/years/:id — add:

    "Promotion planned?" badge per term

    "Current term" indicator more prominent

    Teaching workload summary at year level ("X periods assigned across Y streams")

/academic/calendar — could add:

    Today's highlighted more visibly

    Upcoming events sidebar

    Filter by scope (my streams vs all)

Domain 2 — People

/people (home) — after adding more domains, could show:

    "Pending invitations" count (already in Identity widget but not on People home)

    "Recent imports" — last 3 import batches (import_batches table exists)

    "Staff who don't have staff records yet" — quick link (from teaching_list_unrecorded_staff_users)

/people/students (list) — add columns:

    Timetable indicator — badge if their stream has a published timetable

    Active substitute today — badge if their class is being substituted today

    Fees balance — when Domain 7 lands, this becomes critical

/people/students/:id — the timetable slot is now rendered (via 3.3B), but consider:

    "Today's classes" quick card at top of Overview tab — high-value glance

    "Assignments" section when Domain 4 lands

    "Fee status" section when Domain 7 lands

    Class teacher name as a click-through to their staff page (currently just the stream name is shown)

/people/guardians/:id — add:

    Children's combined timetable — one section showing "Amara's today" + "Brian's today" + link to each

    Fee summary per child when Domain 7 lands

    Attendance summary per child when Domain 5 lands

/people/staff/:id — add:

    "Today's classes" mini card at top (uses teaching_get_my_timetable-style RPC, admin view)

    Workload summary pill ("22 periods/week · balanced") in the sidebar

    Class teacher of list in the sidebar (currently hidden — only inside "Teaching schedule" slot)

    Substitute assignments this week — if they're substituting for someone

/people/alumni — group by exit year more clearly, add column for "highest grade completed" (requires reading student_stream_history for the last stream)
Domain 3 — Teaching

/teaching/subjects — add columns:

    Streams using count (how many active streams teach this subject)

    Grade coverage indicator ("Taught in 8 of 12 grades")

/teaching/subjects/:id — add:

    "Used in X allocations" link → filters allocations page by this subject

    "Taught in Y streams" count → list preview

/teaching/allocations — add columns:

    Timetable status per stream (Published / Draft)

    "Has active substitute" filter toggle

    Total periods vs target per stream group header ("24 of 28 periods assigned")

/teaching/allocations/stream/:id — add:

    "Open timetable" quick link at top if a published version exists

    Coverage gap call-out — red banner if a subject has no teacher assigned

/teaching/workload — add columns:

    Class teacher of streams list

    Substitute coverage this term (they've covered X periods for others)

    Timetable utilisation — periods assigned vs periods actually scheduled

/teaching/substitutes — add:

    Filter by teacher dropdown

    Filter by subject dropdown

    "Today" quick filter tab

/teaching/timetable (landing) — add:

    "Publish all drafts" bulk action (deferred to v3.3.x but UI could show status counts prominently)

    Filter by grade / year (currently shows current year streams)

    Per-stream "Amend and republish" inline action

/teaching/timetable/templates — add:

    Clone template action

    Days preview per template row (which days have periods)

Section C — Specific bugs/gaps to fix before Domain 4

These are actual correctness issues discovered during this review. Recommend fixing now.
🔴 Critical

1. Guardian home section is broken.
GuardianHomeSection calls useStreamTimetable → teaching_get_stream_timetable RPC → requires teaching.timetable.read. Guardian role bundle does NOT include this. So the "Today for each child" panel loads a failing query and shows nothing (or worse, error state).

Fix: Add teaching.timetable.read to the guardian role bundle in migration 0027. Simple grant.

2. Guardian can't view child's timetable anywhere else either.
/teaching/timetable/view/:id requires teaching.timetable.read. Guardian 403s.

Fix: Same — grant teaching.timetable.read to guardian. The scope filter (teaching_can_view_stream_timetable) already checks student_ids → only their children's streams.

3. Guardian can't browse their own guardian record.
/people/guardians requires people.guardian.read. Guardian role doesn't have it. Guardian also can't access /people/guardians/:id (route requires people.guardian.read), even though the RPC allows self-access.

Fix: Add people.guardian.read to guardian role. The people_list_guardians RPC (via 0021 retrofit) scopes to profile_id = auth.uid() OR their children's guardians — but the "self" branch isn't there yet. So even after granting, they'd only see other parents of their children (their partner). To fix properly: either (a) grant + scope strictly to self, or (b) leave guardian without people.guardian.read but add a "My guardian record" link in settings and a dedicated /people/guardians/me route.

Recommendation: Option (b) — cleaner. Don't grant people.guardian.read to guardian. Add a /people/guardians/me route accessible to any authenticated user with a guardian record, showing only their own profile + their children.

4. Guardian sees full student stream roster (privacy leak).
/academic/streams/:id renders the "Students" slot → people_list_stream_roster(stream_id) → returns ALL enrolled students regardless of caller. Guardian has people.student.read so RPC permits. Guardian can see all 40 students in a stream, not just their child.

Fix: In the RPC people_list_stream_roster (0025's roster is from 3.2B, and the students stream roster is from 2.5's StudentRosterSection), add scope enforcement:
sql

if not public.has_permission(v_actor, 'identity.user.read') -- admin signal
   and not public.has_permission(v_actor, 'teaching.allocation.read')
   and not public.has_permission(v_actor, 'teaching.timetable.read') then
  -- Guardian/student scope only
  return coalesce((
    select jsonb_agg(...)
    from public.students s
    join public.student_stream_history h on h.student_id = s.id
    where h.stream_id = p_stream_id and h.ended_on is null
      and s.id = any(v_student_ids)  -- from scope
  ), '[]'::jsonb);
end if;

Or simpler: use teaching_can_view_stream_timetable(p_stream_id) as a pre-gate, then check scope's student_ids. This should be a Phase N-following fix, applied as migration 0027.

5. Direct Supabase queries bypass Phase N scoping.
Several components (PeopleHomeWidget, PeopleAdminOverview, StudentListPage's mode detection, etc.) use direct supabase.from('students').select() — these bypass Phase N's RPC scoping. RLS returns ALL students because RLS is permission-global.

Guardian viewing /people widget sees "246 active students" not "2 active students."

Fix: Replace direct queries with scoped RPCs (people_list_students with limit=1, read .total). Or add a lightweight people_count_students(status) RPC. Several files need this change:

    PeopleHomeWidget (Domain 2)

    PeopleAdminOverview (Domain 2)

    PeopleHomePage (Domain 2 — 4 direct count queries)

    AcademicHomePage (Domain 1 — uses streams.data?.length which is scoped via RPC — OK actually)

    TeachingAdminHomeSection (Domain 3 — uses useSubjects, useAllocations — all RPC-backed, OK)

🟡 High

6. people_get_student doesn't enforce scope.
Guardians can view any student's detail if they know the ID, even though the list is scoped.

Fix: Add scope check to people_get_student:
sql

v_scope := public.identity_get_my_scope();
if not (v_scope->>'is_admin')::boolean
   and not exists (
     select 1 from public.students st where st.id = p_student_id and st.profile_id = v_actor
   )
   and not exists (
     select 1 from jsonb_array_elements_text(v_scope->'student_ids') x where x::uuid = p_student_id
   )
   and not exists (
     select 1 from public.students st
     where st.id = p_student_id
       and st.current_stream_id = any(v_stream_ids)  -- from scope
   )
   and cardinality(v_stream_ids) > 0
   and cardinality(v_student_ids) > 0
then
  raise exception 'Not authorized' using errcode = '42501';
end if;

Same for people_get_student_history. Otherwise guardians can browse history of any student.

7. Student can't access own student profile.
Student role lacks people.student.read. No route exists for "my profile." Student has teaching.timetable.read (so can view their stream timetable), but no way to see:

    Their admission number

    Their guardians

    Their medical notes (probably fine)

    Their siblings

Fix options:

    (a) Grant people.student.read to student role + rely on Phase N scoping (is_self_only → student_ids = [their student.id])

    (b) Add /people/students/me route + dedicated RPC

Recommendation: Option (a). Grant people.student.read to student role. Phase N's people_list_students already scopes to student_ids when is_self_only, so a student visiting /people/students sees only themselves. Two students can't browse each other.

8. Bursar has inconsistent guardian permissions.
Bursar has people.guardian.create + people.guardian.update but no people.guardian.read. This means:

    Bursar can't browse guardian list

    Bursar can't navigate to /people/guardians

    Bursar's "create guardian" button only works from student detail page

    Bursar's "Edit guardian" button 403s (needs read)

Fix: Either grant people.guardian.read to bursar (makes bursar's role coherent), or remove people.guardian.create/update from bursar (if bursar shouldn't touch guardians). Given bursar's role (fee work), having full guardian visibility makes sense. Recommendation: Grant people.guardian.read to bursar.
🟢 Medium

9. Deputy sees admin home sections without admin capabilities.
Deputy's TeachingAdminHomeSection renders 6 action tiles. Deputy can't perform 4 of those actions. Clicking them just goes to read-only views. This is functionally OK but visually misleading.

Fix: In TeachingAdminHomeSection, gate each tile by the specific permission it requires — show "Subjects" only with teaching.subject.update, "Grade matrix" only with .update, "Allocations" only with .allocation.manage, etc. Or show disabled state with a lock icon.

10. No staff-specific home primary section.
Staff (librarians, nurses, drivers) land on / with just widget grid. They should see something — even a "Today at a glance" panel with:

    School-wide timetable grid (they can see any published timetable)

    Announcements (Domain 8 later)

    General school info

Fix: Register a StaffHomeSection under scope: 'self' — renders only for non-admin, non-teaching, non-guardian, non-student callers. Shows "School today" mini-timetable + announcements placeholder.

11. No bursar-specific home primary section.
Same issue as staff — bursar lands on / with no primary section. Bursar's work is heavily finance-focused, but Finance (Domain 7) isn't built yet.

Fix: Register a BursarHomeSection placeholder for now showing "Bursar dashboard" with a "Finance module coming soon" note + quick links to students (for fee work) + students with medical alerts. When Domain 7 lands, this becomes the finance home.

12. Guardian tab on student detail leaks guardian navigation.
Guardian views child student detail → Guardians tab loads → shows the child's guardians as cards → clicking a guardian 403s (guardian lacks people.guardian.read).

Fix: In GuardianLinkCard, gate the "click to view guardian" behavior. If the caller lacks people.guardian.read, don't wrap in a <Link>. Or alternatively grant people.guardian.read to guardian with strict self-scope (see issue #3).

13. Stream detail "Manage allocations" link broken for deputy.
Stream detail (via Domain 3's teaching-team slot) shows a "Manage" link to /teaching/allocations/stream/:id. Deputy has teaching.allocation.read so the link is visible. Clicking → dispatches to admin editor (deputy has teaching.allocation.read but the StreamAllocationEditorPage doesn't dispatch on manage — it just checks editable inline). Deputy sees read-only editor. Functionally correct, just visually should perhaps not say "Manage".

Fix: In StreamTeachingTeamSection, gate the "Manage" label by useCan('teaching.allocation.manage'). If not, label it "View all".
🔵 Low (for Domain 4 preparation)

14. /people/students/:id Overview doesn't show class teacher click-through.
The base overview shows "Grade 5 · A" but not "Class teacher: Mrs. Wanjiku" with a link. This becomes useful when teachers want to know who to talk to.

15. /teaching/substitutes — deputy isn't routed there by default.
Deputy's home doesn't prominently feature "Substitutes." As the deputy's primary write area, it should be one click away. Could add a home primary section for deputy showing active substitutes count + "Add substitute" button.

16. Subject teacher's home doesn't show "My classes today" links.
The SubjectTeacherHomeSection shows subject cards, but the "Today's classes" timeline items don't link to the stream detail. Add Link wrapping.

17. /teaching/timetable/me — substitute coverage not visually distinct.
The TeacherWeekGrid shows a substitute badge, but it's small. Could enhance: different border style, tinted background for substituted slots.

