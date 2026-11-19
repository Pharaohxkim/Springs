import { describe, it, expect } from 'vitest';
import { SUB_ROLES, subRolesFor } from '../constants';

describe('SUB_ROLES', () => {
  it('every system role is present', () => {
    for (const code of [
      'super_admin', 'principal', 'deputy', 'bursar',
      'class_teacher', 'subject_teacher', 'guardian', 'student', 'staff',
    ]) {
      expect(SUB_ROLES).toHaveProperty(code);
    }
  });

  it('bursar exposes accounts and procurement sub-roles', () => {
    expect(subRolesFor('bursar')).toEqual(['accounts', 'procurement']);
  });

  it('roles with no sub-roles return null', () => {
    expect(subRolesFor('principal')).toBeNull();
    expect(subRolesFor('guardian')).toBeNull();
  });

  it('unknown role returns null', () => {
    expect(subRolesFor('nonexistent')).toBeNull();
  });
});