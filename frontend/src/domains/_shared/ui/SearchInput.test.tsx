import { createRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SearchInput } from './SearchInput';

describe('SearchInput', () => {
  it('keeps the search icon anchored to an input with clear leading space', () => {
    render(
      <SearchInput
        value=""
        onChange={vi.fn()}
        placeholder="Search users"
        className="w-full"
      />,
    );

    const input = screen.getByRole('textbox', { name: 'Search users' });
    expect(input).toHaveClass('!pl-10');
    expect(input.parentElement).toHaveClass('relative');
  });

  it('forwards entered search text', () => {
    const onChange = vi.fn();
    render(<SearchInput value="" onChange={onChange} />);

    fireEvent.change(screen.getByRole('textbox', { name: 'Search' }), {
      target: { value: 'alex' },
    });

    expect(onChange).toHaveBeenCalledWith('alex');
  });

  it('forwards the input ref for keyboard shortcuts', () => {
    const inputRef = createRef<HTMLInputElement>();
    render(<SearchInput value="" onChange={vi.fn()} inputRef={inputRef} />);

    expect(inputRef.current).toBe(screen.getByRole('textbox', { name: 'Search' }));
  });
});
