# Domain 8 — Communication — FROZEN

**Status:** Frozen at **v2.1.0**
**Frozen on:** 2026-10-21  
**Freeze authority:** Project owner  
**Schema:** `supabase/migrations/0009_communication.sql` through
`supabase/migrations/0016_communication_hardening.sql`

The worktree also contains corrective candidate migration
`supabase/migrations/0017_communication_dm_rls_recursion_fix.sql`. Apply it to
the database to remove recursive direct-message participant RLS evaluation.

## Unreleased candidate additions

The worktree contains Communication additions that are not part of the frozen
contract yet. Migrations `0009b` through `0013` add direct conversations,
paginated channel history and membership, message editing, message
attachments, reactions, forwarding history, full-text search, and unread
feeds. Migrations `0033` and `0034` exclude sender-authored messages from
unread counts and add group DM pictures, respectively. The client also adds
DM entry points, typing indicators, attachment/reaction UI, a flat chat list,
long-press selection, desktop split view, and touch swipe-to-reply. Treat these
as a review candidate until the migrations are applied and the extended
verification assertions below pass.
Automated absence/fee/exam notifications remain out of scope.

## 1. Entities and schema

### v2.0.0 presentation revision

Communication sender avatars use the shared app avatar treatment: profile
photos when available and a deterministic geometric fallback otherwise.
Message and announcement data contracts, queries, and permissions are
unchanged.

The schema is school-scoped. Every table has a UUID primary key and
`school_id uuid NOT NULL DEFAULT public.ssa_school_id()`.

| Table | Purpose and enforced invariants |
|---|---|
| `communication_announcements` | Author, title, sanitized HTML/plain body, priority, lifecycle status, pin, expiry, schedule, send/withdraw/edit/WhatsApp audit fields. Title is 2–200 characters; status/schedule/send timestamps are constrained. |
| `communication_announcement_audiences` | Announcement audience dimensions: whole school, grade, stream, role, or profile. Parent deletion cascades; audience is editable only while draft/scheduled. |
| `communication_announcement_attachments` | Announcement file metadata and storage path. Files are PNG/JPEG/PDF and at most 10 MiB. |
| `communication_announcement_reads` | Recipient read receipts; unique per announcement and reader. |
| `communication_channels` | System/class/committee/direct channels, optional stream/year and WhatsApp group, read-only state. Class stream/year pair is unique. |
| `communication_channel_members` | Membership, member/moderator role, last-read and mute timestamps; unique per channel/profile. |
| `communication_messages` | Text message, author, reply, timestamps, edit/delete and WhatsApp audit fields. Content is 1–4,000 characters. Deletion is a soft delete. |
| `communication_deliveries` | Per-announcement, per-recipient delivery state and provider metadata. |
| `communication_templates` | Provider delivery templates. No provider is configured; external SMS/email/push delivery is not active. |
| `communication_audit` | Communication-specific audit entries. |
| Candidate: `communication_direct_conversations` and `communication_direct_participants` | Direct/group conversation metadata and participant membership; writes use RPCs. Group picture paths are stored on the conversation and writable by its creator or an active school administrator. |
| Candidate: `communication_message_attachments` | Image/PDF metadata for channel messages; storage access is governed by storage policies. |
| Candidate: `communication_message_reactions` | One reaction per user/message, updated through the reaction RPC. |
| Candidate: `communication_whatsapp_forwards` | Audit history for manual WhatsApp forwarding. |

Communication enums and their exact values are declared in migration `0009`.
RPC-only writes remain the supported client contract; row policies control reads.
The internal audience resolver lives in the unexposed `private` schema.
Authenticated users can execute the recipient-membership boolean and the
manager-authorized preview/count RPCs, but cannot execute the ID-returning
internal resolver. Every audience dimension also constrains resolved profiles
to the current school, preventing cross-school recipient resolution.

The database trigger `communication_announcement_body_sanitize` sanitizes
announcement bodies on every insert/update. The client also sanitizes editor
input, storage writes, previews, and rendered content. The allowed display
format is paragraph/heading/list/emphasis/blockquote/link markup; links are
restricted to HTTP(S), mailto, tel, root-relative, and fragment URLs.

## 2. Roles and permissions

| Action | ADM | TCH | PRT | STD | STF |
|---|---|---|---|---|---|
| Create/send announcement | Y | Y | N | N | N |
| Read sent announcement | Admin access | Audience only | Audience only | Audience only | Audience only |
| Read draft/scheduled announcement | Admin access | Author only | N | N | N |
| Resolve recipient IDs / preview full audience | Manager-authorized only | Author only | N | N | N |
| Manage channels and channel membership | Y | N | N | N | N |
| Read/send in a channel | Member; admins may moderate | Member | Member | Member | Member |
| Change a group DM picture | Y | Group creator | Group creator | Group creator | Group creator |
| Delete a message | Author in 15 minutes; admin at any time | Author in 15 minutes | Author in 15 minutes | Author in 15 minutes | Author in 15 minutes |
| Delete another user's message | Y | N | N | N | N |

Database RPC authorization and RLS are authoritative. Client-side visibility is
not an authorization boundary.

## 3. Screens and routes

| Route surface | Access and behavior |
|---|---|
| `/portal/messages` | Signed-in user inbox with one flat, activity-sorted chat list, separate announcement/draft filters, long-press chat selection, explicit query errors and retry. |
| `/portal/messages/announcements/new` | ADM/TCH authoring, audience selection, attachments for announcements, preview, send/schedule. |
| `/portal/messages/announcements/$id` | Authorized announcement detail, sanitized body, attachments, read marking; admins see real read/recipient counts or an explicit error. |
| `/portal/messages/announcements/$id/edit` | Author edits during the server-enforced 15-minute window. |
| `/portal/messages/channels/$channelId` | Channel members read and send; offline outbox exposes failed item status and retry/discard actions. Class-channel detail reconciles membership for current class teachers/guardians. Candidate UX: desktop uses a chat-list side panel beside the selected conversation; mobile remains full-screen, with a right-swipe on a message to reply. |
| Candidate: `/portal/messages/search` and `/portal/messages/unread` | Full-text search and the combined unread feed. |
| `/admin/communication` | Admin dashboard; query errors are shown instead of zero-valued KPI/empty states. |
| `/admin/communication/announcements` | Admin-authored announcement list; no fabricated read, recipient, or attachment counts. |
| `/admin/communication/channels` and `/admin/communication/channels/sync` | Admin channel and membership management. |

All loading, empty, and error states must remain distinct. A failed query is not
an empty result. Cached values may remain visible offline only with an explicit
refresh/error state when the refresh fails.

## 4. Workflows and operations

- Announcement sends resolve the audience and create in-app deliveries in one
  database transaction. Scheduling sets status to `scheduled`.
- Migration `0016` enables `pg_cron` and installs the
  `communication-dispatch-scheduled-announcements` job at one-minute intervals.
  The job invokes `public.dispatch_scheduled_announcements()` with database
  privileges; no client secret or client-side scheduler is involved.
- Realtime channel-message updates require `public.communication_messages` to
  be added to the `supabase_realtime` publication. Migration `0022` adds it
  idempotently and provides channel-message updates to the active inbox.
- Message and announcement sends are account-scoped in IndexedDB when offline.
  They retry on reconnect, app resume, or while the app is active. Entries are
  retained until sent or explicitly discarded; permanent authorization or
  validation failures pause and remain visible for user action. Queued
  submissions use stable IDs so an interrupted acknowledgement does not
  duplicate a send. Delivery is not guaranteed while the app is closed.
- Class channels are created and membership reconciled automatically when
  streams, class-teacher assignments, active enrolments, guardian links, or
  administrator profiles change. Membership includes active school
  administrators, the stream's assigned class teacher, and guardians of
  actively enrolled students.
- Message deletion is a soft delete through the authenticated
  `delete_communication_message` RPC. Authorization and the 15-minute author
  window are enforced in the database.
- Candidate message history uses cursor pagination and an explicit load-older
  affordance; the initial page contains the newest messages.
- Candidate message editing, attachment uploads (PNG/JPEG/PDF), forwarding,
  reactions, and direct conversations are implemented in client code and
  migrations `0009b`–`0013`; do not treat these as deployed until the database
  checks below pass. Message attachments can be queued with their local blobs
  while offline, then uploaded using stable paths before the retry-safe message
  RPC runs. Non-network send failures clean up uploaded blobs.
- Candidate search and unread-feed routes use server RPCs. They do not replace
  browser, OS, web-push, or FCM notifications.
- Previously fetched query data is restored from a user-scoped IndexedDB cache
  for up to seven days and cleared on sign-out or when another account is used.
  This is a cache of data already loaded, not a complete pre-download of every
  screen; online-only writes and permissions still require the server.
- SMS, email, push, individual WhatsApp automation, and scheduled external
  delivery are not active. WhatsApp support only records approved manual
  forwarding; the application never sends WhatsApp messages programmatically.

## 5. Events

The domain does not publish or consume shared app events. Query invalidation
and Supabase Realtime subscriptions are internal to the Communication domain.

## 6. Public API and verification

Cross-domain imports use `src/domains/communication/index.ts`. All symbols
exported there—including the profile data helpers—are compatibility promises.
Pages and other data implementation modules remain private to the domain.
The Communication schema overlay in `src/integrations/supabase/communication.types.ts`
keeps the checked-in generated Supabase snapshot untouched while providing
typed table, enum, and RPC contracts to the client.

Run `npm run test:communication` for rule tests. After applying migrations,
run [`verify_communication.sql`](./verify_communication.sql) in the Supabase
SQL editor using an administrative connection. Confirm that the cron job is
present in `cron.job` and that `status`/`start_time` advance in
`cron.job_run_details`.

## Revision history

| Version | Date | Change |
|---|---|---|
| 2.0.0 | 2026-10-21 | Adopt shared photo/geometric sender avatars; no message data or permissions changed. |
| 2.1.0 | 2026-10-24 | Add automatic class-channel membership, reliable Realtime subscriptions, touch-visible message actions, global notification entry point, and durable offline message/announcement outbox behavior. |
| Candidate | Pending | Communication expansion in migrations `0009b`–`0013`; awaiting database verification and owner review. |
| Candidate | Pending | Flat chat inbox, selection actions, sender-excluded unread counts, group DM pictures in migrations `0033`–`0034`, class-channel membership reconciliation in migration `0035`, desktop split view, and touch swipe-to-reply; requires database migration application and owner review. |
