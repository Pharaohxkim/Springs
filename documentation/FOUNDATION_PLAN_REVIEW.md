# Foundation Contract — Review and Re-cut

**Reviewed:** the 12-phase pre-domain plan (A–L), the cross-device design, and the inter-domain register.
**Reviewed against:** the nine frozen v1 contracts in `documentation/DOMAIN_0_FROZEN.md` … `DOMAIN_8_FROZEN.md`.
**Verdict:** the *shape* is right; the *premises* are wrong in places that will cost months. Do not rewrite it. Re-cut it.

---

## 1. Verdict

Three things are true at once.

1. **The organising idea is correct.** "Every domain adds zero infrastructure" is the right law, and the register is the right instrument. v1's failure mode — each domain inventing print, sync, permissions, readiness, storage paths — is visible in the frozen docs, which is evidence the diagnosis is accurate.

2. **The plan assumes greenfield, but you have nine frozen contracts that already contain the answers — and the plan contradicts them in at least six specific places** (§3, P0-1 to P0-3). Under the freeze rules you wrote, some of these contradictions are breaking changes requiring a contract revision and a downstream audit. The plan does not acknowledge that debt exists.

3. **The hardest three mechanisms are one-liners.** "pull(cursor)", "has_permission(uid, perm, scope)", "service-role discipline enforced by Python's own code" are each a paragraph where the implementation is a subsystem (P0-4, P0-5, and §8 under C). Everything else in the plan is specified in more detail than the three things most likely to sink it.

And a structural defect that is independent of all of the above: **five of the twelve phases have exit criteria that cannot be met at their position in the sequence** (§3, P0-8). The plan is not internally executable as ordered.

None of this argues for less foundation. It argues for a foundation that is *proven against one real domain* before nine domains are rebuilt on it.

---

## 2. What holds up

Worth keeping exactly as written:

- **The zero-infrastructure law.** Keep it, and make it executable (§7), not aspirational.
- **The boot state machine (D2).** Native splash held until the shell paints is the correct anti-white-screen fix. It is also the single highest-value item in Phase D.
- **The readiness slice rule (L5):** empty must render as "not yet contributed", never `0`. This is a real v1 bug — `DOMAIN_5_FROZEN.md:385` and `DOMAIN_6_FROZEN.md:212` both show domains retrofitting `loading`/`error` onto slices *because* an empty slice looked like a verified zero. You already paid for this lesson once.
- **The offline conformance harness (E6)** with scriptable 401/42501/22023/conflict scenarios. Most teams never build this and then ship sync bugs they cannot reproduce.
- **Feel rules (F6) and the "no arbitrary values" rule.** This is the difference between an app and a template.
- **The register's purpose statement** ("when a freeze doc says deferred, the register holds the resolution point") — right idea, wrong artifact format (§5).

---

## 3. Blocking findings

Each is: claim → evidence in this repo → consequence → fix.

### P0-1. Greenfield assumption vs. nine frozen contracts that the foundation overrides

**Evidence.** The foundation proposes an entirely new permission model (C2), a new auth flow (D1), a new offline engine (E), a new readiness contract (L5), a new realtime wrapper (I2), and new storage conventions (A1/H3). Every one of those already exists in v1 with a frozen public contract:

| Area | v1 frozen contract | Foundation replaces it with |
|---|---|---|
| Permissions | `DOMAIN_0_FROZEN.md:59-72` — `usePermissions().has()` is "the only permission gate"; `resolvePermissions`; `hasPermission` as a **client rule** | `has_permission()` as a **DB function** + `<Can>` + `useCan` |
| Roles | `DOMAIN_0_FROZEN.md:83-104` — active-role switching, `profile_role_assignments`, sub-roles, "assignments do not union permissions", grants requiring a reason and audit | `roles` / `user_roles` / `user_permission_grants` / `user_permission_revokes` (flat, unions, no sub-role, no active-role switch) |
| Readiness | `src/shared/readiness/registry.ts`, `ReadinessSnapshot` with per-domain slices (`DOMAIN_5:146-155`, `DOMAIN_6:151-156`, `DOMAIN_7:165-170`) | Phase L5, last phase |
| Offline | Domain-local queues: `DOMAIN_4:195-199` (IndexedDB/localStorage marks), `DOMAIN_5:159-168` (`localStorage 'ssa.attendance.offlineQueue.v1'`), `DOMAIN_8:116-121` (IndexedDB outbox with stable IDs) | One SQLite outbox (E2/E3) |
| Realtime | `DOMAIN_8:113-115` — publication on `communication_messages`, subscriptions internal to the domain | I2 forbids direct `supabase.channel` |
| Numbering | `DOMAIN_0:36,82` (`springs_id_sequences`), `DOMAIN_2:34` (`next_springs_id`, `_generate_admission_number`), `DOMAIN_7:105-108` (`next_invoice_number`, `next_receipt_number`) | **Nothing.** Numbering is absent from the plan |

**Consequence.** Two possibilities, both bad. Either the nine domains are rebuilt from scratch (then the frozen docs are specifications, and every divergence above is a spec conflict discovered mid-build), or they are ported (then every divergence is a silent breaking change to a frozen contract, and the "audit every downstream domain" clause in each freeze fires nine times). The plan does not say which, and does not contain a single row of reconciliation.

**Fix.** Add **Phase A0 — Reconciliation matrix** before A2. For each of the nine domains, a row per changed foundation surface: *v1 behaviour → v2 behaviour → data migration → affected code → freeze amendment (yes/no) → owner*. Two outputs: (a) amendments that must be written into the freeze docs before that domain is touched; (b) a decision on rebuild-vs-port per domain, with the reason recorded. This is one to two weeks and it de-risks the other twenty.

### P0-2. Domain numbering in the frozen docs is already inconsistent — the register is keyed on numbers

**Evidence.** The domains were renumbered mid-flight and only one doc was updated.

- `DOMAIN_6_FROZEN.md:12` — "Finance becomes Domain 7; every later domain shifts one slot." (the only doc that records the shift)
- `DOMAIN_2_FROZEN.md:102` — "Domain 7 (Communication)" and `:113` — "before Domain 6 (Finance)"
- `DOMAIN_5_FROZEN.md:249,265,281,285` — "Domain 6 (Finance)", "Domain 7 (Communication)", "Domain 8 (Operations)", "Domain 9 (Analytics)"

But the actual files are: 6 = Supplementary Sessions, 7 = Finance, 8 = Communication. Every cross-reference in Domains 2 and 5 is off by one, and Domain 9 (Analytics) does not have a frozen doc at all.

**Consequence.** Your register's IDs (D-01…D-29) are keyed to domain numbers. Built directly from the docs, D-16 ("communication events emitted by domains 4/5/6/7") names four wrong or ambiguous domains. The plan's own `D-19` ("End of Domain 9 (or Domain 10 analytics)") shows the ambiguity already leaked in.

**Fix.** A canonical domain table as the first row of the register: `number | slug | name | frozen doc | version | status`. Then a mechanical pass over all nine docs rewriting cross-references to `slug` (e.g. `communication`) rather than number, plus an erratum line in each affected doc. The register should reference slugs, not numbers. Cost: half a day. Without it, every dependency row is a coin flip.

### P0-3. Auth contradicts the product: Springs ID vs. email/OAuth

**Evidence.** v1 login is Springs-ID based and anonymous-callable: `DOMAIN_0:44` (`get_email_by_springs_id` callable by anon), `:38` (IDs like `SSA-ADM-2026-001`), `:48` (inactive users do not resolve via login RPC), `DOMAIN_2:71` (learner resolves themselves by Springs ID). The plan's D1 says "Email+password, magic link, OAuth provider (Google for staff)" — and never mentions Springs ID.

**Consequence.** Students and guardians in a Kenyan school frequently have no email. Switching to email/OAuth either (a) breaks onboarding for the majority of users, or (b) forces you to mint synthetic emails, which is the worst of both worlds. It also breaks `get_email_by_springs_id` and every frozen demo account. Separately, that RPC is a **user-enumeration oracle** (`SSA-STD-2026-001`, `-002`, `-003` …) — a v1 security smell the foundation should retire rather than inherit.

**Fix.** Decide explicitly, and write it in A1/D1: Springs ID + password for students/guardians/staff (staff optionally magic-link), no public email-resolution RPC (replace with an opaque login endpoint that takes Springs ID, does rate-limited resolution server-side, and returns a generic error). Add lockout + constant-time failure paths. OAuth only for staff, and only if it earns its keep.

### P0-4. Sync has no server-side change feed, no idempotency, and LWW against device clocks

**Evidence.** `E3` defines `pull(cursor) → { entities[], newCursor }` in one line and `sync_state.last_pull_cursor` in E2, but nothing in C or E defines *how the server produces a monotonic, RLS-safe stream of changes*. There is no `change_log`, no sequence column, no retention policy, no compaction. The plan also has no idempotency key anywhere — yet E3's push loop retries, and `DOMAIN_8:120` already found this problem ("stable IDs so an interrupted acknowledgement does not duplicate a send"). A3 assigns "LWW for registers" — LWW requires comparable timestamps, and device clocks are wrong by minutes routinely.

**Consequence.** Three concrete failures, in ascending order of cost:
1. Missed rows: `updated_at > cursor` loses updates that committed out of order (two rows, same millisecond, different transactions).
2. Double-posted money: client sends `record_payment`, network times out, outbox retries, invoice is paid twice. `DOMAIN_7` has no idempotency on `record_payment`.
3. Lost attendance: two teachers mark the same register on two devices; row-level LWW discards one teacher's entire register.

**Fix.** Four additions, all in C, before E:
- **`change_log`**: `(seq bigserial, school_id, domain, entity, entity_id, op, changed_at, actor)` written by triggers or by the RPC layer. Monotonic `seq` is the cursor. `pull_changes(p_cursor bigint, p_domains text[])` is `SECURITY DEFINER`, filters by `has_permission`, and returns a *single* batched response for all domains (one request per sync cycle, not nine — see P1-6). Retention and compaction policy stated in A3.
- **Per-row `version bigint`** plus `expected_version` on every mutating RPC; conflict = version mismatch, not timestamp comparison.
- **`processed_operations(idempotency_key text primary key, user_id, rpc, result jsonb, created_at)`**; every write RPC takes `p_idempotency_key`. This is non-negotiable for finance and attendance.
- **Conflict granularity is per record, not per entity.** Attendance merges per `(register, student)`; ledger is append-only with reversal entries; publish actions are server-authoritative with an `If-Match` on version.

### P0-5. "Service-role discipline enforced by Python's own code" is not enforcement

**Evidence.** The plan's own text: "Two rules, enforced by the Python service's own code, not by trust." Then: "Every Python write records `performed_by = 'system:<job_name>'`." Both are advisory. A `service_role` key bypasses RLS *and* has full table grants; a bug, a prompt-injected log line, or a compromised container writes anything it likes, including the audit table that is supposed to be the backstop.

**Consequence.** The audit trail is the only control in the design that can catch a bad compute-plane write — and it is writable by the same principal it is supposed to constrain. That is the definition of no control.

**Fix.** Enforce in Postgres, not Python:
- Do **not** give the compute plane `service_role`. Create a Postgres role `compute_worker` with `NOINHERIT`, `USAGE` on schema only, `INSERT` only on `jobs`, `audit`, and the specific tables each job type writes, and `EXECUTE` only on allowlisted `SECURITY DEFINER` functions (`svc_render_pdf_finish`, `svc_bulk_import_commit`, …).
- One `SECURITY DEFINER` function per job type; the function is the allowlist. A test enumerates `pg_proc` in the `svc_*` schema and fails if the worker can execute anything else.
- Audit tables: `REVOKE UPDATE, DELETE` from every role including `compute_worker`; inserts only via a `SECURITY DEFINER` writer; daily hash anchor (`prev_hash`) so a rewrite is detectable even by a superuser.
- Typed actor: `actor_type` + `actor_id`, not a free-text `'system:<job>'` string.

### P0-6. Offline PII at rest is unaddressed, and the plan contradicts itself on secure storage

**Evidence.** `session_cache (singleton)` sits in the SQLite schema (E2), while D1 says the session lives in "Capacitor `Preferences` + biometric-protected keystore". `Preferences` is `SharedPreferences`/`UserDefaults` — not encrypted, not keystore-backed. `cache_entities` holds attendance, marks, guardian contacts, fee balances for minors, in a plaintext SQLite file. Domain 8's v1 cache already persists query data for seven days (`DOMAIN_8:140-143`).

**Consequence.** A lost or resold Android phone is a data breach of children's records. "Biometric lock" does not help: the file is readable by anything with app data access or a rooted device, and `allowBackup` defaults are easy to get wrong. Kenya's Data Protection Act 2019 restricts processing children's data (s.33), so this is a compliance problem, not only a security one.

**Fix.** Decide in A3 and build in E1:
- Encrypt the SQLite database (SQLCipher mode in `@capacitor-community/sqlite`) and derive the key from the OS keystore / biometric-gated key, **or** keep the DB unencrypted only if you accept the risk in writing. The first is the default.
- Session tokens in secure storage (a Keystore/Keychain-backed plugin — not `Preferences`) — **never** in SQLite.
- `android:allowBackup="false"`, no `adb backup`, exclude DB from iCloud backup.
- Remote wipe: `revoke_other_sessions` and "sign out everywhere" must set a server flag that the app checks on next launch and wipes the local DB.
- Name the revocation latency in D1: Supabase access tokens stay valid until expiry (default 1h). Set JWT expiry to 5–15 minutes and rotate refresh tokens, or "sign out everywhere" does nothing for an hour.

### P0-7. Four overlapping caches, and the plan keeps all four

**Evidence.** E2 gives you `cache_entities`; E3 has a realtime bridge writing into it; E4 adds "React Query with a persistent cache adapter backed by SQLite"; and v1 already has per-domain localStorage/IndexedDB queues and a 7-day IndexedDB query cache. That is four caches with three invalidation paths.

**Consequence.** This is v1's disease in a new costume. Stale data becomes untraceable: a value is wrong and it could be the SQLite row, the persisted query, the realtime echo, or the domain-local queue.

**Fix.** One source of truth on device: **SQLite**. React Query becomes an in-memory view cache with `staleTime`, **not** persisted (`persistQueryClient` is dropped). Reads go SQLite → memory. Writes go outbox → server → `change_log` → realtime/local invalidation → SQLite. Delete `cache_entities` or make it the only table and drop query persistence — pick one; do not ship both. Add a boot-time migration that drains v1's `localStorage`/IndexedDB queues into the new outbox, then deletes the old keys (otherwise in-flight attendance marks are lost on upgrade).

### P0-8. Five phases cannot meet their own done-means where they sit

| Phase | Done-means | Requires (later phase) |
|---|---|---|
| D | "Cold boot to interactive home in <2s **with cache**, offline banner, cached content" | E (SQLite cache), G (permissions), L1 (shell) |
| E | "Dummy domain list page works fully offline… passes conformance" | F (page components), L1 (shell) |
| H | "A domain can register an export/print and get branded PDF for free" | J3/J4 (job queue, Python PDF), F1 |
| J | "Job queued → processed → result delivered via realtime → download link" | I2 (realtime wrapper), H3 (storage/export) |
| K | "A production incident can be reconstructed from logs and traces" | Real usage from shipped domains |

Meanwhile H depends on J while J is listed after H, and D's offline branch depends on E. The stated "E–G can run in parallel; H–L layer on top" is not a valid topological order.

**Consequence.** Either the phases silently overlap (and the plan stops being a plan), or each phase's exit gate is waived (and the foundation is declared done without proof).

**Fix.** Restate every "done means" as one of two kinds, and mark which:
- **Capability-complete** — the mechanism exists and is unit/conformance tested in isolation (can be proven in-phase with a harness).
- **Proven** — demonstrated end-to-end in a real domain (cannot be proven until a canary domain exists).

Then move every "Proven" criterion to a single **Foundation Validation gate** after the canary domain. This is a documentation change with a large honesty benefit, and it is the precondition for the re-cut in §6.

---

## 4. Missing foundation primitives

The plan is a list of *mechanisms* (sync, print, permissions). It is missing several *primitives* every domain will otherwise re-implement — the exact failure mode the plan exists to prevent.

| # | Missing primitive | Why it is a foundation concern | Evidence |
|---|---|---|---|
| P1-1 | **Numbering service** (`next_number(kind, school, year, scope)` atomic, gap policy, format registry) | Three separate implementations already: `springs_id_sequences`, `next_springs_id`/`_generate_admission_number`, `next_invoice_number`/`next_receipt_number`. A fourth will appear in Domain 9. | `DOMAIN_0:36,82`, `DOMAIN_2:34`, `DOMAIN_7:105-108` |
| P1-2 | **Durable domain-event bus** (outbox → dispatch → job/notification; at-least-once, ordered per aggregate) | Domain 1's promotion handoff is literally "via event bus — implementation TBD" (`DOMAIN_1:75`). D-12, D-16, D-18, D-20 all depend on it. Realtime (I2) is not a bus: it drops events for offline devices. | `DOMAIN_1:75`; `DOMAIN_8:150` explicitly disclaims events |
| P1-3 | **Error-code registry** + client mapping (SQLSTATE → user message → retry class → UI state) | E6 already simulates 401/42501/22023; without a registry, each domain maps errors differently and "validation-fatal" vs "auth-fatal" drifts. | Plan E6, A3 |
| P1-4 | **Global search contract** (per-domain `SearchAdapter`, ranking, permission filtering) | Plan says "search (later)". Search is the most cross-cutting read in a school app (find a student by admission number) and cannot be retrofitted without touching every domain. | none — this is the gap |
| P1-5 | **"Today"/time service** (school timezone, school day, term clock, server-authoritative now) | `DOMAIN_5:298` — "`eatToday()` is the only sanctioned today… or the aggregates will disagree". Foundation must own one clock, because offline devices are wrong. | `DOMAIN_5:298` |
| P1-6 | **Batched sync RPC + network awareness** | 9 domains × 60s pulls × 2G is a battery and data disaster. One `pull_changes` call per cycle; degrade realtime → polling on poor networks. | Plan E3 |
| P1-7 | **Retention, anonymisation, and DSAR export** | Graduated students, guardians' contact data, 7-year financial retention, audit immutability vs. erasure requests. A foundation decision, not a per-domain one. | none |
| P1-8 | **Backup / PITR / migration rollback policy** | Forward-only migrations with no restore drill is a one-way door. Also needed: destructive-migration approval, `CONCURRENTLY` index policy, lock timeouts. | none |
| P1-9 | **DataGrid and EntryGrid primitives** | The attendance register (per-student rows, keyboard/tap entry, offline) and the fee grid are the two hardest UIs in the product. They are absent from F2, so they will be hand-built per domain. | `DOMAIN_5:159` register grid |
| P1-10 | **i18n + locale formatting** (en/sw, KES, `dd MMM yyyy`, phone formats) | Settings mention "language" but there is no i18n foundation. Retrofitting string extraction across nine domains is miserable. | none |
| P1-11 | **Accessibility baseline** (contrast-tested tokens, 44px targets, font-scale tolerance, grid keyboard nav, screen-reader labels) | F6 covers reduced motion only. A teacher marking a register on a phone in sunlight is an accessibility case. | none |
| P1-12 | **Upload validation & storage lifecycle** (MIME sniff, size caps, private buckets only, signed-URL TTL, orphan cleanup, access audit) | Plan H3 says "signed URL, short TTL" — good, but not who validates, nor who deletes orphans, nor that buckets must be private. | `DOMAIN_8:43` (10 MiB, PNG/JPEG/PDF) |

---

## 5. The register: defects, schema, and missing rows

The register is the right idea implemented in a format that will drift. Fix the format before seeding it.

### 5.1 Defects in the current register

1. **Arrow semantics are inconsistent — the register mixes two conventions.** `D-01` ("1 → 2", FK to `students`) and `D-05` ("4 → 5", Domain 4 consumes) read as *consumer → provider*. `D-12`/`D-20` ("6 ← 1", Domain 6 reacts to Domain 1's term event) and `D-10` ("4 ← 5", the identical dependency as D-05) read as *provider → consumer*. So D-05 and D-10 are the same dependency written with opposite arrows, and D-01/D-05 disagree with D-12/D-20. Pick one — **`consumer → provider` (A → B means A depends on B)** — and rewrite every row mechanically.
2. **Intra-domain rows are labelled as inter-domain.** `D-02` (guardian search) and `D-03` (`students.profile_id`) are `2 → 2`. They belong in a separate "within-domain deferrals" table.
3. **Duplicates.** `D-05` and `D-10` are the same dependency. `D-18` and `D-16` overlap heavily.
4. **No status field**, so "deferred", "stub", "placeholder", "candidate migration", and "blocked on foundation" all collapse into one bucket. `DOMAIN_8:132-135` ("Candidate… do not treat these as deployed") is a status the register cannot express. `DOMAIN_4:260` (`aggregateFormative.ts` is a stub affecting a 30% grade component) is materially different from a missing PDF.
5. **No verification field.** A row is "resolved" when someone says so. Add `verified_by` (test file or SQL verifier block) so resolution is checkable.
6. **Several rows are mis-specified.** `D-06`/`D-07` say report-card hooks are "exported at end of Domain 4". The doc says the opposite: they are *deliberately not exported*, and promoting them is a decision (`DOMAIN_4:15-18, 250-258`). `D-19` says "End of Domain 9 (or Domain 10 analytics)" while `DOMAIN_7:444` says "Domain 10 (Analytics)" and `DOMAIN_5:285` says "Domain 9 (Analytics)".
7. **The register covers TypeScript imports but not SQL coupling.** `DOMAIN_5:240-243` reads `public.exams` / `public.exam_classes` inside `is_exam_period()`, with "migration plan: none — this read is invisible to TypeScript". The plan's boundary rule is a lint rule over TS imports; it cannot see this. The database has no boundary rule at all.

### 5.2 Proposed schema

```yaml
- id: D-014
  kind: schema | read | write | event | fixture | storage | config | foundation
  consumer: finance            # who breaks if this is missing
  provider: attendance         # who must supply it
  surface: "useStudentAttendanceAggregate(termId, studentId)"
  reason: "parent statement shows attendance summary"
  status: deferred | stub | placeholder | candidate | blocked | resolved
  blocks: [report_card_attendance_row]
  resolve_at: "end of Domain 5 (additive)"
  verified_by: "test/contracts/finance_attendance.spec.ts"
  opened_at: "2026-10-21"
  last_reviewed: "2026-11-07"
```

Two rules make it self-maintaining:
- **Every "deferred", "stub", "placeholder", or "TBD" in a freeze doc must have a register row.** CI greps the freeze docs for those words and fails if the count exceeds the register rows for that domain. This is the only thing that stops docs and register diverging.
- **A freeze doc's front-matter declares `foundation: ^1.x`** and its register rows; a domain cannot be frozen with an unresolved `blocked` row.

### 5.3 Missing rows (from the nine docs, not in the current register)

| # | Dependency | Consumer → Provider | Resolve at |
|---|---|---|---|
| N-1 | `academic:promotion_requested` event bus ("implementation TBD") | people → academic | Foundation event bus (P1-2) |
| N-2 | `aggregateFormative.ts` stub — 30% CBC component not folded in | assessment → assessment (policy) | Domain 4 v1.1 (policy decision first) |
| N-3 | Report-card attendance summary placeholder (em-dash) | assessment → attendance | End of Domain 5 (overlaps D-05; keep one) |
| N-4 | Report-card hooks/components not exported | analytics/admin → assessment | Decision, not automatic (corrects D-06/D-07) |
| N-5 | CBC band boundaries hard-coded | assessment → assessment | v1.1 lookup table if per-year config wanted |
| N-6 | Teaching readiness checks unregistered (4 `teaching.*` actions commented out) | teaching → foundation readiness | Foundation L5 contract, before Domain 3 port |
| N-7 | `absence_recorded` event not emitted | communication → attendance | Domain 8 port + event bus |
| N-8 | Attendance summary PDF not built (`attendance/{term_id}/summary.pdf`) | attendance → foundation documents | Domain 5 port + H2 |
| N-9 | Supplementary: no field-level audit trigger | supplementary → supplementary | v1.1 |
| N-10 | Supplementary auto-enroll manual; depends on term lifecycle event | supplementary → academic | D-12/D-20 + event bus |
| N-11 | Receipt PDF / statement PDF / receipt number returned after payment | finance → foundation documents + RPC change | Domain 7 port (v1.1 items) |
| N-12 | M-Pesa C2B auto-match, parent-initiated payment, explicit allocation | finance → external (M-Pesa) | v1.1 (out of foundation scope) |
| N-13 | `preview_grade_invoices` RPC missing (grade-level invoicing deferred) | finance → finance | v1.1 |
| N-14 | Candidate migrations `0009b`–`0013` unverified | communication | Verification pass before port |
| N-15 | `pg_cron` already installed by Domain 8 (`0016`) | communication → foundation scheduler | Foundation must own the single scheduler, not a second one |
| N-16 | v1 domain-local offline queues must be migrated/drained on upgrade | foundation → assessment, attendance, communication | Foundation E (one-time migration) |
| N-17 | `get_email_by_springs_id` enumeration oracle | identity → foundation auth | Retire in D1 (P0-3) |
| N-18 | Stale domain-number cross-references in Domains 2 and 5 | docs | Phase A0 (P0-2) |

Add a **foundation conformance row per domain** at freeze time: `foundation_version`, `route_table`, `nav_table`, `readiness_slice`, `permissions`, `sync_adapter`, `storage_prefix`, `print/export/import registrations`. If any is missing, the domain is not freezable under the new rules — which is the mechanism that makes "zero infrastructure" true.

---

## 6. Re-cut: gates, canaries, timeline

The goal of the re-cut is not fewer phases. It is: **working software on the foundation by week ~12, and a foundation proven against two real domains before the remaining seven are ported.**

### 6.1 Gate 0 — Decisions (weeks 1–3), docs only

A1, A2, A3, A5, A7 plus the missing decisions: **A0 reconciliation matrix** (P0-1), **canonical domain table** (P0-2), **auth decision** (P0-3), **tenant decision** (single school per deployment, `school_id` retained — state it), **region decision** (Supabase region + Python host co-located; measure Nairobi RTT), **target device list** (name models — e.g. Tecno Spark/Infinix Hot class — because D's 2s budget is meaningless otherwise), **network profiles** (2G/3G/Wi-Fi), **inventory of v1 data to migrate**.

Gate 0 exit: a new contributor can answer "where does this go?" and "what replaces v1's X?" without asking.

### 6.2 Gate 1 — Spine (weeks 3–9)

B (scaffolding, CI, migration lint, fixture factory) → C (conventions, `has_permission` with pluggable scope resolvers, `change_log`, idempotency table, numbering service, error registry, audit, RLS harness) → D1/D2 (Springs-ID auth, boot state machine) → E1–E4 (SQLite as single source of truth, pull/push, no conflict resolvers yet).

Hard dependency corrections: D's offline path needs E1; G needs C2+D1; keep them adjacent, not ordered.

Gate 1 exit: two dummy tables end-to-end; a write survives an offline round trip; a duplicate push does not duplicate a row; a forbidden call fails with a typed error.

### 6.3 Gate 2 — Surface (weeks 9–12)

F1, F2 (including DataGrid + EntryGrid), F6, **two** reference screens (login, list-with-filters-and-empty-state), G (permission cache + `<Can>` + route table), L1–L2 minimal (shell, auth screens), K1–K3 minimal (error boundary, Sentry, structured logs).

Cut from Gate 2 and deferred: F7's other four screens, F8 Storybook fidelity, L3 dashboards, L4 settings breadth, L5 UI.

Gate 2 exit: a dummy domain page is assembled with zero new primitives.

### 6.4 Gate 3 — Canary 1: Domain 1 (Academic) (weeks 12–15)

Why Domain 1: read-mostly, no files, no offline write, no money, but it exercises permissions, RLS scope (class teacher via streams), the route/nav table, the design system, and the readiness contract. It is also the domain every other one reads.

Gate 3 exit: Domain 1 rebuilt or ported on the foundation, its freeze doc amended, and **every "Proven" done-means from A–G answered with evidence or explicitly re-scoped**. Expect the design system and the permission scope interface to change here. That is the point.

### 6.5 Gate 4 — Canary 2: Domain 5 (Attendance) (weeks 15–20)

The stress test: offline write, per-record conflict merge, the hardest grid, a PDF, readiness, and the `is_exam_period` SQL coupling. Add here: E3 conflict resolvers, H1–H2 (branding, document renderer, PDF via Python), J1–J4 (FastAPI, worker role, job queue, WeasyPrint), I2 (realtime wrapper), L5 (readiness contract), and the v1 offline-queue drain.

Gate 4 exit: a teacher marks a register on a phone in airplane mode, two devices conflict, the merge is correct, the PDF renders with branding, and the job result arrives by realtime. This is the real foundation demo.

### 6.6 Gate 5 — Foundation v1.0 (weeks 20–24)

H3–H4 (XLSX/CSV, import wizard), I1/I3/I4 (notifications, event bus UI, push), F7 full screens, F8, K4–K6, L3–L4, and the **`create:domain` generator + `foundation-lint` + conformance suite** (§7). Freeze the foundation at 1.0 with a compatibility policy.

Then the remaining domains in dependency order: **2 (People) → 3 (Teaching) → 4 (Assessment) → 6 (Supplementary) → 7 (Finance) → 8 (Communication) → 9 (Analytics)**. Note 7 before 8: Finance's event surface feeds Communication, and `DOMAIN_8:150` currently disclaims events, so Communication's port must add consumption.

### 6.7 Timeline reality

| Cut | Calendar (≈2 engineers) | Working domains at end |
|---|---|---|
| Plan as written | 22–30 wks before a domain can start | 0 |
| Re-cut | 12 wks to Canary 1, 20 wks to Canary 2, 24 wks to foundation freeze | 2 |

The re-cut does not finish the nine domains sooner. It makes the foundation *wrong in fewer ways* before seven domains depend on it, and it gives you a demo in month three instead of month seven.

---

## 7. Foundation exit criteria — executable, not documentary

"The foundation is done" should be provable by a command, not by reading A1–A7. Four artifacts:

1. **`pnpm create:domain <slug>`** generates a working domain: migration skeleton (enums → tables → indexes → constraints → RLS → triggers → functions → grants → seed → verify block), typed RPC scaffold, route table entry, nav entry, readiness stub, sync adapter stub, permission entries, a list page, and a conformance test. If the generator cannot produce a domain that passes CI in under a day, the foundation is not done — this is the executable form of "zero infrastructure".
2. **`foundation-lint`** fails the build on: direct `supabase.channel` outside I2; `window.print` outside the print route; any `supabase.storage` call outside H; a new primitive outside F; a domain-local queue/cache; a direct table read across domain boundaries in SQL (parse migrations for `REFERENCES`/`FROM public.<other_domain_table>`); a mutating component without a permission declaration.
3. **Conformance suite** (E6) run per domain adapter: offline, slow, 401, 42501, 22023, 23505, conflict, duplicate idempotency key, cursor regression.
4. **Permission matrix test**: every `(role, permission, scope)` cell asserted in SQL, run as real users (`SET LOCAL role`/`request.jwt.claims` harness), plus catalog↔DB parity.

Add one governance rule: **after Foundation v1.0, the foundation accepts only additive changes for one domain cycle**; breaking changes need a deprecation window and a codemod. Otherwise the foundation becomes the new per-domain churn.

---

## 8. Technical corrections by area

Compressed; each is a specific change to a specific paragraph.

**A1 — Storage & naming.** Fix the bucket name (`suzzie-springs-documents` in v1) and make the prefix registry a table with an owner per prefix, not prose. Migration numbering: pick **one** scheme (Supabase CLI timestamps); "numbered, timestamped" invites collisions. Record the v1 `0001…0036` → new mapping, because `0036_subrole_access_grants.sql` is named in a frozen contract.

**A2 — Permission catalog.** One source of truth, the other generated (catalog in SQL → generate the TS const, or TS → generate the seed). Two hand-maintained copies plus a parity test still drifts between the test run and the deploy. Add a **v1→v2 permission-string map** and a codemod; nine domains hardcode strings in RLS and components. Replace `user_permission_revokes` with a single `permission_grants(effect grant|deny)` + explicit precedence (`deny > grant`, user-level over role-level) — two tables with implicit precedence is where authorization bugs live. Keep v1's semantics that the new model currently drops: active role is global per account, assignments do not union, sub-roles exist (`DOMAIN_0:91`).

**A3 — Offline posture.** Conflict policy per **record** and per **field group**, not per entity (P0-4). Add: cache size budget + eviction (keep current term + last N), TTL semantics, and "what happens at 100% storage". Add the retry taxonomy's *clock source*: server-assigned `changed_at` only.

**B — Tooling.** Add migration lint (destructive DDL requires approval; `CREATE INDEX CONCURRENTLY`; `lock_timeout`), `supabase db reset` timing budget, and a fixture factory (teacher/parent/student/bursar/principal + streams + enrolments) because D-08/D-29 block about a dozen deferred RLS tests across six domains. Do **not** plan Dexie *and* SQLite: two engines means two schemas, two test matrices, and a late discovery that a query only works in one. Use `@capacitor-community/sqlite` everywhere, with jeep-sqlite for web dev, and measure it in Gate 1.

**C — Data layer.** RLS policies should use **uncorrelated scalar subqueries** (planner hoists to an `InitPlan`, evaluated once per statement) rather than a per-row function call; a `has_permission()` call in a policy on a 400-row register is 400 lookups. `SECURITY DEFINER` functions need `SET search_path = ''` and schema-qualified references. Scope resolution is **circular**: `has_permission(uid, 'x', 'stream:...')` needs Domain 1's `streams` and Domain 2's enrolments, which do not exist when C2 lands. Fix: define `scope_resolver` as a registry of domain-registered SQL functions (`scope_stream_contains(uid, stream_id)`), foundation dispatches by `scope_kind`, domains register their implementation at migration time. Without this, C2 either blocks on Domains 1–2 or hardcodes academic tables into the foundation.

**C — Audit.** Insert-only, hash-anchored, typed actor (P0-5). Also: audit *reads* of sensitive documents (report cards, statements), not only writes.

**D — Auth & boot.** Springs ID (P0-3); secure storage plugin, not `Preferences`; JWT 5–15 min; explicit offline grace window (e.g. 14 days of cached session with local biometric, then online re-auth) because rural connectivity will otherwise lock teachers out mid-term; splash hidden on first shell paint *after* `document.fonts.ready`, not merely on DOM ready; named reference device for the 2s budget.

**E — Offline engine.** See P0-4, P0-6, P0-7. Additionally: one batched pull RPC; `Network` API awareness; realtime degrades to polling on 2G; background sync limits (WorkManager/BGTask) documented, because `DOMAIN_8:121` already concedes "delivery is not guaranteed while the app is closed".

**F — Design system.** Build tokens once and generate CSS vars + Tailwind theme + TS const (three hand-maintained copies drift). Add DataGrid/EntryGrid (P1-9), i18n/currency (P1-10), a11y baseline (P1-11), and the form stack decision (react-hook-form + zod) and component API conventions (`forwardRef`, `asChild`, `size`, aria patterns). Two reference screens now, four later — six at full fidelity pre-domain is speculative work that Gate 3 will revise.

**G — Permission engine.** Enforce permissions at the **mutation hook** (`useMutation({ permission })`), not via a lint rule over JSX; a lint rule cannot reliably tell a mutating button from a decorative one, and it will produce exceptions that become the pattern. Add a "permissions may be stale" state when offline (UI hides an action the user actually has → support tickets) with a refresh on reconnect.

**H — Documents.** `window.print()` is not reliable in Android WebView; on device, print must be **PDF job → share sheet / native print** (`@capacitor-community/print`). PDF is the canonical artifact; the print route is a web convenience. WeasyPrint: bundle fonts, expect no flexbox, run in a separate worker process (CPU-bound; do not block the FastAPI loop), size memory for report cards with images. Job payloads carry **references, not PII**. Buckets private, signed URLs short-TTL with `download` disposition, orphan cleanup, and access audit. Test PDFs structurally (page count, extracted text contains name/total), not by pixel diff.

**I — Notifications/realtime.** There is a **collision with Domain 8**. v1 already shipped a "global notification entry point" (`DOMAIN_8:173`) and owns announcements/messages; the plan's I1 `notifications` table plus bell will be a second bell. Define the split explicitly: **system notifications** (events addressed to a user: invoice confirmed, absence recorded) live in I1; **human communication** (announcements, messages, channels) stays in Domain 8; Domain 8 emits system events into I1. Then `DOMAIN_8:150` ("does not publish or consume shared app events") must be amended. Prefer **Broadcast from the database** over Postgres Changes for scale and authorization; private channels + `realtime.messages` policies, not RLS-by-subscriber. Push: token per device, FCM + APNs key, and accept that push is best-effort in this market.

**J — Python.** Separate API process from worker process. Job rows need lease/heartbeat (worker crash must not strand a job), dedupe key, priority, cancel, progress, artifact TTL, dead-letter UI. `pg_notify` payloads are capped (8 KB) and notifications are lost across worker downtime — notify is an optimisation, polling is the guarantee (the plan has both; say which is authoritative). Per-type concurrency limits; CPU-bound renders off the event loop.

**K — Observability.** Error boundaries + Sentry + logs can start at Gate 1/2. Performance budgets need baselines from real pages — set them **after** Canary 1, not before. Add sync telemetry (outbox depth, retry counts, conflict rate, last successful pull per device) — without it, "it works in dev" is the only signal you will have.

**L — Shell.** L5's readiness contract must move to Gate 1/2 (domains 3/4/5/6/7 already have slices waiting on it — `DOMAIN_4:270-273`). One route table drives nav, guards, breadcrumbs, search, and the health registration; if there are two tables they will disagree. Settings should be a registry so domains contribute sections without touching the shell.

**Cross-device design.** Sound overall; four corrections: (1) revocation latency (P0-6); (2) shared staff tablets — one device, many users — `unique(user_id, device_id)` is right, but "sign out everywhere" and the session chip must handle a device that outlives the user's session, and "last activity" must not leak other users' names; (3) capabilities cannot be reliably auto-detected — declare per platform, let the user override, and treat "open on your phone" as a QR/deep-link handoff rather than something the server can guarantee; (4) presence via Supabase Presence for live state, heartbeat table for audit — a 30 s heartbeat per device is fine for 5 devices, wasteful for 50, and presence alone loses history.

---

## 9. Decisions the plan defers implicitly

These are not details; each one changes the build. They need an owner and a date before Gate 1.

1. **Rebuild or port** the nine domains? (Determines whether the freeze docs are specs or constraints.)
2. **Single school per deployment, or multi-tenant?** `school_id` exists everywhere but `ssa_school_id()` implies one school. State it.
3. **Springs ID login** for students/guardians, or email? (P0-3.)
4. **Which domains get offline *write*?** A3 says "per domain", but the answer changes E's complexity by an order of magnitude. Minimum viable guess: attendance, marks, messages. Finance: no.
5. **Reference devices and network floor** for the 2s/4s budgets.
6. **Supabase region + Python host region**, and the measured RTT from Nairobi.
7. **v1 data migration and cutover** — same school, same term, or greenfield? If the school is live, a mid-term cutover changes the entire release plan.
8. **Retention and erasure policy** for student records and financial documents.

---

## 10. Bottom line

Keep the law, keep the register, keep the boot state machine and the conformance harness. Then make four changes:

1. **Put reconciliation first** (A0): nine frozen contracts, one canonical domain numbering, one permission-string map, and an explicit rebuild-vs-port decision per domain.
2. **Specify the three hard mechanisms properly** before E: the change feed + idempotency + version-based conflict resolution; the permission scope resolver registry; and the worker DB role that replaces "trust Python".
3. **Re-cut the sequence around two canary domains**, and move every "proven" exit criterion to a single validation gate after Canary 1.
4. **Make the contract executable**: `create:domain`, `foundation-lint`, conformance suite, permission matrix tests.

The plan's own words are the test: *"If a domain ever needs to figure out how to print, sync, gate access, or notify, the foundation failed."* Today, a domain would still have to figure out how to number a receipt, publish an event, find a student by admission number, get "today", and encrypt a phone. Close those five and the sentence becomes true.
