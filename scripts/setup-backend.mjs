import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

/**
 * Creates backend/.venv and installs the backend in editable mode.
 * Works on Windows and POSIX without a shell `||` fallback.
 */
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const backend = join(root, 'backend');

function run(command, args, label) {
  console.log(`\n→ ${label}`);
  const result = spawnSync(command, args, {
    cwd: backend,
    stdio: 'inherit',
    env: process.env,
  });
  if (result.status !== 0) {
    console.error(`${label} failed (exit ${result.status ?? 'unknown'}).`);
    process.exit(result.status ?? 1);
  }
}

const basePython = process.platform === 'win32' ? 'python' : 'python3';

if (!existsSync(join(backend, '.venv'))) {
  run(basePython, ['-m', 'venv', '.venv'], 'create virtualenv');
}

const python =
  process.platform === 'win32'
    ? join(backend, '.venv', 'Scripts', 'python.exe')
    : join(backend, '.venv', 'bin', 'python');

run(python, ['-m', 'pip', 'install', '--upgrade', 'pip'], 'upgrade pip');
run(python, ['-m', 'pip', 'install', '-e', '.[dev]'], 'install backend (editable)');

console.log('\n✓ backend ready. Start it with `npm run dev`.');
