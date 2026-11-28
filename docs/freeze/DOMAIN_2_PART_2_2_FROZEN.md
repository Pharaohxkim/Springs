# Domain 2 — People — Part 2.2: Guardians & links — FROZEN

**Status:** Frozen at **v1.0.0** (Part 2.2)
**Frozen on:** 2026-11-20
**Freeze authority:** Springs Connect v2 architecture

## What this means

Part 2.2 adds the guardian record, the student↔guardian link table with
relationship + custody + pickup + emergency flags, primary-contact invariant,
and sibling detection. Downstream domains can now resolve a student's
primary contact without parsing the student record.

Part 2.1 (Students core) is unchanged. This part is additive.

## Verified invariants

### Schema
- `public.guardians` — soft-deletable via `deleted_at`.
- `public.student_guardians` — link table.
- Partial unique index `student_guardians_primary_uniq` enforces at most one
  primary per student.
- Unique index `student_guardians_link_uniq` prevents duplicate links.

### RPCs (12)
Listed in the migration file. All guarded, all audited via
`fn_permission_audit`.

### Primary invariant
`people_link_guardian` and `people_set_guardian_link_flags` both atomically
demote the current primary before promoting a new one. The
`people_demote_primary_guardian` internal helper exists but is not callable
directly.

### Permissions
Reuses Part 2.1's permission additions (`people.guardian.create`,
`people.guardian.update`) plus pre-existing `people.guardian.read`,
`people.guardian.link`, `people.guardian.unlink`. No new permissions in 2.2.

### RLS
- Guardians: readable by `people.guardian.read` OR by self (guardian with
  `profile_id = auth.uid()`). Deleted rows are hidden.
- Student-guardian links: readable by `people.guardian.read`,
  `people.student.read`, OR by the guardian self-access path.

### pg_notify channel
- `people_guardian_events` — kinds: `guardian.created`, `guardian.updated`,
  `guardian.linked`, `guardian.unlinked`, `guardian.flags_changed`.
  (D-43 resolved.)

## Public API (v1.0.0)

### Types
`GuardianRelationship`, `GuardianListItem`, `GuardianListPage`,
`GuardianDetail`, `GuardianLinkedStudent`, `GuardianLink`,
`GuardianSearchResult`, `SiblingInfo`, `CreateGuardianPayload`,
`UpdateGuardianPatch`, `CreateAndLinkGuardianArgs`.

### Constants
`GUARDIAN_RELATIONSHIPS`, `RELATIONSHIP_LABELS`.

### Hooks
`useGuardian(id)`, `useStudentGuardians(studentId)`,
`useStudentSiblings(studentId)`.

### Components (in-domain, not exported)
`GuardianRow`, `GuardianPreview`, `GuardianLinkCard`, `GuardiansTab`,
`SiblingsSection`, `LinkGuardianDrawer`, `GuardianForm`,
`GuardianLinkedStudentCard`.

### UI
- **GuardianListPage** — split view (420px + flex) at ≥1024px, mirrors
  StudentListPage.
- **GuardianDetailPage** — `DetailLayout` with linked students + contact
  in main, quick facts + quick links in sidebar.
- **StudentDetailPage** — added "Guardians" tab (native content, not a slot
  contribution). `g` shortcut opens it. Siblings section appears in
  Overview when the student shares any guardian.
- **Link guardian flow** — FormDrawer with two tabs (search existing /
  create new); flags and relationship picked in the same drawer; primary
  transition handled atomically server-side.

## Cross-domain table reads (documented exceptions)

Domain 2 reads `academic_streams`, `academic_grades` (Domain 1) to resolve
stream/grade labels on linked students. Same pattern as Part 2.1.

## What downstream domains inherit

- **Domain 8 (Communication):** `people_guardian_events` channel fires
  `guardian.linked` / `guardian.unlinked`. This closes the trigger side of
  D-23 (family channel auto-creation) — Domain 8 subscribes and creates or
  archives family channels accordingly.
- **Domain 7 (Finance):** can resolve a student's primary guardian via
  `people_list_student_guardians` for invoice delivery and fee reminders.
- **All domains:** `students` and `guardians` remain decoupled. Use hooks.

## Deferred items (documented, not blocking)

1. **Guardian self-service UI.** A guardian with a `profile_id` can
   technically log in and read their own record via RLS, but there is no
   dedicated "My children" page yet. Resolves at **v2.1.x** (D-46 territory,
   not blocking Part 2.2).
2. **Bulk unlink / bulk relink** — not needed for Part 2.2.
3. **Guardian photo** — none. Guardians don't have photos in v1.0.
4. **Guardian invitation email** — an admin could give a guardian
   `profile_id` today (no UI exposes it yet). Proper invitation flow via
   Domain 8's provider lands in a later part (Domain 8 freeze).
5. **Guardian `deleted_at` UI** — column exists, no delete button. If
   guardians need to be removed, admin unlinks from all students. Column
   supports future soft-delete if ever needed.
6. **Relationship change on link** — a link's relationship is fixed at
   link time. To change it, unlink and re-link. Promoted to **v2.1.x** if
   the workflow is painful.

## Downstream consumers of this domain

- Domain 7: resolves primary contact for fee communications.
- Domain 8: `people_guardian_events` channel subscription (activates D-23).
- Domains 4/5/7: can query `people_list_student_guardians` to display
  "Primary guardian" on any per-student report.

## Open entries for downstream domains

- **D-43** — `people_guardian_events` channel — **resolved at Part 2.2 freeze**.
- **D-02** — guardian search — **resolved at Part 2.2 freeze**
  (`people_search_guardians` is the typeahead RPC).
- **T-04** (parent with linked student) — **resolved at Part 2.2 freeze**
  via `guardian1@springs.test` fixture.

## Revision history

- v1.0.0 — 2026-11-20 — Part 2.2 initial freeze.