// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { color, tokens } from './tokens';

const css = readFileSync(new URL('../../index.css', import.meta.url), 'utf8');
const tailwind = readFileSync(new URL('../../../tailwind.config.ts', import.meta.url), 'utf8');

/** `--token: value;` declarations, excluding those inside comments. */
function cssVariables(source: string): Map<string, string> {
  const withoutComments = source.replace(/\/\*[\s\S]*?\*\//g, '');
  const found = new Map<string, string>();
  const pattern = /^\s*--([a-z0-9-]+)\s*:\s*([^;]+);/gm;
  for (const match of withoutComments.matchAll(pattern)) {
    const [, name, value] = match;
    if (name && value) found.set(name, value.trim());
  }
  return found;
}

const root = css.match(/:root\s*\{([\s\S]*?)\}/)?.[1] ?? '';
const variables = cssVariables(root);

describe('design tokens', () => {
  it('mirrors every colour token into index.css', () => {
    const missing: string[] = [];
    const mismatched: string[] = [];

    for (const [name, value] of Object.entries(color)) {
      const declared = variables.get(name);
      if (!declared) {
        missing.push(`--${name}`);
      } else if (declared.toUpperCase() !== value.toUpperCase()) {
        mismatched.push(`--${name}: css=${declared} tokens=${value}`);
      }
    }

    expect(missing, 'colour tokens missing from index.css').toEqual([]);
    expect(mismatched, 'colour tokens out of sync with index.css').toEqual([]);
  });

  it('does not reference undefined CSS variables from Tailwind', () => {
    const referenced = new Set<string>();
    for (const match of tailwind.matchAll(/var\(--([a-z0-9-]+)\)/g)) {
      if (match[1]) referenced.add(match[1]);
    }

    const undefinedVariables = [...referenced].filter((name) => !variables.has(name));
    expect(undefinedVariables, 'Tailwind references variables absent from index.css').toEqual([]);
  });

  it('keeps the token scales non-empty', () => {
    expect(Object.keys(tokens.space).length).toBeGreaterThan(8);
    expect(tokens.space['11']).toBe(tokens.touchTarget);
    expect(tokens.space['14']).toBe('56px');
    expect(Object.keys(tokens.fontSize)).toEqual(
      expect.arrayContaining(['display', 'h1', 'body', 'caption', 'stamp']),
    );
    expect(tokens.touchTarget).toBe('44px');
  });
});
