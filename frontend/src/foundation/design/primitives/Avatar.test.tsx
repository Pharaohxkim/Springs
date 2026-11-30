import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Avatar } from './Avatar';

describe('Avatar', () => {
  it('uses the display name for fallback initials instead of the seed', () => {
    render(<Avatar name="Jane Wanjiku" seed="0de01b11-9201-4e17-9e99-68a2fcb5d7e4" />);

    expect(screen.getByText('JW')).toBeInTheDocument();
  });

  it('shows the name initials when the photo fails to load', () => {
    render(<Avatar name="Jane Wanjiku" src="/missing-photo.png" />);

    const photo = screen.getByRole('img').querySelector('img');
    expect(photo).not.toBeNull();
    if (photo) fireEvent.error(photo);

    expect(screen.getByText('JW')).toBeVisible();
  });
});
