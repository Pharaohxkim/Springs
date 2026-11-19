# Domain 7 — Finance & Fee Management — FROZEN

**Status:** Frozen at **v2.0.0**
**Frozen on:** [DATE]
**Freeze authority:** [YOUR NAME]

> **Roadmap note.** This domain was originally scoped as "Finance & M-Pesa"
> at the Domain 6 slot in the handoff. Supplementary & Activities was built
> first (delivered as Domain 6) because it was smaller and self-contained.
> Finance therefore takes the Domain 7 slot, and every later domain shifts
> one position. The migration file reflects this — `0008_finance.sql`.

## What this means

Every file under `src/domains/finance/` and the migration
`0008_finance.sql` is now locked.

No changes are permitted except:

1. **Bug fixes** that restore behaviour to what this contract already
   specifies.
2. **Additive exports** on `index.ts` (new hooks, new badges, new rules) —
   a minor version bump.
3. **Non-breaking schema additions** on any Domain 7 table — new nullable
   columns, new indexes, new CHECK constraints. Minor version bump.
4. **Security patches** — always permitted, always documented here.

Any other change — including renaming an enum value, altering the invoice
generation arithmetic, changing the previous-balance transfer mechanics,
or altering the receipt numbering format — requires:

1. A written revision to the Domain 7 contract.
2. A version bump to 3.0.0.
3. A migration path for existing data. Because invoices are already in
   the wild once issued and receipts are immutable, a breaking change to
   the ledger sign convention must also decide whether historic entries
   are re-encoded or preserved verbatim.
4. An audit of every downstream domain that imports from
   `@/domains/finance`.

## Schema-drift corrections from prior contracts

Domains 5 and 6 were delivered assuming `student_stream_enrollments`
exposes `effective_from` / `effective_to`. That assumption was wrong —
the actual column names are `enrolled_on` / `exited_on`. Domain 7's
`LANGUAGE sql` helper (`resolve_student_grade_level`) surfaced this
during File 1 because SQL-language functions are validated at CREATE
time, unlike plpgsql. The three affected functions across Domains 5 and 6
were patched during Domain 7's delivery:

- `public.open_attendance_register` (Domain 5)
- `public.supplementary_pool_for` (Domain 6)
- `public.save_supplementary_attendance_batch` (Domain 6)

All three were rewritten to remove references to non-existent columns.
Domain 2's freeze guarantees at most one active enrolment per student,
so ordering by date was defensive but unnecessary. The
`DOMAIN_5_FROZEN.md` and `DOMAIN_6_FROZEN.md` files should be updated to
reflect the correct column names in their "Assumption 1" sections when
they are next revised. This is a documentation-only correction — no
version bump is needed because the deployed functions now match the
frozen contract.

## Verified invariants

**Schema**

- [x] 14 tables present, RLS enabled on every table
- [x] 10 enums present with exact value sets:
      `finance_vote_head_timing`, `finance_bank_account_kind`,
      `finance_fee_structure_status`, `finance_billing_rule`,
      `finance_discount_kind`, `finance_discount_calc_kind`,
      `finance_invoice_status`, `finance_ledger_entry_kind`,
      `finance_payment_method`, `finance_payment_status`
- [x] 12 named CHECK constraints present
- [x] 12 unique indexes present, including partial indexes for
      `finance_bank_accounts_single_default_uniq`,
      `finance_fee_structures_one_active_uniq`,
      `finance_discounts_uniq`,
      `finance_invoices_student_term_uniq`,
      `finance_invoices_number_uniq`
- [x] 7 triggers present: 6 touch triggers plus `finance_ledger_recompute_totals`
      (recomputes invoice cached totals after every ledger insert)
- [x] 31 functions present: 9 helpers + 20 RPCs + 1 trigger function
- [x] Every RPC has `REVOKE ALL ... FROM PUBLIC` and
      `GRANT EXECUTE ... TO authenticated`
- [x] `finance_ledger`, `finance_payments`, `finance_receipts`,
      `finance_refunds` are read-only at the RLS layer — no
      INSERT/UPDATE/DELETE policy exists
- [x] Every table carries `school_id uuid NOT NULL DEFAULT public.ssa_school_id()`

**Seed data**

- [x] 11 vote heads seeded, exactly 1 marked `is_system = true`
- [x] The system vote head is `previous_balance` — reserved, cannot be
      renamed or deleted

**Functional assertions**

- [x] `compute_invoice_balance` returns 0 for empty invoices
- [x] `compute_student_balance` returns 0 for unknown students
- [x] `compute_term_collection` returns 0 for unknown terms
- [x] `is_graduating_student` returns false for unknown learners
- [x] `is_first_term_for_student` returns false for unknown learners/terms
- [x] `next_invoice_number` produces well-formed `SSA-INV-YYYY-NNNN`
      values and increments
- [x] `next_receipt_number` produces well-formed `SSA-RCP-YYYY-NNNN`
      values with a valid sequence
- [x] `generate_student_invoice` refuses grades without an active
      structure (22023)
- [x] `generate_student_invoice` is idempotent — a second call for the
      same (student, term) returns the existing invoice id
- [x] `generate_student_invoice` transfers prior balances:
      `previous_balance_out` on the prior invoice, `previous_balance_in`
      on the new one
- [x] `generate_term_invoices` creates one invoice per actively-enrolled
      learner in the given grade, skipping those with existing issued
      invoices
- [x] `cancel_finance_invoice` refuses invoices with confirmed payments
      (22023)
- [x] `record_finance_payment` issues a receipt inside the same call
- [x] `record_finance_payment` refuses cancelled invoices (22023)
- [x] `refund_finance_payment` cannot exceed the original payment (22023)
- [x] `apply_finance_discount` cannot target `previous_balance` (22023)
- [x] `remove_finance_discount` reverses any applied ledger entries
- [x] `write_off_finance_balance` requires a reason of at least 3 chars
- [x] `apply_finance_opening_balance` requires a non-zero amount and a reason
- [x] `apply_finance_adjustment` requires a non-zero amount and a reason
- [x] M-Pesa payment methods require a transaction code
- [x] `finance_bank_accounts_single_default_uniq` prevents two default
      accounts

**RLS tests (see `verify_finance.sql` block 8)**

- [x] RLS Test 7.1: anonymous cannot read `finance_invoices`
- [x] RLS Test 7.2: anonymous cannot call `generate_student_invoice`
- [x] RLS Test 7.3: non-admin cannot call any RPC (42501 gate inside each)
- [x] RLS Test 7.4: non-admin cannot direct-insert into `finance_invoices`
- [x] RLS Test 7.5: non-admin cannot direct-insert into `finance_payments`
- RLS Test 7.6: non-admin cannot direct-insert into `finance_ledger`
- [x] RLS Test 7.7: no INSERT/UPDATE/DELETE policy on `finance_receipts`
- [x] RLS Test 7.8: parent sees only their own children's invoices
- [x] RLS Test 7.9: parent cannot see other learners' invoices
- [ ] RLS Test 7.10 (deferred): teacher has no finance access — run once
      a teacher account exists
- [ ] RLS Test 7.11 (deferred): bursar sub-role cannot confirm high-stakes
      actions without admin approval — run once the bursar role is created

Tests 7.10 and 7.11 remain unverified because the required role fixtures
do not yet exist. The SQL verifier checks schema and policy structure; it
does not substitute for exercising those role-specific access scenarios.

**Boundary audit**

- [x] No deep cross-domain imports inside `src/domains/finance/`
- [x] No Domain 7 dependency from Domains 0–6
- [x] Domain 7 → siblings via barrel only:
      `@/domains/identity`, `@/domains/academic`, `@/domains/attendance`
      (only for `eatToday`)
- [x] No engine leakage
- [x] No shell-page imports from inside the domain
- [x] No raw HTTP — all reads and writes go through the Supabase client
      re-exported from `@/lib/supabase`

**Readiness wiring**

- [x] All 10 finance actions registered in
      `src/shared/readiness/registry.ts`
- [x] `ReadinessSnapshot` extended with a `finance` slice
- [x] `useFinanceReadinessSlice` composes term collection, active
      structures, bank account presence, and administrator-only pending
      payment counts
- [x] Uncomputed charged/unpaid metrics and unavailable pending counts are
      represented as unknown, not zero; slice query failures are surfaced
- [x] `/admin/health` renders a Finance section with all 10 actions
- [x] All 10 finance actions are in `ONLINE_ONLY_ACTIONS` — every finance
      mutation requires a live connection to confirm the change

## Public API (v2.0.0)

The public barrel in `src/domains/finance/index.ts` is the compatibility
surface for cross-domain consumers. It exports the listed entities, hooks,
components, rules, readiness checks, and shared constants.

**Types:** every entity, DTO, and enum re-exported through `./types`.
Includes `FinanceVoteHead`, `FinanceBankAccount`, `FinanceFeeStructure`,
`FinanceFeeStructureLine`, `FinanceStudentRecurringExtra`,
`FinanceDiscount`, `FinanceInvoice`, `FinanceLedgerEntry`,
`FinancePayment`, `FinanceReceipt`, `FinanceRefund`, `FinanceAuditEntry`,
plus all DTOs (`InvoicePreview`, `RecordPaymentInput`,
`ApplyDiscountInput`, etc.) and the composite shapes
(`FinanceStudentMeta`, `FeeStatementRow`, `FeeStatement`,
`StudentBalanceSummary`, `TermCollectionSummary`, `InvoiceWithStudent`,
`PaymentWithStudent`).

**Hooks:** 40+ hooks across `useVoteHeads`, `useBankAccounts`,
`useFeeStructures`, `useRecurringExtras`, `useDiscounts`, `useInvoices`,
`useLedger`, `usePayments`, `useStudentBalance`, `useStudentMeta`, plus
mutation bundles `useConfigMutations`, `useInvoiceMutations`,
`usePaymentMutations`, and the readiness slice composer.

**Components:** `Money`, `BalanceDisplay`, `InvoiceStatusBadge`,
`PaymentStatusBadge`, `VoteHeadBadge`, `DiscountChip`, `BankAccountBadge`,
`AmountInput`, `PaymentMethodPicker`, `KpiCard`, `CollectionRateIndicator`,
`StatementRow`, `InvoiceChargeRow`, `InvoiceSummaryCard`,
`EmptyFinanceState`.

**Rules:** `formatMoney`, `invoiceBalance`, `studentBalance`,
`studentTermBalance`, `studentBalanceBeforeTerm`, `termCollection`,
`termOutstanding`, `tallyLedger`, `balanceState`, `formatBalance`,
`computeDiscountAmount`, `validateDiscountInput`, `describeDiscount`,
`computeInvoicePreview`, `lineApplies`, `extraActiveInTerm`,
`buildFeeStatement`, `formatInvoiceNumber`, `formatReceiptNumber`,
`validatePaymentInput`, `validateRefundInput`, `validateWriteOffInput`,
`collectionRate`, `termCollectionSummary`, `invoiceStatusCounts`,
`outstandingLearners`, `schoolKpiSummary`, `eatToday`, `formatIsoShort`,
`formatIsoFull`, `isoDateInEAT`.

**Readiness checks:** `checkCreateFeeStructure`,
`checkActivateFeeStructure`, `checkGenerateInvoices`,
`checkRecordPayment`, `checkConfirmPayment`, `checkRefundPayment`,
`checkApplyDiscount`, `checkWriteOff`, `checkSettleTerm`,
`checkRolloverBalances`.

**Constants:** `SSA_SCHOOL_ID` (re-export), `PREVIOUS_BALANCE_CODE`,
`FINANCE_STORAGE_PREFIX = 'finance/'`.

**Version:** `FINANCE_DOMAIN_VERSION = '2.0.0'`.

The v1.1.0 maintenance release completes the public barrel, uses
Africa/Nairobi `eatToday()` for current Finance dates, rejects impossible
ISO calendar dates, converts stored timestamps to EAT for statement
display, and surfaces retryable query failures in the primary Finance
views. It does not change the ledger, billing, or authorization rules.
`resolveFinanceBreadcrumb` is included as a public route-label resolver.

### v2.0.0 readiness result change

`useFinanceReadinessSlice` exposes loading and error state. Uncomputed
current-term charges and unpaid learner counts, unavailable pending-payment
counts, and collection totals without a selected term are `null`, not zero.
Pending payments are counted from actual `finance_payments` rows with
`status = 'pending'`, only for administrators. No database migration is
required; the shared readiness snapshot is the only consumer of these fields.

## Cross-domain table reads (documented exceptions)

Domain 7 reads two tables owned by other domains outside the barrel:

1. **`public.students`** — read in `data/students.data.ts` for name and
   admission-number resolution. The table has no `full_name` column;
   `composeStudentName` builds the display name from `first_name`,
   `other_names`, and `last_name`. Migration plan: if Domain 2 ever
   exposes a `listStudentMetaByIds`, migrate this call to go through
   that instead.

2. **`public.student_stream_enrollments`** — read in
   `AdminGenerateInvoices.tsx` for the grade-roster lookup. This is the
   only page that needs to know which learners are in a grade before
   generating invoices. Migration plan: this should ideally live behind
   a Finance-side `listStudentsForGrade` helper or be replaced by a
   server-side RPC that does the entire generation in one call. Noted
   as a v1.1 improvement.

## What Domain 8 (Communication) inherits

- **The reminder payload is exposed via reads.** Domain 8 uses
  `usePaymentsForStudent`, `useLedgerForStudent`, and
  `useUnpaidInvoicesForTerm` to build fee reminders. Delivery is
  Domain 8's concern; this domain does not send anything.
- **The invoice and receipt numbers are stable.** Domain 8 can reference
  them in reminder messages without worrying about format changes.
- **The read direction is 8 → 7.** Domain 7 does not import from
  Domain 8.
- **SMS/email templates belong to Domain 8.** Finance exposes the data;
  Communication composes the message.

## What Domain 9 (Operations) inherits

- **Nothing.** Library and asset tracking are unrelated to fee billing.

## What Domain 10 (Analytics) inherits

- **`useLedgerForTerm` and `useInvoicesForTerm`** are the two reads
  Domain 10 needs for cross-domain dashboards.
- **`tallyLedger`, `termCollectionSummary`, `schoolKpiSummary`, and
  `collectionRate` are the canonical aggregation helpers.** Analytics
  must use these, not a re-implementation.
- **The sign convention is fixed:** positive amounts increase what the
  student owes; negative amounts reduce it. Any analytic query that
  inverts this will produce wrong totals.
- **Invoices carry two document numbers:** the invoice number
  (`SSA-INV-*`) and, downstream, the receipt number (`SSA-RCP-*`).
  Analytics that groups by document must not conflate them.

## What Domain 11 (Settings) inherits

- **Bank accounts can migrate to Settings later.** Currently they live
  in `finance_bank_accounts`. When Domain 11 lands and offers a
  centralized "school profile" with bank details, the migration path is
  additive — Finance would read from a view or a shared read function.
- **Vote heads are school-scoped, not system-scoped.** If Domain 11
  ever offers cross-domain configuration, it must not assume Finance's
  vote head catalogue is fixed.

## What Supplementary & Activities (Domain 6) inherits

- **Nothing.** The two money ledgers are disjoint by design. If a
  combined view is ever wanted — "the parent paid KES 1,200 this term,
  of which KES 100 was prep" — that's a Domain 10 analytics join, not a
  schema change in either domain.

## Known limitations

These are documented, not blocking. Each is a candidate for a future
version bump:

1. **The `recompute_invoice_totals` trigger fires on every ledger insert.**
   For a batch generating 500 invoices with 10 entries each, that's 5000
   UPDATE statements. At SSA's scale this is fine (a few seconds for a
   batch), but if it becomes a bottleneck, the fix is to disable the
   trigger during generation and recompute in bulk afterward.

2. **`is_first_term_for_student` uses `enrolled_on`.** A learner who
   transferred in mid-year with an `enrolled_on` from before the current
   term won't be flagged as a new admission. This is fine for standard
   admissions but wrong for mid-year transfers. A future version could
   base the check on "does an invoice exist in a prior term?" — more
   accurate, but requires a subquery per invoice.

3. **Fee structure line editing is remove-all + add-all.** The UI
   destroys the draft's lines and rebuilds them from local state on
   save. For structures with 10–20 lines this is fast; at 100+ lines
   a batch RPC would be needed.

4. **`AdminGenerateInvoices` runs one preview RPC per student.** For a
   grade with 30 students, that's 30 parallel RPC calls. Batching is
   deferred — it needs a new server-side `preview_grade_invoices` RPC.

5. **Receipt numbers aren't shown immediately after payment.** The
   `record_finance_payment` RPC issues the receipt but doesn't return
   its number. The success screen shows a generic confirmation; the
   receipt number is visible in the payments list on the invoice detail.
   A follow-up RPC change to return the receipt number is a v1.1
   improvement.

6. **No refund or write-off pages.** The RPCs are registered and the
   readiness checks are in place, but the UI for these actions is not
   built in v1.0. They can be triggered only via direct RPC calls or a
   future admin screen.

7. **No receipt PDF rendering.** The `storage_path` column is
   pre-populated with `finance/receipts/{payment_id}.pdf` but no
   renderer ships yet. The path is reserved.

8. **No statement PDF rendering.** Same reason — path reserved at
   `finance/statements/{student_id}/{term_id}.pdf`.

9. **M-Pesa C2B auto-matching is deferred to v1.1.** v1.0 uses manual
   recording. The full guide to setting up Daraja callbacks is
   documented in the pre-design memo and will be implemented as an
   additive change — new `finance_mpesa_transactions` table, new
   callback endpoints, new matching RPC. Nothing in the v1.0 schema
   breaks.

10. **Parent portal payment initiation is deferred.** Parents pay via
    existing channels (bank, paybill, cash); they don't initiate payments
    from the app in v1.0.

11. **Explicit payment allocation is deferred.** v1.0 uses implicit
    allocation (oldest debt first). A future version could add per-line
    allocation tracking if SSA ever needs it.

12. **Bursar role is not created in the UI.** The schema and RLS support
    the `bursar` sub-role but the invite-user dialog doesn't offer it.
    When SSA hires a bursar, the admin can create the account via the
    existing user-creation RPC; a UI update would be a minor version
    bump to Domain 0.

13. **No CSV import for opening balances.** v1.0 requires per-learner
    entry. For a school with ~400 learners, first-deployment setup
    takes a few hours. A bulk import is a v1.1 improvement.

14. **No bank reconciliation automation.** Payments are recorded manually
    with reference numbers. Matching against bank statements is a v1.1
    addition.

## Design notes

**On the UI promise.** This domain was delivered with an explicit
commitment to "extraordinary UI." The visible result:

- **Dashboard** — a four-KPI overview, a collection rate ring, and a
  "largest balances" list that answers the bursar's first question
  before they ask it.
- **Invoice generation wizard** — a three-step flow (select → preview →
  generate) where the preview is the actual invoice body rendered for
  every learner. No surprises after generation.
- **Record payment** — search-first. No long forms on load. Type 2
  characters, see results, tap a learner, tap a payment method, submit.
  The whole flow is under 10 seconds for the common case.
- **Fee statement** — printable, running-balance layout, opening and
  closing balances clearly marked. Feels like a bank statement.
- **Fee structure editor** — a spreadsheet grid with three term columns.
  Draft → save → activate. The versioning is invisible unless you look
  at the archived versions list.

Every component uses the design system tokens. No arbitrary colours, no
`rounded-full` on buttons, no `shadow-md` except where required for
elevation, 44px touch targets on all primary actions.

**On the arithmetic.** Every rule that has a DB counterpart is a
verified mirror. `invoicePreview.ts` mirrors `preview_student_invoice`;
`balanceArithmetic.ts` mirrors the four balance helpers;
`discountMath.ts` mirrors the discount logic in invoice generation. If
the two sides ever diverge, the freeze contract's version bump
requirement catches it.

**On the ledger.** This is the source of truth. The invoice's cached
totals are a denormalization for query speed. If you ever see a
mismatch, the ledger is correct — the invoice is stale.

## Deferred to v1.1+

Beyond the "Known limitations" list above, these are broader roadmap
items:

- Bank statement reconciliation
- Advanced reporting (trends, defaulter aging, per-vote-head analytics)
- Excel/CSV exports for statements and ledgers
- Multi-currency support
- Payroll integration (link teacher salaries to finance)
- Refund workflow as a first-class page
- Direct voucher/cheque print templates

None of these is required for the school to operate. Each is a
deliberate scope exclusion, not an oversight.

## Downstream consumers of this domain

| Domain | What it imports | Introduced in |
|---|---|---|
| Domain 8 (Communication) | `usePaymentsForStudent`, `useLedgerForStudent`, `useUnpaidInvoicesForTerm` | Future |
| Domain 10 (Analytics) | `useLedgerForTerm`, `useInvoicesForTerm`, `tallyLedger`, `termCollectionSummary`, `schoolKpiSummary` | Future |
| Domain 11 (Settings) | Reserved: bank account details may migrate | Future |

## Revision history

| Version | Date | Change | Author |
|---|---|---|---|
| 1.0.0 | [DATE] | Initial freeze | [NAME] |
| 1.1.0 | 2026-10-20 | Completed public API exports; standardized EAT current dates and documented role-fixture RLS tests | Copilot |
| 2.0.0 | 2026-10-21 | Made uncomputed readiness values nullable, surfaced slice failures, and counted real pending finance payments | Copilot |