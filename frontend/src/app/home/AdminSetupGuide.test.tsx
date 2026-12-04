import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AdminSetupGuide } from './AdminSetupGuide';

describe('AdminSetupGuide', () => {
  it('expands to show only setup steps the admin can access', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AdminSetupGuide
          permissions={[
            { permission_code: 'academic.year.read' },
            { permission_code: 'teaching.allocation.read' },
          ]}
        />
      </MemoryRouter>,
    );

    const heading = screen.getByRole('heading', { name: 'School setup roadmap' });
    const roadmap = heading.closest('details');
    expect(roadmap).not.toHaveAttribute('open');
    await user.click(screen.getByText('2 steps'));
    expect(roadmap).toHaveAttribute('open');

    expect(screen.getByRole('link', { name: /Create the academic year and terms/ })).toHaveAttribute(
      'href',
      '/academic/years',
    );
    expect(screen.getByRole('link', { name: /Allocate teachers to stream subjects/ })).toHaveAttribute(
      'href',
      '/teaching/allocations',
    );
    expect(screen.queryByText('Confirm the school profile')).not.toBeInTheDocument();
  });

  it('does not render when the user has no setup permissions', () => {
    render(
      <MemoryRouter>
        <AdminSetupGuide permissions={[]} />
      </MemoryRouter>,
    );

    expect(screen.queryByRole('heading', { name: 'School setup roadmap' })).not.toBeInTheDocument();
  });
});
