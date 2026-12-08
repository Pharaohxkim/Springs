// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { cn } from './cn';

describe('cn', () => {
  it('keeps custom text colors alongside custom font sizes', () => {
    expect(cn('text-ink-inverse text-small')).toBe('text-ink-inverse text-small');
  });

  it('merges custom text colors and font sizes independently', () => {
    expect(cn('text-ink text-small text-ink-inverse text-caption')).toBe(
      'text-ink-inverse text-caption',
    );
  });
});
