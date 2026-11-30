import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { GuardianLinkedStudent } from '../types';
import { GuardianLinkedStudentCard } from './GuardianLinkedStudentCard';

const student: GuardianLinkedStudent = {
  link_id: 'link-1',
  student_id: 'student-1',
  full_name: 'Cynthia Wanjiku',
  admission_number: 'SSA-STD-2026-00005',
  status: 'active',
  relationship: 'guardian',
  is_primary: true,
  is_emergency: true,
  can_pickup: false,
  has_custody: false,
  stream_name: 'Grade 1 · A',
  grade_name: 'Grade 1',
  photo_url: null,
};

describe('GuardianLinkedStudentCard', () => {
  it('keeps student details and relationship flags readable on the card', () => {
    render(
      <MemoryRouter>
        <GuardianLinkedStudentCard student={student} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Cynthia Wanjiku')).toBeInTheDocument();
    expect(screen.getByText('SSA-STD-2026-00005')).toBeInTheDocument();
    expect(screen.getByText('· Grade 1 · A')).toBeInTheDocument();
    expect(screen.getByRole('link')).not.toHaveTextContent('Grade 1 · Grade 1');
    expect(screen.getByText('Primary')).toBeInTheDocument();
    expect(screen.getByText('Guardian')).toBeInTheDocument();
    expect(screen.getByText('No custody')).toBeInTheDocument();
    expect(screen.getByText('No pickup')).toBeInTheDocument();
    expect(screen.getByText('Emergency contact')).toBeInTheDocument();
  });
});
