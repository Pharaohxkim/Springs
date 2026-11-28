import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { Breadcrumbs } from './Breadcrumbs';

describe('Breadcrumbs', () => {
  it('marks the current page and presents ancestors as links', () => {
    render(
      <MemoryRouter>
        <Breadcrumbs
          items={[
            { label: 'Home', to: '/' },
            { label: 'Students', to: '/people/students' },
            { label: 'Avery Taylor' },
          ]}
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Students' })).toBeInTheDocument();
    expect(screen.getByText('Avery Taylor')).toHaveAttribute('aria-current', 'page');
  });

  it('collapses earlier locations but keeps the current page visible', () => {
    render(
      <MemoryRouter>
        <Breadcrumbs
          items={[
            { label: 'Home', to: '/' },
            { label: 'People', to: '/people' },
            { label: 'Students', to: '/people/students' },
            { label: 'Avery Taylor' },
          ]}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('Avery Taylor')).toBeInTheDocument();
    fireEvent.click(screen.getByText('···'));
    expect(screen.getByRole('link', { name: 'People' })).toBeInTheDocument();
  });
});
