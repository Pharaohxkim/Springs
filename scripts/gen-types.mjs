import { mkdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

/**
 * Regenerates frontend/src/types/supabase.ts from the local Supabase schema.
 * Requires `supabase start` (see README). Cross-platform: no bash, and the
 * output directory is created when missing.
 */
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'frontend', 'src', 'types');
const outFile = join(outDir, 'supabase.ts');

const args = ['gen', 'types', 'typescript', '--local', '--schema', 'public'];
const shell = process.platform === 'win32';

let result = spawnSync('supabase', args, { encoding: 'utf8', shell });
if (result.status !== 0) {
  // Fall back to the project-local CLI when the global one is absent.
  result = spawnSync('npx', ['--yes', 'supabase', ...args], {
    encoding: 'utf8',
    shell,
  });
}

if (result.status !== 0) {
  console.error('supabase gen types failed.');
  if (result.stderr) console.error(result.stderr.trim());
  console.error('\nIs Supabase running? Start it with `npm run supabase:start`.');
  process.exit(result.status ?? 1);
}

if (!result.stdout.trim()) {
  console.error('supabase gen types returned no output. Nothing written.');
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
writeFileSync(outFile, result.stdout, 'utf8');
console.log(`OK: types regenerated -> ${outFile}`);
