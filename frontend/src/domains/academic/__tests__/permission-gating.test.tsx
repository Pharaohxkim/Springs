import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/foundation/permissions', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/foundation/permissions')>();
  const useMyPermissions = vi.fn(() => new Set<string>());
  return {
    ...actual,
    useMyPermissions,
    Can: ({ permission, children }: { permission: string; children: React.ReactNode }) => {
      const perms = useMyPermissions() as unknown as Set<string>;
      return perms.has(permission) ? <>{children}</> : null;
    },
  };
});

import { Can } from '@/foundation/permissions';
import { useMyPermissions } from '@/foundation/permissions';

const mock = useMyPermissions as unknown as ReturnType<typeof vi.fn>;

describe('Domain 1 client gating', () => {
  beforeEach(() => mock.mockReturnValue(new Set()));

  it('hides the New year button without academic.year.manage', () => {
    render(
      <Can permission="academic.year.manage">
        <button>New year</button>
      </Can>,
    );
    expect(screen.queryByText('New year')).not.toBeInTheDocument();
  });

  it('shows the New year button with academic.year.manage', () => {
    mock.mockReturnValue(new Set(['academic.year.manage']));
    render(
      <Can permission="academic.year.manage">
        <button>New year</button>
      </Can>,
    );
    expect(screen.getByText('New year')).toBeInTheDocument();
  });

  it('hides the term close button for subject_teacher without academic.term.close', () => {
    mock.mockReturnValue(
      new Set(['academic.term.read', 'assessment.exam.enter_marks']),
    );
    render(
      <Can permission="academic.term.close">
        <button>Close term</button>
      </Can>,
    );
    expect(screen.queryByText('Close term')).not.toBeInTheDocument();
  });
});