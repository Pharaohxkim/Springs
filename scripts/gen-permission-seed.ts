/**
 * Generates supabase/migrations/0004_permission_seed.sql from the catalog.
 * Run with: npm run gen:permission-seed
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ALL_PERMISSIONS } from '../frontend/src/foundation/permissions/catalog';
import { DEFAULT_ROLES } from '../frontend/src/foundation/permissions/roles';

const OUT = join(process.cwd(), 'supabase/migrations/0004_permission_seed.sql');

function esc(s: string): string {
  return s.replace(/'/g, "''");
}

function roleBundle(role: (typeof DEFAULT_ROLES)[number]): string {
  if (role.permissions === 'all') {
    const excluded = role.exclude ?? [];
    const excludeClause = excluded.length
      ? `and p.code not in (${excluded.map((x) => `'${x}'`).join(', ')})`
      : '';
    return `insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r, public.permissions p
where r.code = '${role.code}'
  ${excludeClause}
on conflict do nothing;`;
  }
  if (role.permissions.length === 0) return '';
  return `insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r, public.permissions p
where r.code = '${role.code}'
  and p.code in (${role.permissions.map((x) => `'${x}'`).join(', ')})
on conflict do nothing;`;
}

const permissionLines = ALL_PERMISSIONS.map(
  (p) => `  ('${p.code}', '${p.domain}', '${p.scope_kind}', '${esc(p.description)}')`,
).join(',\n');

const roleLines = DEFAULT_ROLES.map(
  (r) => `  ('${r.code}', '${esc(r.name)}', true)`,
).join(',\n');

const bundleBlocks = DEFAULT_ROLES.filter((r) => r.code !== 'super_admin')
  .map(roleBundle)
  .filter(Boolean)
  .join('\n\n');

const sql = `-- 0004_permission_seed.sql — Generated from frontend/src/foundation/permissions/
-- DO NOT EDIT. Run \`npm run gen:permission-seed\` after catalog edits.

insert into public.permissions (code, domain, scope_kind, description) values
${permissionLines}
on conflict (code) do nothing;

insert into public.roles (code, name, is_system) values
${roleLines}
on conflict (school_id, code) do nothing;

${bundleBlocks}
`;

writeFileSync(OUT, sql);
console.log(`✓ wrote ${OUT}`);