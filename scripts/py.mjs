import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

/**
 * Runs a Python module with the backend virtualenv's interpreter.
 * Cross-platform on purpose: `npm run dev` must work on Windows.
 *
 *   node scripts/py.mjs -m uvicorn app.main:app --reload --port 8000
 *   node scripts/py.mjs -m pytest -q
 */
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const backend = join(root, 'backend');
const venv = join(backend, '.venv');

const python =
  process.platform === 'win32'
    ? join(venv, 'Scripts', 'python.exe')
    : join(venv, 'bin', 'python');

if (!existsSync(python)) {
  console.error(
    `Python virtualenv not found at ${venv}.\n` +
      'Run `npm run setup:backend` first (see README).',
  );
  process.exit(1);
}

const child = spawn(python, process.argv.slice(2), {
  cwd: backend,
  stdio: 'inherit',
  env: process.env,
});

child.on('error', (error) => {
  console.error(error.message);
  process.exit(1);
});
child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 1);
});
