import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Select } from './Select';

describe('Select', () => {
  it('renders its options inside the nearest native dialog', async () => {
    render(
      <dialog open>
        <Select
          value=""
          onValueChange={vi.fn()}
          options={[
            { value: '', label: 'Choose subject…' },
            { value: 'math', label: 'Mathematics' },
          ]}
        />
      </dialog>,
    );

    fireEvent.pointerDown(screen.getByRole('combobox'), {
      button: 0,
      pointerType: 'mouse',
    });

    const option = await screen.findByRole('option', { name: 'Mathematics' });
    expect(option.closest('dialog')).toBe(screen.getByRole('dialog'));
  });
});
