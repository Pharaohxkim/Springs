/**
 * Discovers every domain's register.ts or register.tsx at build time and runs it.
 * Adding a domain is zero-lines here if the domain follows the
 * `src/domains/<name>/register.ts[x]` convention.
 */

import { registerFoundationReadiness } from '@/foundation/health';
import { registerFoundationSettings } from '@/foundation/settings';
import { registerFoundationWidgets } from '@/foundation/home';

interface DomainRegisterModule {
  register: () => void;
}

const domainModules = import.meta.glob<DomainRegisterModule>(
  '../../domains/*/register.{ts,tsx}',
  { eager: true },
);

let registered = false;

export function registerAllDomains(): void {
  if (registered) return;
  registered = true;

  // Foundation registers its own slices/settings/widgets first so they
  // appear in the health page above domain sections.
  registerFoundationReadiness();
  registerFoundationSettings();
  registerFoundationWidgets();

  for (const [path, mod] of Object.entries(domainModules)) {
    try {
      mod.register();
    } catch (err) {
      console.error(`[domain registration] ${path} failed`, err);
    }
  }
}