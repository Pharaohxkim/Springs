import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { GuardianListItem } from '../types';
import { GuardianRow } from './GuardianRow';

const guardian: GuardianListItem = {
  id: 'guardian-1',
  full_name: 'Robin Karanja',
  primary_phone: '0700000000',
  secondary_phone: null,
  email: null,
  relationship_default: 'parent',
  address_city: null,
  linked_students_count: 1,
  created_at: '2026-01-01T00:00:00Z',
};

describe('GuardianRow', () => {
  it('exposes preview state and supports keyboard activation', () => {
    const onActivate = vi.fn();
    render(<GuardianRow guardian={guardian} active onActivate={onActivate} />);

    const row = screen.getByRole('button');
    expect(row).toHaveAttribute('aria-pressed', 'true');
    expect(row).toHaveAttribute('tabindex', '0');

    fireEvent.keyDown(row, { key: 'Enter' });
    fireEvent.keyDown(row, { key: ' ' });

    expect(onActivate).toHaveBeenCalledTimes(2);
  });
});
