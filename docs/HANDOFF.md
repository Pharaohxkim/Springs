# HANDOFF — Springs Connect

You are continuing work on **Springs Connect**, a school management app for
Suzzie Springs Academy. This document is a complete briefing for a fresh
chat that has no prior context.

Read this file once. Then start building.

---

## Table of contents

1. What Springs Connect is
2. The seven original problems v1 had (all now solved)
3. Architecture
4. Current repo state
5. The foundation is complete — do not rebuild it
6. Phase M — Slot registry (build this first)
7. The domain roadmap
8. Per-domain checklist (the walk-over test)
9. Working style — how to deliver
10. Key file locations
11. Permission system — how to use it
12. Offline system — how to wire a domain
13. Cross-domain composition — how to use slots
14. Freeze doc format
15. Testing per domain
16. Do-not list
17. ADRs — reference on demand
18. Terminology

---

## 1. What Springs Connect is

A school management platform covering identity, academic structure,
people, teaching, assessment, attendance, supplementary programs,
finance, communication, operations, analytics, and settings. Multi-role
(admin, principal, deputy, bursar, class teacher, subject teacher,
guardian, student, staff), permission-based, offline-first, cross-device
aware, branded documents, real-time.

**Springs Connect v1** was built without a foundation. It shipped 9
domains then hit a wall: offline had to be retrofitted after Domain 8,
permissions were role-hardcoded, exports were per-page hacks, and the UI
felt AI-generated. v1 was abandoned in favor of a fresh start.

**v2 (current)** spent Phases A–L building the foundation first. That is
now complete. Domains 0–11 remain.

---

## 2. The seven original problems v1 had (all now solved)

| Problem | Solution | Phase |
|---|---|---|
| White screen on boot | Boot state machine, splash-first shell, never-blank fallback | D |
| Offline had to be bolted on | Sync engine, three-backend `OfflineStore`, sensitivity classes | E |
| Export/print/import per-page hacks | `DocumentRenderer` + `ExportButton` + `ImportWizard`, shared | H |
| Role-based access limited custom users | Capability-based: `has_permission()` server, `<Can>` / `<ActionButton>` client | C, D, G |
| School system not fully defined | A4 system map: dependency graph, ownership matrix, change propagation | A4 |
| Generic AI-slop UI | "The Register" design system: paper/petrol/brass, Fraunces/PublicSans/JetBrainsMono | A5, F |
| Firebase + blank loader on phone | Capacitor + Tauri + PWA, branded splash, non-blocking Firebase init | B, D |

**Do not relitigate these.** They are solved structurally. If a new
domain feels like it "needs" a different offline model or a different
button style, that's a signal the domain's contract is wrong — not that
the foundation should change.

---

## 3. Architecture

```
┌────────────────────────────────────────────┐
│ React + TS frontend (Vite)                 │
│ ├─ Capacitor target  (Android, iOS)        │
│ ├─ Tauri target      (Windows, macOS, Linux)│
│ └─ Web target        (PWA)                 │
│                                            │
│ OfflineStore per target:                   │
│ ├─ @capacitor-community/sqlite             │
│ ├─ tauri-plugin-sql                        │
│ └─ @sqlite.org/sqlite-wasm (OPFS)          │
└──────────────────┬─────────────────────────┘
                   │ Supabase JS (user JWT)
                   ▼
┌────────────────────────────────────────────┐
│ Supabase                                   │
│ ├─ Auth                                    │
│ ├─ Postgres + RLS + RPCs                   │
│ ├─ Realtime                                │
│ ├─ Storage (bucket: suzzie-springs-documents)
│ └─ Edge Functions (Deno)                   │
└──────────────────┬─────────────────────────┘
                   │ HTTP + pg_notify + job queue
                   ▼
┌────────────────────────────────────────────┐
│ Python compute plane (FastAPI + worker)    │
│ ├─ PDF (WeasyPrint + Jinja2)               │
│ ├─ XLSX (openpyxl)                         │
│ ├─ CSV validate (pandas)                   │
│ ├─ Bulk imports                            │
│ ├─ Push fan-out (FCM)                      │
│ └─ Scheduled jobs (via pg_cron → jobs table)
└────────────────────────────────────────────┘
```

**Service-role discipline:** Python has the Supabase service-role key
(bypasses RLS). Every DB write from Python goes through an allowlisted
module in `backend/app/db/ops/`. `backend/tests/test_allowlist.py`
enforces this. Do not bypass it.

---

## 4. Current repo state

```
springs/
├── frontend/           React 19 + TS + Vite 6 + Capacitor 6 + Tauri 2
│   ├── src/
│   │   ├── app/        App, AppShell, TopBar, NavRail, MobileTabBar, registration/
│   │   ├── foundation/ ALL foundation code (auth, boot, offline, permissions,
│   │   │               design, sync, documents, exports, imports, realtime,
│   │   │               notifications, branding, jobs, observability, analytics,
│   │   │               feature-flags, health, settings, home, session, school, routing)
│   │   ├── domains/    Domain code (empty except `_smoke`)
│   │   ├── pages/      Route pages (Login, Home, 403, 404, reference/*)
│   │   ├── lib/        supabase.ts
│   │   └── types/      Generated supabase.ts
│   ├── package.json
│   ├── vite.config.ts
│   ├── tailwind.config.ts
│   └── .ladle/         Storybook config
├── backend/            Python 3.12 + FastAPI + worker
│   ├── app/
│   │   ├── api/        /health, /version
│   │   ├── jobs/       Worker + handlers (render_pdf, render_xlsx, send_push,
│   │   │               cleanup_notifications)
│   │   ├── db/ops/     Allowlisted DB access (branding, jobs, notifications,
│   │   │               devices, exports)
│   │   ├── imports/    Student + opening-balances importers
│   │   ├── render/     PDF (WeasyPrint) + XLSX (openpyxl)
│   │   └── templates/  document.html, _block.html, pdf.css, fonts/
│   ├── tests/
│   ├── pyproject.toml
│   └── fly.toml
├── supabase/
│   ├── migrations/     0001–0012 (foundation, applied)
│   ├── seed.sql        Dev seed (test user: admin@springs.test / TestPass123!)
│   ├── tests/          verify_*.sql
│   └── templates/      domain_migration_template.sql, verify_template.sql
├── scripts/            gen-types.sh, gen-permission-seed.ts, fetch-fonts.sh,
│                       check-budgets.mjs
├── docs/
│   ├── adr/            A1–A7 (frozen)
│   ├── freeze/         v1 freeze docs (reference only)
│   ├── adding-a-domain.md
│   └── HANDOFF.md      (this file)
└── package.json        Root tooling (concurrently, tsx)
```

**Migrations applied:** 0001–0012.
**Next domain migration:** 0013.

---

## 5. The foundation is complete — do not rebuild it

| Phase | Delivered |
|---|---|
| A | A1–A7 ADRs |
| B | Monorepo, tooling, CI |
| C | Permissions tables, `has_permission()`, session tables, migration template |
| D | Boot pipeline, auth, cross-device sessions, idle lock + biometric, route guards |
| E | Sync engine, three backends, outbox, sensitivity, conformance tests |
| F | Design system (20+ primitives, overlays, feedback states), reference screens |
| G | Realtime permission invalidation, `<ActionButton>`, `<Cannot>`, ESLint rule |
| H | BrandingProvider, DocumentRenderer, ExportButton, ImportWizard, jobs table |
| I | Notifications, realtime wrapper, cross-device event bus, presence, push token |
| J | Python worker, PDF/XLSX render, bulk importer, fly.toml, CI deploy |
| K | Error boundary, Sentry, structured logging, analytics, feature flags, CI budgets |
| L | App shell, health dashboard, settings shell, home widgets, walk-over test |

**Do not modify anything in:**
- `frontend/src/foundation/**`
- `frontend/src/app/**`
- `backend/app/db/ops/__init__.py` (allowlist)
- Migrations `0001_*` through `0012_*`

**You will modify (adding only):**
- `frontend/src/foundation/routing/routes.ts` (one line per top-level route)
- `frontend/src/domains/<name>/**` (new domain folder)
- `supabase/migrations/NNNN_<name>.sql` (new migration)
- `supabase/tests/verify_<name>.sql` (new verify)
- `docs/freeze/DOMAIN_<n>_FROZEN.md` (new freeze doc)
- `docs/adr/A6-inter-domain-register.md` (new dependencies)

**Before Domain 0**, build Phase M — the slot registry (see below).
This is the last foundation addition.

---

## 6. Phase M — Slot registry (build this first)

The last foundation piece. Small — one foundation module, one
`<DetailSlots>` component, three registries, one migration not needed.

Purpose: cross-domain UI composition without cross-domain imports. A
domain provides a *slot* (a named location). Another domain registers a
*contribution* (a component) into it. The domain that owns the slot
never imports the domain that fills it. Adding/removing a contribution
requires zero changes to the slot owner.

Same pattern as `registerReadiness`, `registerSettingsSection`,
`registerHomeWidget`. That's not coincidence — this is the fifth
application of the same discipline.

**Files to build (all under `frontend/src/foundation/slots/`):**

- `types.ts` — `SlotContext`, `DetailSectionContribution`, `DetailTabContribution`, `DetailActionContribution`
- `registry.ts` — `registerDetailSection`, `registerDetailTab`, `registerDetailAction`, plus getters `getDetailSections(entity)`, `getDetailTabs(entity)`, `getDetailActions(entity)`
- `components/DetailSlots.tsx` — renders sections, tabs, and actions for a given entity, filtered by permission
- `index.ts` — barrel

**The `SlotContext` shape:**

```ts
export interface SlotContext {
  entity: string;
  entityId: string;
  entityData?: unknown;
}
```

Every contribution is a React component that takes `SlotContext` as
props. `entityData` is the parent entity object the owning domain has
already fetched — so contributions get the row for free without
re-fetching it.

**How a slot owner uses it:**

```tsx
// Domain 2's StudentProfilePage.tsx
<DetailSlots entity="student" entityId={student.id} entityData={student} />
```

**How a contributor registers:**

```ts
// Domain 7's register.ts
registerDetailTab({
  entity: 'student',
  domain: 'finance',
  tabId: 'finance-statement',
  label: 'Fee statement',
  order: 200,
  permission: 'finance.statement.read',
  component: StudentFinanceTab,
});
```

**Rules:**

1. The registry filters by permission — a contribution whose
   `permission` the caller lacks does not render.
2. Order is ascending — lower `order` renders first. Convention: 100
   for primary content, 200+ for secondary.
3. Every detail page in every domain renders `<DetailSlots>` at least
   once. Empty slots are invisible. Default is "always render."
4. Contributions never mutate `entityData` — it's read-only context.

**Validation for Phase M:**

- [ ] A detail page without any registered contributions renders
      cleanly — no empty containers, no headers, no orphaned whitespace
- [ ] Register a fake contribution, verify it renders
- [ ] Unregister, verify it disappears
- [ ] A contribution with a permission the caller lacks does not render
- [ ] `git diff --stat` after adding a new slot contribution shows only
      the contributor's `register.ts` — no changes to the slot owner

Once Phase M passes, proceed to Domain 0.

---

## 7. The domain roadmap

| # | Code | Label | Depends on |
|---|---|---|---|
| 0 | identity | Identity & Access | none |
| 1 | academic | Academic Structure & Calendar | 0 |
| 2 | people | People | 0, 1 |
| 3 | teaching | Teaching | 0, 1, 2 |
| 4 | assessment | Assessment & Exams | 0, 1, 2, 3 |
| 5 | attendance | Attendance & Registers | 0, 1, 2, 3 (+4 soft) |
| 6 | supplementary | Supplementary & Activities | 0, 1, 2 (+5 soft) |
| 7 | finance | Finance & Fee Management | 0, 1, 2 |
| 8 | communication | Communication | 0, 1, 2 |
| 9 | operations | Operations | 0 |
| 10 | analytics | Analytics | everything |
| 11 | settings | Settings | none |

**Recommended order:** A4 numbering (0 → 11). Any order works because
every domain uses graceful fallbacks for downstream dependencies. But
A4 numbering minimizes slot-stub churn. Domains 0, 1, 2 must be first
— every domain imports them.

**What each domain ships:**

- `src/domains/<code>/**` (full domain, with `register.ts`)
- `supabase/migrations/NNNN_<code>.sql` (schema + RPCs)
- `supabase/tests/verify_<code>.sql` (structural checks)
- `docs/freeze/DOMAIN_<n>_FROZEN.md` (freeze doc)
- One or more route entries in `src/foundation/routing/routes.ts`
- Permission additions in the domain's migration (per `A2`)

---

## 8. Per-domain checklist (the walk-over test)

Adding a domain touches **only** these files:

1. `src/domains/<code>/` — new folder
2. `src/foundation/routing/routes.ts` — one line per top-level route
3. `supabase/migrations/NNNN_<code>.sql` — new migration
4. `supabase/tests/verify_<code>.sql` — new verify script
5. `docs/freeze/DOMAIN_<n>_FROZEN.md` — freeze doc
6. `docs/adr/A6-inter-domain-register.md` — dependency entries

**Nothing else.** No changes to `src/app/**`, no changes to
`src/pages/**`, no changes to `src/foundation/**` (other than the route
table), no changes to other domains.

If the diff shows anything else, the foundation has regressed — stop
and fix it before continuing.

**The domain's `register.ts` (auto-discovered at boot):**

```ts
import { registerSyncAdapter } from '@/foundation/offline/adapters';
import { registerReadiness } from '@/foundation/health';
import { registerSettingsSection } from '@/foundation/settings';
import { registerHomeWidget } from '@/foundation/home';
// Phase M additions:
// import { registerDetailSection, registerDetailTab } from '@/foundation/slots';

export function register(): void {
  registerSyncAdapter(domainSyncAdapter);
  registerReadiness(domainReadinessSlice);
  registerSettingsSection({
    id: 'domain-code',
    label: 'Domain Name',
    order: 100,
    permission: null,
    component: DomainSettingsSection,
  });
  registerHomeWidget({
    id: 'domain-code.widget',
    domain: 'domain-code',
    order: 100,
    permissions: ['domain.feature.read'],
    component: DomainHomeWidget,
  });
}
```

`src/app/registration/domains.ts` globs `src/domains/*/register.ts` and
calls each `register()` once at boot. Zero wiring per domain in the
app.

---

## 9. Working style — how to deliver

The user has established a specific delivery style across Phases A–L.
**Preserve it exactly.**

- **Full files, never snippets.** No "add this to the existing file."
  If a file changes, the entire file comes back in a code block with
  its path as a header.
- **No `// ... unchanged` markers.** The receiver must copy-paste
  without guessing.
- **Every phase/domain ends with a numbered validation checklist.**
  Ordered, reproducible, unambiguous.
- **Every domain ends with a freeze doc** in the v1 format.
- **Progress reports in prose**, not bullet-heavy summaries.
- **Decisions are stated up front** before code is written, with a
  short rationale.
- **Deferred items are documented**, not silently skipped.
- **No placeholders.** If a component is being built, it's complete. If
  it's deferred, it's named in the "Deferred" section of the freeze doc.

If the user says "proceed to X" without further instruction, use this
style as the template.

---

## 10. Key file locations

**Frontend foundation:**
- `frontend/src/foundation/permissions/` — catalog, roles, `<Can>`, `<Cannot>`, `<ActionButton>`, `useCan`, `useMyPermissions`
- `frontend/src/foundation/offline/` — engine, backends, outbox, cache, adapters registry
- `frontend/src/foundation/sync/` — `<SyncProvider>`, `<SyncPill>`, `<SyncDetailSheet>`
- `frontend/src/foundation/design/` — all primitives, overlays, navigation, feedback
- `frontend/src/foundation/documents/` — `<DocumentRenderer>`, `<PrintButton>`, `PrintRoute`
- `frontend/src/foundation/export/` — `<ExportButton>`, `downloadCsv`, `useDownloadFromJob`
- `frontend/src/foundation/imports/` — `<ImportWizard>`, `parseCsv`
- `frontend/src/foundation/realtime/` — `<SessionChannelProvider>`, `useCrossDeviceEvent`
- `frontend/src/foundation/notifications/` — bell, sheet, hooks
- `frontend/src/foundation/branding/` — `useBranding`
- `frontend/src/foundation/health/` — readiness registry, health page
- `frontend/src/foundation/settings/` — settings sections registry, `SettingsLayout`
- `frontend/src/foundation/home/` — home widget registry
- `frontend/src/foundation/session/` — devices, sessions, presence, `SessionChip`
- `frontend/src/foundation/routing/` — `routes.ts`, `RouteGuard`, `useBreadcrumbs`
- `frontend/src/foundation/observability/` — error boundary, logger, capture
- `frontend/src/foundation/analytics/` — event catalog, `track`
- `frontend/src/foundation/feature-flags/` — `useFeatureFlag`

**App shell:**
- `frontend/src/app/App.tsx` — route composition, error boundary
- `frontend/src/app/shell/AppShell.tsx` — persistent shell
- `frontend/src/app/shell/TopBar.tsx` — top bar
- `frontend/src/app/registration/domains.ts` — domain auto-discovery

**Backend:**
- `backend/app/main.py` — FastAPI app
- `backend/app/jobs/worker.py` — job worker
- `backend/app/jobs/handlers/` — job handlers
- `backend/app/db/ops/` — allowlisted DB operations
- `backend/app/render/pdf.py` + `xlsx.py` — render engines
- `backend/app/templates/document.html` + `pdf.css` — PDF template

**Supabase:**
- `supabase/migrations/` — 0001–0012 applied
- `supabase/templates/domain_migration_template.sql` — copy this for new domains
- `supabase/tests/verify_*.sql` — verify scripts

**Scripts:**
- `scripts/gen-types.sh` — regenerates `frontend/src/types/supabase.ts`
- `scripts/gen-permission-seed.ts` — regenerates `0004_permission_seed.sql` from `catalog.ts`

---

## 11. Permission system — how to use it

**Server side — `has_permission`:**

```sql
-- In every RPC that mutates:
if not public.has_permission(auth.uid(), 'domain.thing.action') then
  raise exception 'Missing domain.thing.action' using errcode = '42501';
end if;

-- In every RLS policy (wrap in subquery for performance):
create policy <name> on public.<table>
  for select using (
    (select public.has_permission((select auth.uid()), 'domain.thing.read'))
  );
```

**Client side — `<Can>`, `useCan`, `<ActionButton>`:**

```tsx
import { Can } from '@/foundation/permissions';
import { ActionButton } from '@/foundation/permissions';
import { useCan } from '@/foundation/permissions';

// Conditional render
<Can permission="finance.invoice.create">
  <CreateInvoiceButton />
</Can>

// Mutation button
<ActionButton permission="finance.payment.confirm" onClick={handleConfirm}>
  Confirm payment
</ActionButton>

// Hook
const { allowed } = useCan('finance.invoice.read');
```

**Adding a new permission:**

1. Add to `frontend/src/foundation/permissions/catalog.ts`
2. Run `npm run gen:permission-seed` — regenerates migration 0004
3. Add the domain's own migration to grant it to the appropriate roles
   (or just seed from `catalog.ts` in a new migration — depends on the
   domain)
4. Use it in `<Can>` / `<ActionButton>` / route table
5. Use it in RLS / RPC guards on the server

**Scoped permissions** (stream-scoped, subject-scoped) exist in the
schema but are not yet used. Use `global` scope for all v2 domains
until a real need arises.

---

## 12. Offline system — how to wire a domain

**Read caching (all domains benefit automatically):**

```tsx
import { useOfflineQuery } from '@/foundation/offline/hooks/useOfflineQuery';

const query = useOfflineQuery<Invoice[]>({
  queryKey: ['finance', 'invoices', termId],
  queryFn: () => fetchInvoices(termId),
  cache: { domain: 'finance', entity: 'invoices', id: termId, ttl_s: 3600 },
  staleTime: 30_000,
});
```

`useOfflineQuery` reads from the SQLite cache when offline and
stale-while-revalidates when online. Works transparently for all reads.

**Write queueing (only domains with offline writes):**

```tsx
import { useOfflineMutation } from '@/foundation/offline/hooks/useOfflineMutation';

const save = useOfflineMutation({
  domain: 'finance',
  action: 'record_payment',
  sensitivity: 'critical', // never auto-replays without user confirmation
  mutationFn: async (input) => { /* ... */ },
  invalidateKeys: [['finance', 'invoices']],
});
```

**Sensitivity classes:**

| Class | Auto-replays? | Used for |
|---|---|---|
| `routine` | Yes, silently | Attendance marks, message send, draft saves |
| `elevated` | Yes, with conflict resolution | Exam mark entry, invoice drafts |
| `critical` | **No.** Queued, user confirms on reconnect | Payment confirm, refund, publish, discount, term close |

**Registering a sync adapter (only domains with offline writes need
push):**

```ts
// src/domains/finance/register.ts
import { registerSyncAdapter } from '@/foundation/offline/adapters';
import { financeSyncAdapter } from './sync.adapter';

export function register(): void {
  registerSyncAdapter(financeSyncAdapter);
}
```

```ts
// src/domains/finance/sync.adapter.ts
export const financeSyncAdapter: SyncAdapter = {
  domain: 'finance',
  version: 1,
  queryKeyPrefixes: [['finance']],
  async pullTick() {
    const { data } = await supabase.rpc('pull_tick', { p_domain: 'finance' });
    return data;
  },
  async push(item) {
    // Route by item.action to the right RPC. Classify errors:
    // - 42501 → 'auth'
    // - 22023, 23514, 02000 → 'validation'
    // - 23505 → 'conflict'
    // - 5xx → 'server'
    // - fetch fail → 'network'
  },
};
```

**Which domains have offline writes (per A3):**

- Domain 2 (People): admin edits — `routine`
- Domain 4 (Assessment): marks entry — `elevated`
- Domain 5 (Attendance): attendance marks — `routine`; submit — `elevated`
- Domain 6 (Supplementary): session attendance — `routine`; payment confirm — `critical`
- Domain 8 (Communication): message send — `routine`

All other domains are reads-only offline. Reads work; writes require
online.

---

## 13. Cross-domain composition — how to use slots

**(To be built in Phase M. Present the discipline now so domains use
it from day one.)**

**Owner rule:** every detail page renders `<DetailSlots>` at least
once, even if no contributions exist yet.

```tsx
// Domain 2's StudentProfilePage.tsx
<DetailSlots entity="student" entityId={student.id} entityData={student} />
```

**Contributor rule:** register from your `register.ts`, never from a
consumer's page.

```ts
// Domain 7's register.ts
registerDetailTab({
  entity: 'student',
  domain: 'finance',
  tabId: 'finance-statement',
  label: 'Fee statement',
  order: 200,
  permission: 'finance.statement.read',
  component: StudentFinanceTab,
});

registerDetailSection({
  entity: 'student',
  domain: 'finance',
  order: 300,
  permission: 'finance.statement.read',
  component: StudentFinanceSummaryCard,
});
```

**Data dependencies (server side):**

- **Reads** — direct SQL query. Add FKs for integrity but don't import
  client-side.
- **Writes** — call the owning domain's RPC, guarded:

```sql
if exists (select 1 from pg_proc where proname = 'domain_b_rpc') then
  perform public.domain_b_rpc(...);
end if;
```

**Client-side data dependencies (rare, discouraged):**

If Domain 2 absolutely must call `useStudentAttendanceAggregate` from
Domain 5, the answer is **don't** — register a slot and let Domain 5
render. If Domain 5 doesn't exist yet, the slot stays empty. Domain 2
never imports Domain 5.

---

## 14. Freeze doc format

Every domain ends with `docs/freeze/DOMAIN_<n>_FROZEN.md`. Follow the
v1 format (`docs/freeze/DOMAIN_5_FROZEN.md` in the repo is a good
reference). Structure:

```
# Domain N — Name — FROZEN

**Status:** Frozen at **v1.0.0**
**Frozen on:** [DATE]
**Freeze authority:** [NAME]

## What this means
[What's locked, what changes require version bumps]

## Verified invariants
### Schema
### Functional assertions
### RLS tests (all green, or explicitly deferred)
### Boundary audit (no deep imports, no cross-domain leakage)

## Public API (v1.0.0)
Types / Hooks / Components / Rules / Readiness checks / Constants / Version

## Cross-domain table reads (documented exceptions)
[Any reads of another domain's tables that bypass the barrel]

## What Domain X inherits
[Per downstream domain]

## Deferred items (documented, not blocking)

## Downstream consumers of this domain

## Revision history
```

---

## 15. Testing per domain

Before freezing a domain:

- [ ] `npm run typecheck` — clean
- [ ] `npm run lint` — clean
- [ ] `npm run test:run` — domain tests pass
- [ ] `supabase db reset` — migration applies cleanly
- [ ] `supabase db execute --file supabase/tests/verify_<name>.sql` — passes
- [ ] `npm run check:budgets` — under budget
- [ ] Manual walkthrough of every page as admin and (where applicable) as a non-admin role
- [ ] Freeze doc's RLS tests: all green or explicitly deferred with reason
- [ ] Walk-over diff: only domain folder + route table + migration + verify + freeze doc

---

## 16. Do-not list

- Do not modify `frontend/src/foundation/**` (except adding route lines to `routing/routes.ts`)
- Do not modify `frontend/src/app/**`
- Do not modify foundation migrations `0001`–`0012`
- Do not bypass `has_permission` on the server
- Do not import another domain's internals (barrel only, and prefer slots)
- Do not add a state library (only React Query)
- Do not use CSS outside the token system (see `A5` for tokens)
- Do not use gradients, glow, glassmorphism, emoji in product UI
- Do not add a color outside the token palette
- Do not skip the validation checklist
- Do not use `// ... unchanged` in delivered files
- Do not rebuild anything from Phases A–L

---

## 17. ADRs — reference on demand

The user's repo has A1–A7 in `docs/adr/`. They are frozen reference
documents. Ask the user to paste **only the section you need** when you
need it:

- **A1 — Architecture** — when you need the full topology, storage
  layout, naming conventions, versioning rules, deploy targets
- **A2 — Permission Catalog** — when you need the full permission
  list, role bundles, or grant/revoke authority rules
- **A3 — Offline Posture** — when you need the per-domain posture
  table, retry class taxonomy, conflict policy
- **A4 — School System Map** — when you need the dependency graph,
  entity ownership matrix, change propagation table, lifecycle diagrams
- **A5 — Design Tokens** — when you need precise color, spacing,
  typography, motion values
- **A6 — Inter-Domain Register** — when tracking dependencies across
  domains (this should be pasted with the handoff)
- **A7 — Repo Conventions** — when unsure where a file goes

**Do not ask the user to paste all of A1–A7 at once.** Paste on
demand.

---

## 18. Terminology

| Term | Meaning |
|---|---|
| **Phase A–L** | Foundation build (complete). |
| **Phase M** | Slot registry. Last foundation addition. Build before Domain 0. |
| **Domain 0–11** | The app domains (Identity through Settings). |
| **Freeze doc** | `DOMAIN_<n>_FROZEN.md`. Per-domain lock contract. |
| **Walk-over test** | Proof that adding a domain touches only the domain + route table + migration + verify + freeze doc. |
| **The Register** | Design direction. Paper/petrol/brass palette. Fraunces/PublicSans/JetBrainsMono. |
| **Sensitivity** | Offline write classification (routine/elevated/critical). |
| **Slot** | Extension point for cross-domain UI. Phase M. |
| **Registry** | A Map in foundation that domains register into. Four exist (readiness, settings, home widgets, sync adapters). Phase M adds detail slots. |
| **`register.ts`** | Per-domain boot hook. Auto-discovered by `import.meta.glob`. |
| **`verify_<name>.sql`** | Structural verification script per domain. |

---

**Foundation is done. Phase M is small. Domains start after that.**

Welcome aboard. Build well.