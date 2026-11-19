export const LATEST_SCHEMA_VERSION = 1;

export const MIGRATIONS: Record<number, string[]> = {
  1: [
    `create table if not exists cache_entities (
      domain      text not null,
      entity      text not null,
      cache_id    text not null,
      school_id   text not null,
      payload     text not null,
      version     integer not null default 0,
      fetched_at  text not null,
      ttl_s       integer,
      primary key (domain, entity, cache_id)
    )`,
    `create index if not exists cache_entities_lookup on cache_entities (domain, entity)`,
    `create index if not exists cache_entities_eviction on cache_entities (fetched_at)`,

    `create table if not exists outbox (
      id              text primary key,
      domain          text not null,
      action          text not null,
      scope           text,
      payload         text not null,
      sensitivity     text not null check (sensitivity in ('routine', 'elevated', 'critical')),
      retry_class     text not null check (retry_class in ('network', 'auth', 'validation', 'conflict', 'server')),
      created_at      text not null,
      attempts        integer not null default 0,
      last_error      text,
      next_attempt_at text not null,
      status          text not null default 'pending'
                      check (status in ('pending', 'inflight', 'blocked', 'confirmed', 'dead')),
      confirmed_at    text
    )`,
    `create index if not exists outbox_drain on outbox (domain, status, next_attempt_at)`,
    `create index if not exists outbox_pending on outbox (status) where status in ('pending', 'blocked')`,

    `create table if not exists sync_state (
      domain           text primary key,
      last_pull_tick   text,
      last_pull_at     text,
      last_push_at     text
    )`,

    `create table if not exists session_cache (
      singleton  integer primary key default 1 check (singleton = 1),
      payload    text not null,
      updated_at text not null
    )`,

    `create table if not exists device_meta (
      singleton     integer primary key default 1 check (singleton = 1),
      device_id     text not null,
      label         text not null,
      kind          text not null,
      capabilities  text not null default '{}'
    )`,
  ],
};