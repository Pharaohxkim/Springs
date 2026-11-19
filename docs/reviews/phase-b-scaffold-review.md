# Phase B scaffold review — first-run failures, ADR drift, config bugs

**Reviewed:** every file in the tree at `frontend/`, `backend/`, `supabase/`, `scripts/`, `.github/`, root `package.json`, `README.md`.
**Verdict:** the scaffold is real and the library choices are defensible. But **nine things fail on first run**, and **four contradict Phase A** — including the two contradictions the earlier reviews were specifically about (email login; the failing palette now duplicated into code).

Most of these are 5–30 minute fixes. Two are decisions.

---

## 1. What's right

- **Tailwind's theme replaced, not extended.** `theme.colors`, `fontSize`, `spacing`, `borderRadius`, `boxShadow`, `transitionDuration` are all overridden, so `p-7`, `text-lg` and `bg-gray-100` genuinely don't exist. This is the strongest single implementation of the A5 discipline in the scaffold.
- **Radix for behaviour, tokens for skin.** Correct call; focus traps and aria wiring are not worth re-implementing.
- **`cva` + `tailwind-merge` + `clsx`** is the right trio for a token-driven system.
- **Self-hosted variable fonts via Fontsource.** No CDN, no privacy problem.
- **`ALLOWLIST` + an AST test** for the Python service role — better than prose, even though it has holes (§4).
- **`launchAutoHide: false` + `launchShowDuration: 0`** in Capacitor — the D2 anti-white-screen contract, correctly configured.
- **COOP/COEP on the dev server** for SQLite-WASM/OPFS — most projects discover this after the first cryptic error.
- **`strictTypeChecked` + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes`** — the right floor for nine domains.
- **Separate root scripts for Windows** (`dev:backend:win`) — the intent is right, the wiring isn't (§3.4).

---

## 2. Will fail on first run

| # | Symptom | Cause | Fix |
|---|---|---|---|
| F-1 | `npm ci` fails immediately in CI | **No lockfile anywhere** (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock` all absent) | Commit `frontend/package-lock.json` (and root). Pick npm and stay with it — the docs still say pnpm in places. |
| F-2 | Backend CI fails at collection | `Settings()` has three **required** fields; `test_health` imports `app.main`; CI sets no env | Either give dev defaults (`supabase_url: str = "http://127.0.0.1:54321"`), make settings lazy, or add an `env:` block to the backend job. Do the first two. |
| F-3 | `npm run lint` errors on files not in a TS project | `projectService: true` + `vitest.config.ts`, `postcss.config.js`, `eslint.config.js` are outside `tsconfig.include` | Add `vitest.config.ts`/`postcss.config.js` to `include`, or set `parserOptions.allowDefaultProject` with an explicit glob list, or add those files to a tsconfig. |
| F-4 | `npm run dev` fails **on this Windows machine** | `dev:backend` hardcodes `.venv/bin/uvicorn` | Use a cross-platform runner: `cd backend && python -m uvicorn app.main:app --reload --port 8000` with the venv activated, or `cross-env` + a small `dev.mjs`. The `:win` variant existing is not enough — `npm run dev` is the documented entry point. |
| F-5 | `tauri build` fails at bundling | **No `frontend/src-tauri/icons/` directory at all.** `tauri.conf.json` references `icons/32x32.png`, `icons/128x128.png`, `icons/icon.icns`, `icons/icon.ico` | The icons you described are not in the tree. Generate them (`npx @tauri-apps/cli icon crest.png`) and commit; `@capacitor/assets` won't produce `.icns`/`.ico`. |
| F-6 | `npm run gen:types` fails | `frontend/src/types/` does not exist; `>` cannot create directories | `mkdir -p frontend/src/types` in the script; also make it cross-platform (it is bash-only, and `npm run gen:types` on Windows needs Git Bash or WSL). |
| F-7 | `npm run e2e` fails | `@playwright/test` installed, **no `playwright.config.ts`**, no `frontend/e2e/` | Add the config now (webServer: `npm run dev`, baseURL, three projects) even with zero specs. |
| F-8 | `tauri dev` HMR never connects | CSP `connect-src` lists only `127.0.0.1:54321`; Vite HMR needs `ws://localhost:5173` and `http://localhost:5173` | Add both to `connect-src`, or use a dev-only CSP. |
| F-9 | `supabase db reset` / migration CI is a no-op or errors | `supabase/migrations/` and `supabase/tests/` **do not exist**; CI loops `verify_*.sql` with `nullglob` (silently passes) and calls `supabase db execute`, which may not exist in the pinned CLI | Create both directories with a placeholder; verify the command (`supabase db test` for pgTAP, or `psql "$DB_URL" -f`); pin the CLI version instead of `latest`. |

---

## 3. Contradictions with Phase A

**C-1. The failing palette is now in code, twice.** `index.css` and `tokens.ts` both carry `--brass #A87537` for links, `--brass-hover #B88444`, `--ink-faint #8B8378` for meta, `--state-warn = brass`, and `--line` for form borders. The A5 patch table (brass-text #7A5220, brass-text-hover #6E4A1B, ink-faint #6E665B, line-input #857A65, warn #8A5720) was not applied. This is now a three-file change instead of one — and the ESLint/stylelint rules that would catch it don't exist yet.

**C-2. Login is still email + magic link** (`LoginPage.tsx:35,103`), with `autoComplete="email"` and the placeholder `you@suzzie.springs`. Third document, now code. Springs ID never appears.

**C-3. `@tanstack/react-query-persist-client` is a dependency.** A3 and the earlier review decided SQLite is the single source of truth and the query cache is not persisted. Either remove the package or document why it exists; leaving it invites the four-cache problem back in a later PR.

**C-4. Animations referenced but not installed.** `animate-in fade-in slide-in-from-bottom-2` requires `tailwindcss-animate`, which is not a dependency and not in the plugins array. The classes silently do nothing — a good example of why the token-only rule needs a lint rule, not just a config.

Also: `bg-ruled` is a `repeating-linear-gradient` — A5 says no gradients, and the login uses it full-screen at 8%, which is the opposite of "under 10% of surfaces". `tracking-[0.08em]` and `max-w-[380px]` are arbitrary values that the token discipline forbids. `CrestPlaceholder` lives in `App.tsx` and is imported by a page — a circular import and a layering violation; it belongs in `foundation/design` (and the real crest is still a placeholder in three places: `public/crest.svg`, `App.tsx`, and the favicon).

---

## 4. Config bugs

1. **Tailwind's implicit border/ring colours now point at ink or blue.** Replacing `theme.colors` removes `gray`, and Tailwind's defaults fall back: `border` alone becomes `currentColor` (ink, very dark), `divide` likewise, and `ring` falls back toward blue — off-palette. Add `borderColor: { DEFAULT: 'var(--line)' }`, `ringColor: { DEFAULT: 'var(--brass)' }`, `divideColor`, `placeholderColor`, and `accentColor` (native checkboxes/radios would otherwise render browser blue).
2. **Fraunces optical size is pinned at 144 for every heading.** `index.css:74` sets `'opsz' 144`, designed for 144 pt display. At `text-h1` (30 px) and `text-h4` (18 px) the serif renders too thin and too tight. Use `font-optical-sizing: auto`, or per-size values (h1 ≈ 36, h3 ≈ 20).
3. **`SOFT`/`WONK` may be no-ops.** Fontsource variable packages frequently ship only the `wght` axis; `font-variation-settings: 'SOFT' 0, 'WONK' 0` is then silently ignored. Verify the shipped font's axes (`fonttools ttLib` or the package metadata) before relying on them for the "warm but not wonky" look.
4. **`tsc -b` in `npm run build` may not do what you expect** with `noEmit: true` on a non-composite project. CI doesn't hit it (`build:web` skips `tsc`), but local builds will. If it errors, use `tsc --noEmit && vite build`.
5. **Peer-dep risk on Vite 6.** `vitest ^2.1.4` and `@vitejs/plugin-react ^4.3.3` were released against Vite 5. `npm install` will likely warn (npm 10 tolerates it) but you can end up with two Vite copies. Run `npm ls vite` after install; bump Vitest to a version that declares Vite 6 if it complains.
6. **`jwt_expiry = 3600`** in `supabase/config.toml` — an hour of valid access token after "sign out everywhere". Set 900.
7. **`enable_signup = true` (both blocks).** Anyone can self-register into a school system. Set false; provision accounts through admin RPCs.
8. **No CORS in FastAPI.** The first browser call from :5173 to :8000 fails. Add `CORSMiddleware` with an explicit origin list now, not in Phase J.
9. **Encryption enabled without key management.** `androidIsEncryption: true` / `iosIsEncryption: true` require `setEncryptionSecret` before the database opens; the plugin will refuse requests otherwise. Implement the Keystore/biometric key first, or set both false until you do. Note the browser backend has no encryption at all — the per-backend table from the review still needs writing.
10. **`@capacitor/preferences` is still in the dependency list** and there is no secure-storage plugin. Session tokens must not live in Preferences or in `session_cache` SQLite.
11. **No Postgres driver, but A1 specifies `FOR UPDATE SKIP LOCKED`.** `supabase-py` talks to PostgREST, which cannot do row-lock claiming. Add `psycopg[binary]` with `SUPABASE_DB_URL`, or — better — implement `claim_jobs()` as a `SECURITY DEFINER` function and call it via RPC.
12. **`test_allowlist.py` is bypassable.** It only inspects `ast.ImportFrom`; `import supabase` passes, and nothing asserts that functions in `ops/` are members of `ALLOWLIST` (the docstring claims both). Also `path.read_text()` without `encoding="utf-8"` will misbehave on Windows with non-ASCII content.
13. **No PWA manifest or service worker.** `build:web` emits a plain SPA; `theme-color` is set but there is no `manifest.webmanifest`, no icons, no precache — so "PWA" is currently a browser tab, not an installable offline app.
14. **UI dependencies missing for A5's own component list.** No Radix checkbox, radio-group, slider, avatar, progress, or scroll-area; no `EntryGrid`/`DataTable` data layer. Either add them now or label F2 as partially deferred.
15. **`color-scheme`, safe-area insets, and `@media print` are absent.** Dark-mode Android renders dark form controls inside your light app; notched devices put the shell under the status bar; and the A5 print spec has no CSS at all.

---

## 5. Missing for the Phase B exit criteria (A7)

A7 promises more than the tree currently contains:

| A7 claims | Reality |
|---|---|
| `frontend/src/types/` generated Supabase types | missing |
| `frontend/src/shared/`, `frontend/e2e/`, `@/lib/supabase` | missing |
| `supabase/migrations/`, `supabase/tests/`, `docs/freeze/`, `docs/env.md` | missing |
| `make install` / `make dev` / `make test` / `make types` | no Makefile; README uses `npm run` |
| Pre-commit hooks (lint, typecheck, gitleaks, migration numbering) | not installed (no husky/lint-staged/lefthook) |
| stylelint with token-only CSS rule | stylelint installed, **no config file**, no rule |
| Lint: no permission string literals, no `supabase.from` outside `data/`, TSDoc on exports | none of these rules implemented |
| CI: all three builds, Playwright, Storybook, bundle budget | CI builds web only |

This matters because A7's authority is "enforced by lint and CI, not by convention alone". Right now the enforcement is a config file with two zones and a rule that doesn't fire.

**The domain import rule specifically:** `no-restricted-imports` groups are *gitignore-style* patterns, not extglob. `@/domains/!(${name})/**` will not behave as written — likely never matching, which means deep imports pass silently. Generate explicit patterns per domain (`@/domains/<other>/*` for every other name) or use a small custom rule; and exclude `index.ts` so the barrel stays legal.

**Also missing from the scaffold:** `README` has no env step (`cp .env.example .env`), no Windows notes, and no Docker prerequisite for `supabase start`; `npm run lint` doesn't run `ruff`; `test:backend` uses a Unix-only path; `gen:types` is bash-only. The "10 minutes from a fresh clone" promise fails on Windows today for three separate reasons.

---

## 6. What I'd do now, in order

1. Commit lockfiles; pick npm everywhere and fix the docs that say pnpm.
2. Backend settings: dev defaults or lazy init; add `.env` copy step to README; add CORS.
3. Fix `npm run dev` for Windows (the machine this is being built on).
4. Apply the A5 patch table to `index.css` **and** `tokens.ts` before any component reads them; add the contrast table as a comment block in `tokens.ts`.
5. Rewrite `LoginPage` for Springs ID; move `CrestPlaceholder` to `foundation/design`.
6. Remove `react-query-persist-client`; decide on `@capacitor/preferences` vs a secure-storage plugin.
7. Tailwind defaults (`borderColor.DEFAULT`, `ringColor.DEFAULT`, `accentColor`) and `opsz`.
8. Generate Tauri icons; create `src/types`, `e2e/`, `supabase/migrations`, `supabase/tests`, `docs/freeze`.
9. Fix the ESLint project policy and the domain import rule; add stylelint config; then the missing A7 lint rules.
10. `jwt_expiry=900`, `enable_signup=false`; write the per-backend encryption table.

---

## 7. Bottom line

The scaffold is a good skeleton with a leaky roof. The choices are sound; the wiring has nine first-run failures and four decisions that Phase A already settled differently. The most expensive of these is C-1: the palette is now duplicated in CSS and TS, so the contrast fixes cost twice as much as they did yesterday — which is exactly the argument for generating one token source instead of "mirroring" A5.

Fix the nine failures and the four contradictions, and Phase B is genuinely done. Phase C can then start on a foundation that doesn't teach the first domain the wrong patterns.
