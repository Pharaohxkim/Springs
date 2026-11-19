# Adding a Domain

The walk-over test holds when adding a new domain requires **only** edits to:

1. `src/domains/<name>/` (a new folder)
2. `src/foundation/routing/routes.ts` (one line per top-level route)
3. `supabase/migrations/NNNN_<name>.sql` (schema)
4. `docs/freeze/DOMAIN_<n>_FROZEN.md` (freeze doc)

And **nothing else**. Zero edits to:
- `src/foundation/*` (other than routes.ts, and only for route additions)
- `src/app/*` (auto-discovery picks up register.ts)
- `src/pages/*`
- Any other domain

## The checklist

### 1. Create the domain folder

    src/domains/<name>/
    ├── index.ts              (public barrel)
    ├── types.ts
    ├── data/
    ├── hooks/
    ├── components/
    ├── rules/
    ├── pages/
    ├── register.ts           ← REQUIRED for auto-registration
    ├── permissions.ts        (permission strings this domain owns)
    ├── storage.ts            (storage prefix)
    ├── version.ts            (DOMAIN_VERSION)
    ├── readiness.ts          (optional — for complex readiness checks)
    └── __tests__/

### 2. Write `register.ts`

Every domain that has a sync adapter, readiness slice, settings section, or home
widget exports a `register()` function:

    import { registerSyncAdapter } from '@/foundation/offline/adapters';
    import { registerReadiness } from '@/foundation/health';
    import { registerSettingsSection } from '@/foundation/settings';
    import { registerHomeWidget } from '@/foundation/home';
    import { domainSyncAdapter } from './sync.adapter';
    import { DomainSettingsSection } from './components/DomainSettingsSection';
    import { DomainHomeWidget } from './components/DomainHomeWidget';
    import { domainReadinessSlice } from './readiness';

    export function register(): void {
      registerSyncAdapter(domainSyncAdapter);
      registerReadiness(domainReadinessSlice);
      registerSettingsSection({
        id: 'domain-name',
        label: 'Domain Name',
        order: 100,
        permission: null,
        component: DomainSettingsSection,
      });
      registerHomeWidget({
        id: 'domain-name.widget',
        domain: 'domain-name',
        order: 100,
        permissions: ['domain.feature.read'],
        component: DomainHomeWidget,
      });
    }

The app layer discovers this file automatically via `import.meta.glob` in
`src/app/registration/domains.ts`, called by `src/main.tsx` before the React
tree mounts. No manual import required; registered sync adapters are passed to
the sync provider from the registry.

### 3. Add routes

Add to `src/foundation/routing/routes.ts`:

    {
      path: '/domain-name',
      label: 'Domain Name',
      permission: 'domain.feature.read',
      nav: 'side',
      component: lazy(() => import('@/domains/domain-name/pages/IndexPage')),
    },

That's one line per top-level route. Nested routes use `parentPath`:

    {
      path: '/domain-name/:id',
      label: 'Detail',
      parentPath: '/domain-name',
      permission: 'domain.feature.read',
      nav: 'hidden',
      component: lazy(() => import('@/domains/domain-name/pages/DetailPage')),
    },

Breadcrumbs are derived automatically from `parentPath`.

### 4. Add the migration

Create `supabase/migrations/NNNN_<name>.sql` following the template at
`supabase/templates/domain_migration_template.sql`.

Ship a `verify_<name>.sql` in `supabase/tests/`.

### 5. Add the freeze doc

`docs/freeze/DOMAIN_<n>_FROZEN.md` following the format of the existing freeze
files.

### 6. Update the inter-domain register

Add any new dependencies in `docs/adr/A6-inter-domain-register.md`.

That's it. The health page will show the domain's slice within one render.
The sync engine will start pulling/pushing on next reconnect. The settings and
home sections appear immediately. The navigation updates. No other file
changes.

## Verifying the walk-over

After building the domain, run:

    git diff --stat main

The only files that should appear:
- `src/domains/<name>/**` (the new folder)
- `src/foundation/routing/routes.ts` (the route lines)
- `supabase/migrations/NNNN_<name>.sql` (schema)
- `supabase/tests/verify_<name>.sql`
- `docs/freeze/DOMAIN_<n>_FROZEN.md`
- `docs/adr/A6-inter-domain-register.md` (dependencies)

If any file in `src/app/*`, `src/pages/*`, or `src/foundation/*` (other than
`routing/routes.ts`) appears, the foundation has regressed. Fix the foundation
before proceeding.