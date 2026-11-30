import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DetailLayout } from './DetailLayout';

describe('DetailLayout', () => {
  it('can hide a detail sidebar below the desktop breakpoint', () => {
    render(
      <DetailLayout main={<div>Main content</div>} sidebar={<div>Sidebar content</div>} hideSidebarOnMobile />,
    );

    expect(screen.getByRole('complementary')).toHaveClass('hidden', 'lg:flex');
    expect(screen.getByText('Sidebar content')).toBeInTheDocument();
  });

  it('keeps the sidebar visible by default for existing detail pages', () => {
    render(<DetailLayout main={<div>Main content</div>} sidebar={<div>Sidebar content</div>} />);

    expect(screen.getByRole('complementary')).toHaveClass('flex');
    expect(screen.getByRole('complementary')).not.toHaveClass('hidden');
  });
});
