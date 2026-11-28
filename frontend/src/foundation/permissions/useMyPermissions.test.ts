import { describe, expect, it } from 'vitest';
import { permissionIsGranted, type PermissionRow } from './useMyPermissions';

describe('permissionIsGranted', () => {
  const permissions: PermissionRow[] = [
    { permission_code: 'identity.user.read', scope: {} },
    { permission_code: 'people.student.read', scope: { school_id: 'school-1' } },
  ];

  it('allows a global grant without a requested scope', () => {
    expect(permissionIsGranted(permissions, 'identity.user.read')).toBe(true);
  });

  it('does not expose scoped grants as global grants', () => {
    expect(permissionIsGranted(permissions, 'people.student.read')).toBe(false);
  });

  it('allows a matching scoped grant', () => {
    expect(permissionIsGranted(permissions, 'people.student.read', { school_id: 'school-1' })).toBe(
      true,
    );
    expect(permissionIsGranted(permissions, 'people.student.read', { school_id: 'school-2' })).toBe(
      false,
    );
  });
});
