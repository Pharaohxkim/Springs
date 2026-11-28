import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { MobileTabBar } from './MobileTabBar';

vi.mock('./useVisibleNavigation', () => ({
  useVisibleNavigation: () => ({
    tabs: [{ path: '/people/students', label: 'Students' }],
    groups: [],
  }),
}));

describe('MobileTabBar', () => {
  it('marks the active tab semantically and with a non-color indicator', () => {
    render(
      <MemoryRouter initialEntries={['/people/students']}>
        <MobileTabBar />
      </MemoryRouter>,
    );

    const activeTab = screen.getByRole('link', { name: 'Students' });

    expect(activeTab).toHaveAttribute('aria-current', 'page');
    expect(activeTab.querySelector('[aria-hidden="true"]')).toHaveClass('bg-brass');
  });
});
