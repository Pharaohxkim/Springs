import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { TeachingSettingsSection } from './TeachingSettingsSection';

const mocks = vi.hoisted(() => ({
  permissions: [] as string[],
}));

vi.mock('@/foundation/permissions', () => ({
  useCan: (permission: string) => ({
    allowed: mocks.permissions.includes(permission),
    loading: false,
  }),
}));

describe('TeachingSettingsSection permissions', () => {
  beforeEach(() => {
    mocks.permissions = ['teaching.subject.read'];
  });

  it('only shows links for permissions the user holds', () => {
    render(
      <MemoryRouter>
        <TeachingSettingsSection />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Subjects' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Grade × subject matrix' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Allocations' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Workload' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Substitutes' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Timetable' })).not.toBeInTheDocument();
  });

  it('shows teaching destinations for their corresponding permissions', () => {
    mocks.permissions.push(
      'teaching.subject.update',
      'teaching.allocation.read',
      'teaching.workload.read_all',
      'teaching.allocation.substitute',
      'teaching.timetable.read',
    );

    render(
      <MemoryRouter>
        <TeachingSettingsSection />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Subjects' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Grade × subject matrix' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Allocations' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Workload' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Substitutes' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Timetable' })).toBeInTheDocument();
  });
});
