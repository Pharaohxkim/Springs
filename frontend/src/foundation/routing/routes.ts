import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { Permission } from '@/foundation/permissions/catalog';

export type NavKind = 'side' | 'tab' | 'hidden';
export type RouteCapability = 'camera' | 'scanner' | 'printer' | 'biometric';

export interface RouteMeta {
  path: string;
  label: string;
  permission: Permission | null;
  permissionsAnyOf?: readonly Permission[];
  scope?: Record<string, unknown>;
  nav: NavKind;
  component: LazyExoticComponent<ComponentType>;
  parentPath?: string;
  resolveCrumb?: (params: Record<string, string>) => string;
  requiresCapability?: RouteCapability;
  devOnly?: boolean;
}

export interface NavigationGroup {
  label: string;
  routes: RouteMeta[];
}

export const ROUTES: RouteMeta[] = [
  {
    path: '/',
    label: 'Home',
    permission: null,
    nav: 'tab',
    component: lazy(() => import('@/pages/HomePage')),
  },
  {
    path: '/settings/:section',
    label: 'Settings',
    permission: null,
    nav: 'tab',
    component: lazy(() => import('@/pages/settings/SettingsLayout')),
  },
  {
    path: '/admin/health',
    label: 'Health',
    permission: 'foundation.health.read',
    nav: 'side',
    component: lazy(() => import('@/foundation/health/pages/HealthPage')),
  },

  // ---- Domain 0 — Identity & Access --------------------------------------
  {
    path: '/identity/users',
    label: 'Users',
    permission: 'identity.user.read',
    nav: 'side',
    component: lazy(() => import('@/domains/identity/pages/UserListPage')),
  },
  {
    path: '/identity/users/invite',
    label: 'Invite user',
    permission: 'identity.user.create',
    nav: 'hidden',
    component: lazy(() => import('@/domains/identity/pages/InviteUserPage')),
    parentPath: '/identity/users',
  },
  {
    path: '/identity/users/:id',
    label: 'User',
    permission: 'identity.user.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/identity/pages/UserDetailPage')),
    parentPath: '/identity/users',
    resolveCrumb: (params) => (params.id ? `User ${params.id.slice(0, 8)}` : 'User'),
  },
  {
    path: '/identity/roles',
    label: 'Roles',
    permission: 'identity.role.read',
    nav: 'side',
    component: lazy(() => import('@/domains/identity/pages/RoleListPage')),
  },
  {
    path: '/identity/roles/:id',
    label: 'Role',
    permission: 'identity.role.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/identity/pages/RoleDetailPage')),
    parentPath: '/identity/roles',
  },
  {
    path: '/identity/permissions',
    label: 'Permissions',
    permission: 'identity.permission.read',
    nav: 'side',
    component: lazy(() => import('@/domains/identity/pages/PermissionCatalogPage')),
  },
  {
    path: '/identity/audit',
    label: 'Audit log',
    permission: 'identity.audit.read',
    nav: 'side',
    component: lazy(() => import('@/domains/identity/pages/AuditLogPage')),
  },
  {
    path: '/identity/school-profile',
    label: 'School profile',
    permission: 'identity.school_profile.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/identity/pages/SchoolProfilePage')),
  },
  // ---- End Domain 0 ------------------------------------------------------

  // ---- Domain 1 — Academic Structure & Calendar --------------------------
  {
    path: '/academic',
    label: 'Academic',
    permission: 'academic.year.read',
    nav: 'side',
    component: lazy(() => import('@/domains/academic/pages/AcademicHomePage')),
  },
  {
    path: '/academic/years',
    label: 'Years',
    permission: 'academic.year.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/academic/pages/YearsPage')),
    parentPath: '/academic',
  },
  {
    path: '/academic/years/:id',
    label: 'Year',
    permission: 'academic.year.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/academic/pages/YearDetailPage')),
    parentPath: '/academic/years',
    resolveCrumb: (params) => (params.id ? `Year ${params.id.slice(0, 8)}` : 'Year'),
  },
  {
    path: '/academic/terms/:id',
    label: 'Term',
    permission: 'academic.term.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/academic/pages/TermDetailPage')),
    parentPath: '/academic',
    resolveCrumb: (params) => (params.id ? `Term ${params.id.slice(0, 8)}` : 'Term'),
  },
  {
    path: '/academic/grades',
    label: 'Grades',
    permission: 'academic.grade.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/academic/pages/GradesPage')),
    parentPath: '/academic',
  },
  {
    path: '/academic/streams',
    label: 'Streams',
    permission: 'academic.stream.read',
    nav: 'side',
    component: lazy(() => import('@/domains/academic/pages/StreamsPage')),
  },
  {
    path: '/academic/streams/:id',
    label: 'Stream',
    permission: 'academic.stream.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/academic/pages/StreamDetailPage')),
    parentPath: '/academic/streams',
    resolveCrumb: (params) => (params.id ? `Stream ${params.id.slice(0, 8)}` : 'Stream'),
  },
  {
    path: '/academic/calendar',
    label: 'Calendar',
    permission: 'academic.calendar.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/academic/pages/CalendarPage')),
    parentPath: '/academic',
  },
  {
    path: '/academic/event-types',
    label: 'Event types',
    permission: 'academic.calendar.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/academic/pages/EventTypesPage')),
    parentPath: '/academic',
  },
  // ---- End Domain 1 ------------------------------------------------------

  // ---- Domain 2 — People (Part 2.1: Students core) -----------------------
  {
    path: '/people',
    label: 'People',
    permission: null,
    permissionsAnyOf: [
      'people.student.read',
      'people.guardian.read',
      'people.staff.read',
      'people.student.create',
      'people.student.import',
      'people.guardian.create',
      'people.staff.create',
      'academic.promotion.plan',
    ],
    nav: 'side',
    component: lazy(() => import('@/domains/people/pages/PeopleHomePage')),
  },
  {
    path: '/people/students',
    label: 'Students',
    permission: 'people.student.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/people/pages/StudentListPage')),
    parentPath: '/people',
  },
  {
    path: '/people/students/new',
    label: 'New student',
    permission: 'people.student.create',
    nav: 'hidden',
    component: lazy(() => import('@/domains/people/pages/StudentNewPage')),
    parentPath: '/people/students',
  },
  {
    path: '/people/students/import',
    label: 'Import students',
    permission: 'people.student.import',
    nav: 'hidden',
    component: lazy(() => import('@/domains/people/pages/StudentImportPage')),
    parentPath: '/people/students',
  },
  {
    path: '/people/students/:id',
    label: 'Student',
    permission: 'people.student.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/people/pages/StudentDetailPage')),
    parentPath: '/people/students',
    resolveCrumb: (params) => (params.id ? `Student ${params.id.slice(0, 8)}` : 'Student'),
  },
  {
    path: '/people/students/:id/edit',
    label: 'Edit student',
    permission: 'people.student.update',
    nav: 'hidden',
    component: lazy(() => import('@/domains/people/pages/StudentEditPage')),
    parentPath: '/people/students',
  },
  {
    path: '/people/students/:id/id-card',
    label: 'ID card',
    permission: 'people.student.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/people/pages/StudentIdCardPage')),
    parentPath: '/people/students',
  },
  {
    path: '/people/alumni',
    label: 'Alumni',
    permission: 'people.student.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/people/pages/AlumniPage')),
    parentPath: '/people',
  },
  {
    path: '/people/promotions',
    label: 'Promotions',
    permission: 'academic.promotion.plan',
    nav: 'hidden',
    component: lazy(() => import('@/domains/people/pages/PromotionPage')),
    parentPath: '/people',
  },
  // ---- End Domain 2 Part 2.1 ---------------------------------------------

  // ---- Domain 2 — People (Part 2.2: Guardians) -----------------------
  {
    path: '/people/guardians',
    label: 'Guardians',
    permission: 'people.guardian.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/people/pages/GuardianListPage')),
    parentPath: '/people',
  },
  {
    path: '/people/guardians/new',
    label: 'New guardian',
    permission: 'people.guardian.create',
    nav: 'hidden',
    component: lazy(() => import('@/domains/people/pages/GuardianNewPage')),
    parentPath: '/people/guardians',
  },
  {
    path: '/people/guardians/:id',
    label: 'Guardian',
    permission: 'people.guardian.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/people/pages/GuardianDetailPage')),
    parentPath: '/people/guardians',
    resolveCrumb: (params) => (params.id ? `Guardian ${params.id.slice(0, 8)}` : 'Guardian'),
  },
  {
    path: '/people/guardians/:id/edit',
    label: 'Edit guardian',
    permission: 'people.guardian.update',
    nav: 'hidden',
    component: lazy(() => import('@/domains/people/pages/GuardianEditPage')),
    parentPath: '/people/guardians',
  },
  // ---- End Domain 2 Part 2.2 ---------------------------------------------

  // ---- Domain 2 — People (Part 2.3: Staff) -----------------------
  {
    path: '/people/staff',
    label: 'Staff',
    permission: 'people.staff.read',
    nav: 'side',
    component: lazy(() => import('@/domains/people/pages/StaffListPage')),
  },
  {
    path: '/people/staff/new',
    label: 'New staff',
    permission: 'people.staff.create',
    nav: 'hidden',
    component: lazy(() => import('@/domains/people/pages/StaffNewPage')),
    parentPath: '/people/staff',
  },
  {
    path: '/people/staff/:id',
    label: 'Staff',
    permission: 'people.staff.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/people/pages/StaffDetailPage')),
    parentPath: '/people/staff',
    resolveCrumb: (params) => (params.id ? `Staff ${params.id.slice(0, 8)}` : 'Staff'),
  },
  {
    path: '/people/staff/:id/edit',
    label: 'Edit staff',
    permission: 'people.staff.update',
    nav: 'hidden',
    component: lazy(() => import('@/domains/people/pages/StaffEditPage')),
    parentPath: '/people/staff',
  },

  {
    path: '/_smoke',
    label: 'Smoke (dev)',
    permission: null,
    nav: 'side',
    component: lazy(() => import('@/domains/_smoke/pages/SmokePage')),
    devOnly: true,
  },
  {
    path: '/reference/list',
    label: 'Reference — List',
    permission: null,
    nav: 'side',
    component: lazy(() => import('@/pages/reference/ReferenceListPage')),
    devOnly: true,
  },
  {
    path: '/reference/detail',
    label: 'Reference — Detail',
    permission: null,
    nav: 'side',
    component: lazy(() => import('@/pages/reference/ReferenceDetailPage')),
    devOnly: true,
  },
  {
    path: '/reference/form',
    label: 'Reference — Form',
    permission: null,
    nav: 'side',
    component: lazy(() => import('@/pages/reference/ReferenceFormPage')),
    devOnly: true,
  },
  {
    path: '/reference/settings',
    label: 'Reference — Settings',
    permission: null,
    nav: 'side',
    component: lazy(() => import('@/pages/reference/ReferenceSettingsPage')),
    devOnly: true,
  },
];

export function getVisibleRoutes(): RouteMeta[] {
  return ROUTES.filter((r) => !r.devOnly || import.meta.env.DEV);
}

export function getNavigationGroups(): NavigationGroup[] {
  const grouped = new Map<string, RouteMeta[]>();

  for (const route of getVisibleRoutes().filter((r) => r.nav === 'side')) {
    const label = route.devOnly
      ? 'Developer previews'
      : route.path.startsWith('/identity')
        ? 'People & access'
        : route.path.startsWith('/academic')
          ? 'Academic'
          : route.path.startsWith('/people')
            ? 'People'
            : 'Administration';
    const group = grouped.get(label) ?? [];
    group.push(route);
    grouped.set(label, group);
  }

  return Array.from(grouped, ([label, routes]) => ({ label, routes }));
}

export function findRoute(path: string): RouteMeta | undefined {
  return ROUTES.find((r) => r.path === path);
}
