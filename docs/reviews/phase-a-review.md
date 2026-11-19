# Phase A review — A5 first, then the cross-document defects

**Reviewed:** `docs/adr/A1`–`A7` (all seven).
**Status:** A1, A4, A6, A7 are close. A2 and A3 each carry one decision that will become code if it isn't changed now. **A5 is marked Accepted but is not lockable yet** — five colour pairs fail the contrast the document itself implies, and the login screen still encodes the auth model that A1 never adopted.
**Bottom line:** Phase A is ~95% done. The delta is small and cheap: about ten edits to A5, three sentences to A2/A3, one ownership decision in A4, and an arrow pass in A6. Do that before Phase B, because B will hard-code these decisions into tooling.

---

## 1. A5 — what to keep

Do not let the fixes below obscure that the direction is right and specific:

- The Register as a metaphor, and "institutional clarity with warmth" as the test.
- Borders and paper tone carrying hierarchy instead of shadows. Correct for the product and cheap on low-end GPUs.
- Stamp badges instead of pills — the most distinctive single choice in the document.
- Mono/tabular figures for money and IDs.
- Print as an artifact of the same system.
- Light-only in v1, stated as a decision rather than an omission.
- "No color outside the token set, unless added by revision" — the rule that makes the rest enforceable.

---

## 2. A5 — measured contrast (fix before Accepted)

Thresholds: 4.5:1 body text; 3:1 large text and UI boundaries (WCAG 2.1 AA, 1.4.3 and 1.4.11).

| Pair as specified | Measured | Verdict |
|---|---|---|
| `--ink` on `--paper` | 15.59 | Pass |
| `--ink-muted` on `--paper` | 6.42 | Pass |
| `--petrol` on `--paper` | 10.66 | Pass |
| `--ink-inverse` on `--petrol` | 11.42 | Pass |
| `--state-ok` on `--paper` | 5.37 | Pass |
| `--state-danger` on `--paper` | 6.09 | Pass |
| `--ink-faint` #8B8378 on `--paper` | **3.27** | **Fail** — token is documented for "meta", which is text |
| `--brass` #A87537 on `--paper` | **3.48** | **Fail** — token is documented for "links" |
| `--brass` on `--paper-raised` | **3.73** | **Fail** — same use |
| `--brass` on `--brass-soft` (tags) | **2.94** | **Fail** — below even 3:1 |
| `--brass-hover` #B88444 on `--paper` | **2.86** | **Fail, and worse on hover than at rest** |
| `--state-warn` = `--brass` on `--paper` | **3.48** | **Fail** as warning text |
| `--paper-sunk` vs `--paper` | **1.09** | Input wells effectively invisible |
| `--line` on `--paper` | **1.35** | Cannot carry a form boundary |
| `--brass` focus ring on `--petrol` | 3.06 | Passes 3:1, tight |
| `--brass` (3px selection rule) on `--brass-soft` | 2.94 | **Fail** as a state indicator |

The pattern is the ochre trap: the warm mid-tones sit at 2.9–3.7, above the UI minimum and below the text minimum. Brass is doing four jobs (link, warning, focus, selection) and fails three of them.

### Patch table

| Token | Now | Change to | Measured | Reason |
|---|---|---|---|---|
| `--brass-text` | — (brass reused) | **#7A5220** | 6.00 on paper, 5.07 on brass-soft | Text, links, tag labels, stamp text |
| `--brass-text-hover` | #B88444 | **#6E4A1B** | 6.90 on paper | Hover must darken, not lighten |
| `--brass` | #A87537 | keep | 3.48 | Rules, focus ring, large numerals, 3px indicators only |
| `--brass-soft` | #E9DCC2 | keep | — | Only with brass-text or ink on top |
| `--ink-faint` | #8B8378 | **#6E665B** | 4.94 | Meta and captions are text |
| `--ink-disabled` | — | **#8B8378** | 3.27 | Disabled is exempt; name it separately |
| `--line-input` | — (`--line`) | **#857A65** | 3.69 on paper, 3.38 on sunk | Form boundaries, WCAG 1.4.11 |
| `--state-warn` | #A87537 | **#8A5720** | 5.29 | Distinct from link/focus; warning text passes |

Also fix these two usage rules:

- Selection indicator: `--brass-text` 3px rule on `--brass-soft` (5.07), not `--brass` (2.94).
- Stamp badge: `--brass-text` at **12 px minimum**, `--ink` 1px border, and **no rotation inside tables** (a rotated 1px border antialiases to blur at 12 px). Rotation belongs on the document-level stamp only, where it prints at 300+ dpi.

Add a rule to A5: **every token that can carry text must list its measured ratio against every surface it sits on.** That table is what prevents the next regression, not the prose.

---

## 3. A5 — the three questions you asked

### Fraunces: too warm?
Not at display sizes; yes at 20–24 px. At 36 px, 500 weight, `wonk` and `soft` at 0, it reads institutional-warm. At 20–24 px — which is exactly where `h3`/`h4` sit — the high-contrast strokes thin out and it tips toward "boutique café". On a 6-bit Android panel it is worse. **Keep it, confine it:** display/h1/h2, document titles, empty-state headings, the login heading. Never `h3`/`h4`, never section headers, never labels, never numbers. Set `opsz` to the rendered size rather than leaving it at default. Test three strings at 30 px before locking: "Fee Structure", "Report Card", "Supplementary".

### Petrol: too dark?
The colour is not too dark (10.66:1); the *area* is. A full-height petrol sidebar in an otherwise paper app is a large dark slab that reads as SaaS admin, and it fights the paper metaphor the rest of the document is built on. Two viable options:

- **Recommended:** `--paper-sunk` sidebar (#EDE5D6) with `--ink` text (9.75:1) and a petrol top bar, brass 3px active rule. Keeps the paper world continuous, makes the crest read, and is easier on the eye in sunlight.
- Acceptable alternative: petrol sidebar, but only if the top bar is paper and the sidebar is narrow. A petrol sidebar *and* a petrol top bar is too much dark mass.

Prototype both on the student list before choosing. This is a 20-minute test and it changes the whole feel.

### Ruled lines: too much?
Currently on seven surfaces: section separators, empty-state background, login watermark, form section headers, ledger entries, table rows, print rules. That is over your own <10% budget. Split the token:

- **Structural** (`--line` 1px): table rows, input boundaries (via `--line-input`), card borders, dividers. Functional, cheap, invisible when done right.
- **Motif** (`--rule-motif`, a low-opacity `--line`): login watermark, empty state, at most one section-header treatment. Two surfaces, not four.

Do not express the motif as `opacity: 0.08` on `--line`: composited on paper it lands near #DED7C9 and disappears on cheap panels. Define it as a token you can tune per target.

---

## 4. A5 — remaining defects

1. **Login still says "email/password inputs" and a magic-link text link.** v1 logs in with a Springs ID; `get_email_by_springs_id` is anon-callable and the freeze contract is built on it. This is the third document where the auth model drifts, and now it is in an Accepted one. Rewrite the screen: mono Springs ID field with format hint, "Forgot your ID?", staff magic-link as secondary, error state for locked/inactive.
2. **Invoice number in Fraunces (screen 5) contradicts "IDs in JetBrains Mono."** Every identifier is mono; the invoice *title* can be Fraunces.
3. **Stamps for every status.** "PAID / PUBLISHED / OVERDUE" are terminal document states and deserve a stamp. `active`, `draft`, `scheduled` do not — stamping every row turns the table into noise. Use stamps for terminal/stamped states only; transient workflow states get text plus a small mark.
4. **Error shake** (±4 px, 3 cycles) contradicts "no bounce" and is a vestibular/accessibility smell. Replace with a field ring, inline message, and focus move. Keep the error haptic.
5. **Press "shadow collapse (elev drops one step)" is undefined** — buttons and cards carry no shadow here. Define pressed as `--petrol-press` (already a token) plus `scale(0.98)`; drop the shadow language.
6. **Navigation is a full-width slide.** At 200 ms it is better than 320, but on native use the platform transition (Android predictive back and the iOS edge swipe will fight a custom slide), and on web use 8–12 px translate plus fade. Add a scroll-restoration rule per route.
7. **Money rules are incomplete.** A5 covers alignment and separators but not negatives (credit notes, refunds), zero, null ("—" not "KES 0.00"), rounding, or overflow. A school finance UI meets all five in week one.
8. **Missing token categories:** a semantic layer (`--surface-page`, `--text-primary`, `--border-input`, `--action-primary-bg`) mapping to primitives — without it, "dark mode later" is a find-and-replace across nine domains; z-index scale; breakpoints; container widths; icon sizes (16/20/24) and stroke width; border widths; opacity scale; **touch target minimum 44 px**; `color-scheme: light`.
9. **No accessibility section.** A5 is the right place for: the measured-ratio table, 1.5× font-scale tolerance, the 44 px minimum, `aria-live` on the sync pill, and "stamp labels are real text, not images."
10. **`--paper-inverse` duplicates `--ink`**, and its comment says "hero" while the direction forbids hero sections. Remove it.
11. **Print:** a full-page #FAF7F0 tint does not save ink — it is full coverage in a lighter colour. Use white body, a warm header band, and brass rules. Add `--brass-print` (start at #8C5A1E); #A87537 prints muddy in CMYK. Add `@page` size/margins, crest safe area, embedded fonts, and the statement that WeasyPrint is canonical and browser print is a preview. A5 currently has no `@page` rules at all.
12. **`foundation/design/tokens.ts` "mirrors A5"** (A7) — mirrors drift. Make one source (A5 or a tokens JSON) generate CSS variables, the Tailwind theme, the TS const, and the WeasyPrint variables.

---

## 5. Cross-document defects

These are not style notes; each will produce code if left.

**X-1. `school_profile` has two owners.** A4's ownership matrix gives it to Domain 0 (`profiles, school_profile, role tables | 0`); A4's numbering table says Domain 11 owns "school profile, branding, cross-domain config". A2 has `identity.school_profile.read/manage` under Domain 0 **and** `settings.branding.manage` under Settings. A1's `BrandingProvider` (H1) expects one source. Pick one — Settings (11) is the better home, since branding is cross-domain config and needs `settings_*` — then delete `identity.school_profile.*` or explicitly re-home it.

**X-2. A2 defers scope to v0-global, but the first ported domains need it immediately.** `class_teacher` "read own stream", `subject_teacher` "read own allocation", `guardian` "own children", `student` "own data" are stream/subject/self scopes, and the v1 RLS tests (2.14, 3.13, 4.14, 5.15, 5.16) are written against them. Global-only v0 means either those roles get broad access or every domain ports with a stub. Scope must be in v0, at least for `stream`, `subject`, and `self`. Also missing from A2: the active-role switch and `sub_role` semantics from v1 DOMAIN_0 2.1.0 ("assignments do not union permissions", switching is global per account), and a `reason` column on grants (the v1 contract requires one). And `has_permission` memos via `pg_temp` — under PgBouncer transaction pooling that cache is per *backend*, not per request; key it by `(uid, perm, scope)` and clear it, or drop the memo.

**X-3. A3's local schema has no `user_id`, and stores the session in plaintext.** `cache_entities` and `outbox` are keyed by `(domain, entity, id)` and `id` only. On a shared staff tablet, the next user inherits the previous user's cached guardians, balances and marks, and a queued write replays under the wrong actor. Add `user_id` to both, filter every read by the current session, and wipe on account switch. `session_cache` in SQLite is the P0-6 problem again: tokens belong in a Keystore/Keychain-backed store, never in SQLite, and the DB needs SQLCipher (or an explicit written acceptance), `allowBackup=false`, and a remote-wipe flag. Sensitivity is still declared client-side ("decided by the domain at enqueue time") — a stale bundle can downgrade `confirm_payment` to `routine`; move the mapping to a server `sync_actions` table and generate the client map. Also absent: an idempotency key on the server (the `id` uuidv7 is the natural key — say so and enforce uniqueness), `depends_on` to avoid head-of-line blocking, and a cash-at-the-gate policy (a bursar with no signal cannot receipt cash today).

**X-4. A6 still mixes arrow directions and under-declares the foundation.** D-01 (`1 → 2`) and D-05 (`4 ← 5`) and D-11 (`6 ← 1`) cannot all be read the same way. Pick `consumer → provider` and rewrite. The F-series has no entry for: domain event bus (which A4 rules 2–3 rely on, and D-11/D-19 need before Domain 8), numbering service (`SSA-INV`/`SSA-RCP`/Springs IDs — three implementations already exist in v1), error-code registry, global search, "today"/clock, retention, backup/PITR, i18n, accessibility, `EntryGrid`, encryption/remote wipe. D-06/D-07 still assert report-card hooks get exported at Domain 4 freeze; DOMAIN_4 says they are deliberately withheld and that promoting them is a decision. Missing rows: `aggregateFormative` stub, candidate migrations `0009b`–`0013`, `pg_cron` ownership, v1 queue drain, the enumeration oracle.

**X-5. A1 says the service-role key is guarded by Python code, "not in DB policy".** The allowlist test is a genuine improvement, but it is still self-policing, and the audit table remains writable by the principal it is supposed to constrain. Minimum change: `REVOKE UPDATE, DELETE` on audit tables, a dedicated `compute_worker` login role with grants only on `jobs`/`audit`/the job's tables, and `SECURITY DEFINER` save functions as the allowlist. Keep the Python allowlist as defence in depth. Separately: A1 lists both `pg_cron` (Pattern 4) and APScheduler in the compute plane — two schedulers; pick `pg_cron` and drop APScheduler to in-process retry. And 512 MB is thin for WeasyPrint with crest images plus a pandas XLSX import; measure before committing.

**X-6. A7 lets domains import `@/lib/supabase`; A3 says no domain touches Supabase for cacheable reads.** As written, `data/` modules query Supabase directly and bypass the cache. Decide: `data/` calls a foundation repository that reads the OfflineStore and queues writes; Supabase is imported only inside `foundation/offline` and `foundation/sync`. Add the lint rule for it.

**X-7. Sequential `NNNN_` migrations collide.** Parallel domain work and Supabase CLI both assume they own numbering, and A7's pre-commit "check numbering is sequential" will reject a legitimate second branch. Use timestamp prefixes, or a reservation file that allocates numbers.

**X-8. A4 redefines lifecycle enums that v1 already froze.** Term (`draft → active → closed → archived` + reopen), exam (nine states), invoice (five states) must be checked against DOMAIN_1/4/7's actual enums before A4 becomes the reference; A4 says "conflicts with this document are bugs", so a mismatch silently invalidates a freeze.

---

## 6. What to do before Phase B

**A5 (1–2 hours):** the patch table in §2; stamp 12 px and no rotation in tables; login screen to Springs ID; invoice number to mono; error shake → field ring; semantic token layer + `line-input` + `ink-disabled`; `color-scheme`/touch targets/44 px; print section (`@page`, `--brass-print`, white body, WeasyPrint canonical); split `--line` vs `--rule-motif`; delete `--paper-inverse`; state that tokens are generated from one source.

**A2 (30 minutes):** scope in v0 for `stream`/`subject`/`self`; active-role + sub_role note; `reason` on grants; memo keyed by `(uid, perm, scope)` or removed.

**A3 (1 hour):** `user_id` on `cache_entities` and `outbox`; session out of SQLite; encryption/backup/wipe line; server-declared sensitivity; idempotency key explicit; `depends_on`; cash-at-gate decision.

**A4 (15 minutes):** one owner for `school_profile`/branding; verify lifecycle enums against the three freeze docs.

**A6 (30 minutes):** arrow pass; add the missing F-entries; correct D-06/D-07.

**A1/A7 (30 minutes):** compute-worker role; one scheduler; `NNNN` vs timestamp; "data/ goes through the foundation repository".

---

## 7. Phase B — mechanical, with two non-mechanical decisions

B is scaffolding, so most of it can start now. Two items are not mechanical:

1. **Migration numbering** (X-7) — decide before the first migration exists.
2. **CI target matrix** — "CI runs all three builds" every PR means a Rust toolchain, an Android SDK, and (for iOS) a macOS runner on every push. That is 20–40 minutes and real cost per PR. Recommended split: web + backend + migration verify + unit tests on every PR; Android on PR for touched mobile paths; **iOS and Tauri on tag only**. Full native builds on every commit is how teams turn CI into a thing people skip.

Two more things to add while B is open:

- **`pnpm create:domain`** — A7's walk-over test is a manual checklist; make it a generator that emits the migration skeleton, barrel, adapter stub, route/nav/readiness registrations, and conformance test. The generator is the executable version of "zero infrastructure".
- **Two lint rules from P0**: no `supabase.channel` outside `foundation/realtime`, no `window.print` outside `/print`. Also `supabase.storage` outside `foundation/documents`, and no domain-local queue/cache.

And soften the README promise: "fresh clone runs frontend + backend + local Supabase in under 10 minutes" is achievable; the same promise including Rust, JDK and Xcode is not. Document native builds as an optional setup path.

---

## 8. Bottom line

A5's direction survives review. Its palette does not: four values and one hover state need to change, the stamp needs two pixels and less rotation, and the login screen needs to stop pretending the auth model is email-based. Fraunces is fine if confined; petrol is fine as an action colour but not as a full-height slab; the ruled line is fine as structure and too frequent as motif.

The rest of Phase A is one decision (school_profile), one scope correction (v0 is not global), one local-schema security fix (`user_id`), and an hour of consistency work. That is a cheap delta for the amount of code it protects, and it is cheaper now than after Phase B has generated a tokens file and a migration numbering scheme around it.
