# A3 — Offline Posture Map

Status: Accepted
Date: 2026-11-07
Related: A1, A2, A6

## Core promise

The app works fully offline for reads and for writes within declared
postures. When connectivity resumes, queued writes replay against the same
RPCs the online path uses. Sensitive writes are never silently applied;
they require explicit user confirmation on reconnect.

## The three layers (never conflated)

| Layer | Responsibility | Backed by |
|---|---|---|
| **Read cache** | Last-known server data, queryable while offline | Local SQLite `cache_entities` |
| **Write queue** | Pending mutations, ordered per domain | Local SQLite `outbox` |
| **Sync engine** | Pull, push, conflict resolution, ordering | One shared module + per-domain adapters |

No domain touches SQLite directly. No domain touches Supabase directly for
cacheable reads. Everything goes through the engine.

## OfflineStore interface

One interface. Three backends (Capacitor SQLite, Tauri SQL, SQLite-WASM).

    interface OfflineStore {
      query<T>(sql: string, params?: unknown[]): Promise<T[]>
      execute(sql: string, params?: unknown[]): Promise<void>
      transaction<T>(fn: (tx: OfflineStore) => Promise<T>): Promise<T>
      subscribe(table: string, cb: () => void): () => void
      schemaVersion(): Promise<number>
      migrate(target: number): Promise<void>
    }

Backend is selected by the platform factory in `frontend/foundation/offline/`.
Everything above the interface is backend-agnostic. The SQL dialect is the
SQLite subset that all three backends support.

## Local schema

    cache_entities (
      domain       text not null,
      entity       text not null,
      id           text not null,
      school_id    uuid not null,
      payload      json not null,
      version      integer not null,       -- monotonic per entity, from server
      fetched_at   timestamptz not null,
      ttl_s        integer,                -- null = no expiry
      primary key (domain, entity, id)
    )

    cache_entities_idx (domain, entity)
    cache_entities_idx2 (fetched_at)       -- for eviction

    outbox (
      id             text primary key,     -- client uuidv7, stable across retries
      domain         text not null,
      action         text not null,        -- e.g. 'attendance.save_batch'
      scope          json,                 -- optional: {stream_id, term_id}
      payload        json not null,
      sensitivity    text not null,        -- 'routine' | 'elevated' | 'critical'
      retry_class    text not null,        -- 'network' | 'auth' | 'validation' | 'conflict' | 'server'
      created_at     timestamptz not null,
      attempts       integer not null default 0,
      last_error     text,
      next_attempt_at timestamptz not null,
      status         text not null default 'pending',  -- 'pending' | 'inflight' | 'blocked' | 'confirmed' | 'dead'
      confirmed_at   timestamptz           -- when a 'critical' item is user-confirmed on reconnect
    )

    outbox_idx (domain, status, next_attempt_at)

    sync_state (
      domain            text primary key,
      last_pull_cursor  text,
      last_push_at      timestamptz,
      last_sync_at      timestamptz
    )

    session_cache (
      singleton         integer primary key default 1,
      payload           json not null,
      updated_at        timestamptz not null
    )

    device_meta (
      singleton         integer primary key default 1,
      device_id         text not null,
      label             text not null,
      kind              text not null,     -- 'phone' | 'tablet' | 'desktop'
      capabilities      json not null
    )

## Sensitivity axis

Every outbox item declares its sensitivity. This is decided by the domain at
enqueue time, from a table declared at adapter registration. It cannot be
inferred at replay time.

| Sensitivity | Behaviour on reconnect | Examples |
|---|---|---|
| `routine` | Replays silently. Conflict → LWW by default. Fatal → badge only. | Attendance mark, message send, draft save |
| `elevated` | Replays with diff. Conflict → **queue item paused, user shown a diff sheet**. Fatal → inline badge. | Exam mark entry, register submit, invoice draft |
| `critical` | **Never auto-replays.** Item stays `pending`. On reconnect, a "Needs online confirmation" count appears. User opens it, sees the payload, taps Confirm on a live connection. Then the RPC runs with full `has_permission` re-check. | Payment confirm, refund, write-off, publish exam, publish snapshot, discount apply, term close, activity refund |

Sensitivity is a **domain invariant** — once a mutation is marked `critical`
at registration, adding a second code path that enqueues it as `routine`
is a contract violation. A test per domain asserts every mutation is
registered with the expected sensitivity.

## Retry classes

Retry classes are set at adapter registration, per mutation, and may be
overridden by error code from the server.

| Class | Server signal | Behaviour |
|---|---|---|
| `network` | fetch failure, timeout, 5xx | Backoff: 1s, 2s, 4s, 8s… cap 60s. Retries forever until success or user discards. |
| `auth` | 401, 42501 (permission changed) | Item paused. Banner: "your access changed — please re-check". User must re-authenticate (or the queue discards on user command). |
| `validation` | 22023, 02000, 23514 | Item dead. Item remains visible with the error message. User may correct the input if the UI supports it, otherwise discard. |
| `conflict` | 23505 unique (row changed) or domain-specific conflict code | Item paused. User resolves via diff sheet (see elevated sensitivity). |
| `server` | 500, unhandled | Backoff up to 5 tries, then dead. Surfaced for support. |

## Per-domain posture

Every domain declares its posture in its freeze doc. Foundation policy:

| Domain | Reads | Writes | Default sensitivity | Conflict policy |
|---|---|---|---|---|
| Identity (0) | Cached after login | Online-only (auth-adjacent) | — | — |
| Academic (1) | Cached | Online-only for admin mutations; calendar reads cached | — | — |
| People (2) | Cached | Offline-tolerant for admins (create/edit); writes go through RPC | elevated for status changes, routine for reads | server-wins for concurrent edits, LWW for drafts |
| Teaching (3) | Cached | Online-only for admin (allocation, timetable publish); teacher reads cached | — | — |
| Assessment (4) | Cached | Offline for marks entry (queued); publish is critical | elevated | server-wins + user diff |
| Attendance (5) | Cached | Offline (queued); submit is elevated | routine for marks, elevated for submit | LWW with server-side timestamp |
| Supplementary (6) | Cached | Offline for attendance and session open; payments critical | routine for mark, critical for payment confirm | server-wins for ledgers, LWW for marks |
| Finance (7) | Cached | Online-only for confirmations; drafts can be offline | critical | server-wins; no client override |
| Communication (8) | Cached | Offline send (queued outbox); delete online-only | routine | LWW for messages |
| Operations (9) | Cached | Offline-tolerant | routine | server-wins |
| Analytics (10) | Cached (aggregates have short TTL) | No writes | — | — |
| Settings (11) | Cached | Online-only | — | — |

Any deviation from this table is a domain contract revision.

## Sync engine contract

One engine, one set of loops, one set of adapters.

### Adapter registration

Every domain registers one adapter:

    interface SyncAdapter {
      domain: string
      version: number                    // bump on schema-shape change

      // Pull: what to fetch for this domain, given a cursor.
      pull(cursor: string | null): Promise<{
        entities: { entity: string; id: string; payload: unknown; version: number; ttl_s?: number }[]
        newCursor: string | null
      }>

      // Push: apply one outbox item.
      push(item: OutboxItem): Promise<
        | { ok: true }
        | { ok: false; class: 'network' | 'auth' | 'validation' | 'conflict' | 'server'; message: string; serverState?: unknown }
      >

      // Conflict resolution: called when push returns class='conflict' and sensitivity ≠ critical.
      resolveConflict(item: OutboxItem, serverState: unknown): Promise<'local' | 'server' | 'merged', unknown>

      // Cache invalidation surface (table names the domain's hooks depend on).
      cacheTables: string[]
    }

Registration happens once in `frontend/foundation/offline/adapters.ts`.
Adding a domain adds one import and one registration line.

### Pull loop

- Triggered on: app boot (after session resolve), reconnect, foreground
  after 60s background, and every 60s while online.
- Per domain: `pull(cursor)` → upsert into `cache_entities` → update
  `sync_state.last_pull_cursor` → emit realtime query invalidation for
  `cacheTables`.
- Errors are non-fatal — a failed pull for one domain does not stop others.

### Push loop

- Triggered on: reconnect, foreground, and after every successful enqueue
  if currently online.
- Per domain: select oldest pending/inflight/blocked-ineligible item
  (`next_attempt_at <= now()`), push it, update row based on result.
- Ordering is per-domain FIFO, not global. This is intentional: a failing
  finance item does not block attendance marks.

### Realtime bridge

- Subscribe to Supabase realtime on each domain's tables (server-side
  filtered by RLS).
- Incoming events upsert into `cache_entities`.
- If an entity is also pending in `outbox` with sensitivity `elevated` or
  `critical`, mark it as a potential conflict for user resolution.
- Never apply a realtime update over an unconfirmed critical pending item.

## Cache eviction

- `cache_entities.ttl_s` NULL means no expiry (core rosters, school profile).
- Entities with TTL are evicted when `now() > fetched_at + ttl_s` **and**
  not referenced by an open screen.
- A hard cap of 200MB per device; LRU eviction under pressure.

## What the user sees

- Global offline pill in the app shell: `Synced` / `Syncing…` / `N pending` /
  `N needs confirmation` / `Error (tap)`.
- Per-domain badges in that domain's header.
- A sync detail sheet from the global pill: queue contents, per-item status,
  retry / discard / confirm actions.
- Sensitivity drives the badge colour: routine = subtle, elevated = brass,
  critical = rust.

## Test harness

A `StubSyncServer` in `frontend/foundation/offline/testing/` that
implements the adapter interface against an in-memory database and can be
scripted to fail with any of the retry classes on demand.

Every domain ships a conformance test:

- Round-trip a create, a read, an update, offline.
- Reconnect and verify replay.
- Force a `conflict` on an `elevated` item and verify the diff sheet opens.
- Force a `validation` error and verify the item is dead but visible.
- Force a `critical` item and verify it does **not** auto-replay.

## Storage backend selection

    import { Capacitor } from '@capacitor/core'
    import { isTauri } from '@tauri-apps/api/core'
    import { createCapacitorStore, createTauriStore, createWasmStore } from './backends'

    export async function createOfflineStore(): Promise<OfflineStore> {
      if (isTauri()) return createTauriStore()
      if (Capacitor.isNativePlatform()) return createCapacitorStore()
      return createWasmStore()
    }

All three backends use the same SQLite dialect subset. Migrations are SQL
strings in `frontend/foundation/offline/migrations/` and run identically on
all three.

## Versioning

The local schema is versioned (`PRAGMA user_version`). Every shape change is
a migration numbered sequentially. Backend factories run migrations on boot
before any domain adapter is registered.