# Decisions review — offline storage, sensitivity, design direction

**Reviewed:** the `OfflineStore` proposal, the three-tier sensitivity axis, and “The Register” design direction.
**Reviewed against:** `FOUNDATION_PLAN_REVIEW.md` (P0-3 auth, P0-6 data at rest, P0-7 single source of truth, P1-9 DataGrid) and the nine frozen v1 contracts.
**Verdict:** lock the storage interface, lock the sensitivity tiers **with ownership inverted**, and lock the design direction — after five colour values and one screen concept are corrected. None of these is a rethink; all are amendments.

---

## 1. `OfflineStore` — right boundary, four holes

### 1.1 What holds

- The interface boundary is correct, and it is the single most valuable decision in this document: the sync engine never learns which backend it is on.
- **PWA first, Tauri later, Electron never** is the right call. Electron for a school admin app buys you Node APIs you do not need and a 120 MB download you cannot justify on a 2G connection.
- `transaction(fn => tx)` is the right shape — provided the rule below is enforced.
- `schemaVersion()` / `migrate(target)` on the interface means schema ownership stays central. Keep that.

### 1.2 Holes

**H-1. `subscribe(table, cb)` cannot be derived from arbitrary SQL.**
You cannot know which tables a `query("...")` touched without a SQL parser. Either `query`/`execute` take an explicit `tables: string[]`, or subscriptions attach to repository methods (`repo.students.update()` emits `students`). Pick the second; it also solves H-2.
*Consequence if ignored:* invalidation silently misses tables, and stale data looks like a sync bug for months.

**H-2. Raw SQL as the only surface makes the SQLite schema a public API.**
If every domain adapter writes `SELECT … FROM students`, then the local schema is a contract that nine domains depend on, and a foundation migration becomes a nine-domain breaking change — the exact inversion of the rule the whole plan is built on. Add a typed repository layer per entity; restrict raw SQL to foundation-owned modules. Keep `query`/`execute` on the interface for the repositories, not for domains.

**H-3. Multi-tab PWA means multiple writers.**
SQLite WASM on OPFS uses an exclusive `createSyncAccessHandle`; a second tab cannot open the same database. Today that means the second tab either crashes or silently falls back to memory. Add a leader election (Web Locks API) plus a `BroadcastChannel` for cross-tab change notification, and make non-leader tabs read-only-with-queue-handoff or an explicit “open in another tab” state. Outbox duplication is then prevented by idempotency, but the UX must be designed.

**H-4. iOS PWA storage is best-effort, and the plan should say so.**
Safari’s eviction behaviour for script-writable storage is not a durability guarantee, `navigator.storage.persist()` is not reliably granted, and background sync does not exist. Verify on a real device, but design the promise as: **iOS offline is a cache, not a guarantee.** If offline durability on iOS is a product requirement, iOS is the Capacitor build, and the PWA is the desktop/web target only. That also simplifies the matrix: mobile = Capacitor SQLite, desktop-web = SQLite WASM, desktop-native = Tauri.

**H-5. Encryption is not portable, so “encrypted-capable” is a per-backend fact, not an interface property.**
Capacitor SQLite has SQLCipher. `sqlite-wasm` has none. `tauri-plugin-sql` and `better-sqlite3` need a SQLCipher-enabled build, not the default. This directly changes P0-6: the data-at-rest guarantee holds on mobile, weakens on Tauri unless built for it, and does not hold in the browser at all. Write a per-backend data-at-rest table in A3 rather than a single claim. The weakest link is a shared staff desktop with a browser profile — say that out loud.

**H-6. Missing lifecycle and bulk operations.**
Add `close()` (Android background/foreground), `vacuum()`, `export()/import()` (user-initiated backup, and diagnostics when sync is wrong), and a cursored read for lists that can exceed a few thousand rows. A `query` that returns `T[]` for the whole student table will be fine at 400 learners and painful at 4,000.

**H-7. Migration semantics need rules, not just a method.**
Single schema owner; run inside a transaction; snapshot before migrating; no downgrade path; and an explicit “schema is newer than this app” screen, because app rollbacks happen. Also: `migrate` must not run concurrently in two tabs (H-3 covers the leader, but state it).

**H-8. Three backends triples the conformance matrix — budget it.**
Interface conformance suite in PR CI against SQLite WASM; Capacitor plugin against an emulator on a nightly job; Tauri weekly. Budget the emulator time now or the mobile path will quietly stop being tested.

### 1.3 One correctness rule to add

> A local row write and its outbox enqueue must commit in the **same** transaction.

Otherwise a crash between the two produces a row that exists locally and will never be sent — invisible data loss, and the worst possible sync bug because it looks like success.

---

## 2. Sensitivity — right tiers, wrong owner

### 2.1 What holds

The three tiers are the correct cut. `critical` never auto-pushing is the important one: it converts “we hope the offline queue is correct” into “a stale fee confirmation cannot physically land without a human re-confirming on a live connection.” The badge-as-alert instead of toast is also right for a queue that lives for hours.

### 2.2 Holes

**S-1. Sensitivity must be declared by the server, not the client.**
“Domains declare their sensitivity in the sync adapter registration” means the *client bundle* declares it. A device on an old build — or a tampered one — declares `routine` for `confirm_payment` and the guarantee evaporates. Put the mapping in a server-side `sync_actions` table (`action_code, rpc, sensitivity, requires_online`), generate the TS map from it, and have the client render the server’s classification. The client may not downgrade; it may only be *stricter* (e.g. flag an action as critical when offline for a long time).

**S-2. `critical` + offline cash is a real workflow you have not decided.**
A bursar takes KES 5,000 in cash at the gate, has no signal, and under this policy cannot issue a receipt until the connection returns. Either (a) the school’s policy is “no receipt, no cash” — a business rule that must be stated, or (b) there is a **provisional receipt**: locally numbered from a reserved block, clearly marked `PROVISIONAL`, committed as critical and reconciled online, with the server issuing the real number. Option (b) is what schools actually do; it needs the numbering service (P1-1) and a reserved-block allocator, which is another reason numbering belongs in the foundation.

**S-3. Head-of-line blocking.**
If the outbox is FIFO per domain and item 3 pauses for confirmation, items 4–9 stop. For attendance that means the next register is blocked by a diff sheet. Add `depends_on` (nullable outbox id) and default to independent items; use the dependency only where order is real (invoice → payment → receipt).

**S-4. Re-confirmation must reuse the idempotency key.**
When the user re-confirms a critical draft, the retry must present the *same* `idempotency_key`. A new key on the second attempt is a double-post, which is exactly the failure the tier exists to prevent.

**S-5. The rejection path needs a design.**
The server re-check can legitimately refuse: term closed, permission revoked, invoice already settled, version conflict. The draft must survive, be explainable in one sentence, and offer “discard” / “view current state” / “retry”. Never auto-delete a critical draft.

**S-6. Sensitivity is per action code, not per RPC.**
`save_attendance_batch` is routine when a teacher marks a register and elevated when an admin submits it. Your table already implies this; make it explicit in the registry so nobody keys it on RPC name.

**S-7. Queue UX needs a why.**
Paused items must carry `paused_reason` and show a diff for elevated conflicts. The shell pill count (“2 pending confirmations”) must be computed from the outbox, survive restart, and be tappable to the queue.

### 2.3 Schema deltas for E2

```sql
outbox (
  id text primary key,
  domain text not null,
  action_code text not null,          -- server registry key, not RPC
  sensitivity text not null,          -- routine | elevated | critical (server-issued)
  scope jsonb,
  payload jsonb,
  idempotency_key text not null unique,
  depends_on text references outbox(id),
  status text not null,               -- queued | paused | needs_confirmation | failed | done
  paused_reason text,
  attempts int default 0,
  next_attempt_at timestamptz,
  created_at timestamptz
)
```

---

## 3. Design direction — strong, but five values fail as specified

### 3.1 What holds

This is a direction, not a theme, which is the hard part. Specifically worth keeping:

- No gradients, no glass, no decorative illustration. Enforced by a token rule, so it survives contributor turnover.
- Borders and paper tone carrying hierarchy instead of shadows — correct for a product that must feel printed, and cheaper to render on low-end GPUs.
- Stamp badges instead of pills. This is the single most distinctive choice in the proposal and it maps to how schools actually mark documents.
- Mono/tabular figures for money and IDs. Right instinct; see T-4 for the cheaper implementation.
- Print as an artifact of the same system. That solves the “exports have no branding” failure at the source.
- No dark mode in v1. Correct call.

### 3.2 Measured contrast (WCAG 2.1 AA: 4.5:1 normal text, 3:1 large text / UI boundaries)

| Pair | Measured | Verdict |
|---|---|---|
| `ink` #1A1714 on `paper` | **15.59:1** | Pass |
| `ink-muted` #5C554B on `paper` | **6.42:1** | Pass |
| `petrol` #1F3A38 on `paper` | **10.66:1** | Pass |
| `paper-raised` on `petrol` (sidebar) | **11.42:1** | Pass |
| `state-ok` #3E6B4E on `paper` | **5.37:1** | Pass |
| `state-danger` #9A3A2A on `paper` | **6.09:1** | Pass |
| `ink-faint` #8B8378 on `paper` | **3.27:1** | **Fail** for captions/meta text (12–13 px) |
| `brass` #A87537 on `paper` | **3.48:1** | **Fail** as link/small-emphasis text — which is exactly how it is assigned |
| `brass` on `paper-raised` | **3.73:1** | **Fail** same use |
| `brass` on `brass-soft` (tag text) | **2.94:1** | **Fail** even the 3:1 UI minimum |
| `petrol` on `brass` (brass button) | **3.06:1** | **Fail** for normal-size label |
| `state-ok` on `petrol` | **1.99:1** | **Fail** — never place success text on the sidebar |
| `line` #D8CFBE on `paper` | **1.35:1** | Decorative only |
| `paper-sunk` #EDE5D6 on `paper` | **1.09:1** | Input wells are effectively invisible |
| `brass` focus ring on `petrol` | **3.06:1** | Passes 3:1, but tight — use a `paper-raised` ring on petrol |

The pattern: **the warm mid-tones are the ones that fail.** Paper backgrounds are light; brass and ink-faint sit in the 3–3.7 range, which is above the 3:1 UI minimum and below the 4.5:1 text minimum. That is the classic ochre trap.

### 3.3 Amendments

**C-1. Split brass into two tokens.** Keep `brass` #A87537 for rules, focus rings, large numerals, and accents. Add `brass-ink` **#7A5220 (6.00:1 on paper, 5.07:1 on brass-soft)** for links, small emphasis, and tag text. This preserves the warmth and fixes every brass text failure without changing the feel.

**C-2. `ink-faint` is a disabled token, not a caption token.** #8B8378 at 3.27:1 is fine for disabled controls (exempt) and non-text, but captions are text. Either raise text-faint to **#6E665B (4.94:1)** or accept that captions and meta use `ink-muted` (6.42:1) and reserve faint for disabled only. Cheaper: one token, two names.

**C-3. Inputs need a real boundary.** `paper-sunk` is 1.09:1 from `paper` and `line` is 1.35:1 — together, form fields will be hard to find, especially on a low-DPI panel in sunlight. Add `line-input` **#857A65 (3.69:1 on paper, 3.38:1 on paper-sunk)** for interactive boundaries, and keep `line`/`line-strong` for decorative rules. This satisfies WCAG 1.4.11 without darkening the whole page.

**C-4. Stop overloading brass with three meanings.** Accent, warning, and focus all pointing at one hue means “warning” and “link” look identical. Two options: keep brass for accent/focus and move warning to a distinct deeper tone (**#8A5720, 5.29:1 on paper**), or accept the overload but make every state carry an icon and a word (you already do this with stamps). Pick the first; it costs one token.

**C-5. Stamps at 11 px will mush.** `micro` is 0.6875 rem = 11 px; uppercase, 1 px border, letterspacing, on a 6-bit Android panel, is below the legibility floor. Make stamp text **12 px minimum**, letter-spacing 0.06–0.08 em, border 1 px at full `ink`. Drop the 1° rotation on any state that appears in a table; a rotated antialiased border reads as blur at 12 px. Keep rotation only for the document-level stamp (PDF), where it renders at print DPI.

### 3.4 Typography

**T-1. Bundle the fonts; never fetch them.** A 2G cold boot cannot afford a font request. Capacitor: local assets. PWA: service-worker precache at install. This also removes the privacy problem of a font CDN.

**T-2. Budget the families.** Three variable families is roughly 100–250 KB each unsubsetted; subsetting to Latin plus the actual glyph set and preloading only what paints above the fold is the difference between “fine” and “2 s budget blown.” Ship `Geist` regular + semibold and `Fraunces` for display sizes only; drop the third family from the critical path (T-4).

**T-3. Use metric-matched fallbacks.** `font-display: swap` plus size-adjusted fallback (or `next/font`-style metric overrides) or the shell will reflow as fonts land — visible on exactly the low-end devices the boot budget is written for.

**T-4. Reconsider JetBrains Mono for money.** A monospace face for every amount is heavy at body size and costs a whole family. `Geist` supports `font-variant-numeric: tabular-nums`, which gives aligned columns at no extra payload and better legibility at 15 px. Keep the mono for **IDs, receipt numbers, and codes** (where character disambiguation matters: `0/O`, `1/I`), and load it lazily. This also makes the columns align in print.

**T-5. Licensing is clean, so no action** — Fraunces, Geist, Public Sans, Instrument Sans, JetBrains Mono are OFL; Phosphor is MIT. All bundleable. Worth writing down once.

### 3.5 Motion

**M-1. Full-width slide at 320 ms will jank** on the devices you named as the floor, especially over a long register list. Use a 200 ms fade plus 8–12 px translate for depth. Reserve 320 ms for sheets and modals.  
**M-2. Do not implement custom slide transitions on native.** Android predictive back and the iOS edge-swipe will fight them; use native transitions in Capacitor and custom motion on web only.  
**M-3. Scroll restoration per route.** Slide transitions without it produce the “page opens at the bottom” bug that reads as broken.

### 3.6 Print

**P-1. The warm-paper print must come from WeasyPrint, not the browser.** Browsers drop backgrounds unless `print-color-adjust: exact`, and users disable “background graphics” routinely. Screen-print = preview; PDF = artifact.

**P-2. A full-page #FAF7F0 tint does not “save ink” — it is full coverage in a lighter colour.** Use white paper, a warm tinted header band, and brass rules. Cheaper to print, and the crest still reads.

**P-3. `#A87537` will print muddy in CMYK.** Define `brass-print` (start at **#8C5A1E**) and test on the school’s actual printer before the first statement goes out. Same for the crest if it is raster-only: require SVG plus a monochrome variant, or the watermark will look like a smudge at 600 dpi.

**P-4. Generate print tokens from the same source as the app tokens.** One JSON → CSS variables, Tailwind theme, TS const, and Jinja/WeasyPrint variables. Otherwise the PDF drifts from the screen within two domains.

### 3.7 The four screens

- **Login:** the concept says “email/password inputs” and a magic link. That re-imports P0-3. It must be **Springs ID + password** (mono, formatted hint, “Forgot your ID?”), with staff magic-link as a secondary path. Design is where the auth decision leaks back in; catch it now.
- **Home:** the ledger cards imply trend data. When the slice is unavailable the card must render “—” and not a flat line — the same rule as L5, applied to charts. On mobile, 2×2, not a horizontal scroll.
- **Student list:** the register grid is the product. Define the **mobile row anatomy** (two lines: name + admission/class; right column: balance, attendance) before components, or the DataGrid primitive (P1-9) gets built for desktop only and retrofitted.
- **Empty state:** one illustration per empty state is a maintenance tax. Define 5–6 reusable marks (register page, ledger, envelope, calendar, person, document) and compose.

### 3.8 Mobile realities not in the brief

- `color-scheme: light` and a `theme-color` meta, or Android renders dark form controls inside your light app on a device in dark mode.
- Android font scale up to 130–150% breaks fixed-height rows and stamps; test at 1.5×.
- Sunlight: raise `ink-muted` usage and never rely on 1.35:1 rules for structure. The contrast table above is the shadow of this problem.
- The ruled-line motif at 8% ink opacity composites to about #DED7C9 — close to `line`, nearly invisible on cheap panels. Use the `line` token (tunable) rather than a fixed opacity, and keep it under 10% of surfaces as you said; the risk is real.

---

## 4. What each decision changes in the plan

| Decision | Lands in | Consequence for the review |
|---|---|---|
| Storage interface + 3 backends | A1 (ADR), A7 (repositories), E1 (interface, leader election), B (CI matrix) | P0-6 becomes per-backend; add H-1/H-3/H-8 tasks |
| Sensitivity registry | A3 (posture map), C2 (registry table), E2 (outbox), E3 (enforcement) | S-1 is a security fix, not a UX preference |
| Tokens / type / motion / print | A5, F1, F2, F6, H2 (print tokens) | 5 contrast failures must be fixed before A5 freezes |
| Springs ID on login | A1, D1, F7 (login screen) | Confirms P0-3; the design draft already drifted |

---

## 5. Lock list

**Before A3 freezes (offline):**
1. `sensitivity` and `action_code` server-declared (S-1), generated TS map.
2. `depends_on` + independent-item default (S-3); idempotency reuse on re-confirm (S-4).
3. Cash-at-the-gate policy: provisional receipts, or “no offline cash” (S-2).
4. Local write + outbox enqueue in one transaction (1.3).
5. Per-backend data-at-rest table, including “browser profile is the weak link” (H-5).
6. iOS PWA durability stated as best-effort, or iOS restricted to Capacitor (H-4).
7. Leader election + read-only tabs specified (H-3).

**Before A5 freezes (design):**
1. `brass-ink` #7A5220; `ink-faint` #6E665B for text; `line-input` #857A65; warn #8A5720 (C-1…C-4).
2. Stamp minimum 12 px, no rotation in tables (C-5).
3. Font payload: bundle, subset, two families on the critical path, tabular-nums for money (T-1…T-4).
4. Nav motion 200 ms + 8–12 px fade/translate; native transitions on Capacitor (M-1…M-3).
5. Print tokens generated from the app tokens; white body + tinted band; `brass-print` (P-1…P-4).
6. Login concept rewritten for Springs ID (3.7).
7. Mobile row anatomy for the register grid (3.7).

---

## 6. Bottom line

The storage abstraction is the right response to the desktop wrinkle — keep it, add a repository layer so the local schema does not become a public API, elect a single writer in the browser, and stop claiming uniform encryption.

The sensitivity axis is the best idea in the response, and it only works if the **server** owns the classification. Client-declared sensitivity is a suggestion, not a guarantee.

The design direction is specific enough to build and distinctive enough to survive. It needs five colour corrections, one login screen rewritten, and the fonts treated as a payload problem rather than a taste problem. After that, this is a palette worth locking — provided the crest sits with petrol and brass, which is the one thing only the real crest can answer.
