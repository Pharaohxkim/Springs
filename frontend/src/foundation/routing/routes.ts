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
    permission: 'people.student.profile.read',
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
    permission: 'people.student.profile.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/people/pages/StudentIdCardPage')),
    parentPath: '/people/students',
  },
  {
    path: '/people/alumni',
    label: 'Alumni',
    permission: 'people.student.profile.read',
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

    // ---- Domain 3 — Teaching (Part 3.1: Subjects) --------------------------

  {
    path: '/teaching/subjects',
    label: 'Subjects',
    permission: 'teaching.subject.read',
    nav: 'side',
    component: lazy(() => import('@/domains/teaching/pages/SubjectsEntryPage')),
  },
  {
    path: '/teaching/subjects/matrix',
    label: 'Grade matrix',
    permission: 'teaching.subject.update',
    nav: 'hidden',
    component: lazy(() => import('@/domains/teaching/pages/admin/GradeSubjectsMatrixPage')),
    parentPath: '/teaching/subjects',
  },
  {
    path: '/teaching/subjects/:id',
    label: 'Subject',
    permission: 'teaching.subject.update',
    nav: 'hidden',
    component: lazy(() => import('@/domains/teaching/pages/admin/SubjectDetailPage')),
    parentPath: '/teaching/subjects',
    resolveCrumb: (params) => params.id ? `Subject ${params.id.slice(0, 8)}` : 'Subject',
  },
  
  // ---- End Domain 3 Part 3.1 --------------------------------------------

  
  // ---- Domain 3 — Teaching (Part 3.2: Allocations) -----------------------

  {
    path: '/teaching/allocations',
    label: 'Allocations',
    permission: 'teaching.allocation.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/teaching/pages/AllocationsEntryPage')),
    parentPath: '/teaching/subjects',
  },
  {
    path: '/teaching/allocations/stream/:id',
    label: 'Stream allocations',
    permission: 'teaching.allocation.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/teaching/pages/admin/StreamAllocationEditorPage')),
    parentPath: '/teaching/allocations',
    resolveCrumb: (params) => params.id ? `Stream ${params.id.slice(0, 8)}` : 'Stream',
  },
  {
    path: '/teaching/allocations/teacher/:id',
    label: 'Teacher allocations',
    permission: 'teaching.workload.read_all',
    nav: 'hidden',
    component: lazy(() => import('@/domains/teaching/pages/admin/TeacherAllocationViewPage')),
    parentPath: '/teaching/allocations',
    resolveCrumb: (params) => params.id ? `Teacher ${params.id.slice(0, 8)}` : 'Teacher',
  },

  // ---- End Domain 3 Part 3.2 ---------------------------------------------

  // ---- Domain 3 part 3.3: Workload ---------------------------------------------
  {
    path: '/teaching/workload',
    label: 'Workload',
    permission: 'teaching.workload.read_all',
    nav: 'hidden',
    component: lazy(() => import('@/domains/teaching/pages/admin/WorkloadDashboardPage')),
    parentPath: '/teaching/allocations',
  },
  {
    path: '/teaching/substitutes',
    label: 'Substitutes',
    permission: 'teaching.allocation.substitute',
    nav: 'hidden',
    component: lazy(() => import('@/domains/teaching/pages/admin/SubstitutesPage')),
    parentPath: '/teaching/allocations',
  },

  // ---- Domain 3 — Teaching (Part 3.3: Timetable) -------------------------
  {
    path: '/teaching/timetable',
    label: 'Timetable',
    permission: 'teaching.timetable.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/teaching/pages/admin/TimetableLandingPage')),
    parentPath: '/teaching/subjects',
  },
  {
    path: '/teaching/timetable/templates',
    label: 'Templates',
    permission: 'teaching.timetable.read_all',
    nav: 'hidden',
    component: lazy(() => import('@/domains/teaching/pages/admin/TemplatesListPage')),
    parentPath: '/teaching/timetable',
  },
  {
    path: '/teaching/timetable/templates/:id',
    label: 'Template',
    permission: 'teaching.timetable.read_all',
    nav: 'hidden',
    component: lazy(() => import('@/domains/teaching/pages/admin/TemplateEditorPage')),
    parentPath: '/teaching/timetable/templates',
    resolveCrumb: (params) => params.id ? `Template ${params.id.slice(0, 8)}` : 'Template',
  },
  {
    path: '/teaching/timetable/rooms',
    label: 'Rooms',
    permission: 'teaching.timetable.read_all',
    nav: 'hidden',
    component: lazy(() => import('@/domains/teaching/pages/admin/RoomsListPage')),
    parentPath: '/teaching/timetable',
  },
  {
    path: '/teaching/timetable/stream/:id',
    label: 'Stream timetable',
    permission: 'teaching.timetable.amend',
    nav: 'hidden',
    component: lazy(() => import('@/domains/teaching/pages/StreamTimetableEntryPage')),
    parentPath: '/teaching/timetable',
    resolveCrumb: (params) => params.id ? `Stream ${params.id.slice(0, 8)}` : 'Stream',
  },
  {
    path: '/teaching/timetable/view/:id',
    label: 'Stream timetable',
    permission: 'teaching.timetable.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/teaching/pages/shared/StreamTimetableViewPage')),
    parentPath: '/teaching/timetable',
    resolveCrumb: (params) => params.id ? `Stream ${params.id.slice(0, 8)}` : 'Stream',
  },
  {
    path: '/teaching/timetable/me',
    label: 'My timetable',
    permission: 'teaching.timetable.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/teaching/pages/shared/MyTimetablePage')),
    parentPath: '/teaching',
  },
  {
    path: '/teaching/timetable/teacher/:id',
    label: 'Teacher timetable',
    permission: 'teaching.workload.read_all',
    nav: 'hidden',
    component: lazy(() => import('@/domains/teaching/pages/admin/TeacherTimetableViewPage')),
    parentPath: '/teaching/timetable',
    resolveCrumb: (params) => params.id ? `Teacher ${params.id.slice(0, 8)}` : 'Teacher',
  },  
  // ---- End Domain 3 Part 3.3 ---------------------------------------------

  // ---- Domain 4 — Assessment & Exams (Part 4.1) --------------------------
  {
    path: '/assessment',
    label: 'Assessment',
    permission: 'assessment.exam.read',
    nav: 'side',
    component: lazy(() => import('@/domains/assessment/pages/AssessmentHomePage')),
  },
  {
    path: '/assessment/exams',
    label: 'Exams',
    permission: 'assessment.exam.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/assessment/pages/ExamsListPage')),
    parentPath: '/assessment',
  },
  {
    path: '/assessment/exams/new',
    label: 'New exam',
    permission: 'assessment.exam.create',
    nav: 'hidden',
    component: lazy(() => import('@/domains/assessment/pages/ExamsListPage')),
    parentPath: '/assessment/exams',
  },
  {
    path: '/assessment/exams/:id',
    label: 'Exam',
    permission: 'assessment.exam.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/assessment/pages/ExamDetailPage')),
    parentPath: '/assessment/exams',
    resolveCrumb: (params) => params.id ? `Exam ${params.id.slice(0, 8)}` : 'Exam',
  },
  {
    path: '/assessment/grade-scales',
    label: 'Grade scales',
    permission: 'assessment.exam.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/assessment/pages/GradeScalesListPage')),
    parentPath: '/assessment',
  },
  {
    path: '/assessment/grade-scales/:id',
    label: 'Grade scale',
    permission: 'assessment.exam.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/assessment/pages/GradeScaleEditorPage')),
    parentPath: '/assessment/grade-scales',
    resolveCrumb: (params) => params.id === 'new' ? 'New scale' : (params.id ? `Scale ${params.id.slice(0, 8)}` : 'Scale'),
  },
  // ---- End Domain 4 Part 4.1 ---------------------------------------------  
  // ---- Domain 4 — Assessment & Exams (Part 4.2) --------------------------
  {
    path: '/assessment/entry',
    label: 'Mark entry',
    permission: 'assessment.exam.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/assessment/pages/EntryDashboardPage')),
    parentPath: '/assessment',
  },
  {
    path: '/assessment/entry/:examId/:streamId/:subjectId',
    label: 'Entry',
    permission: 'assessment.exam.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/assessment/pages/MarkEntryPage')),
    parentPath: '/assessment/entry',
  },
  // ---- End Domain 4 Part 4.2 ---------------------------------------------
  // ---- Domain 4 — Assessment & Exams (Part 4.3) --------------------------
  {
    path: '/assessment/review',
    label: 'Review',
    permission: 'assessment.exam.review_marks',
    nav: 'hidden',
    component: lazy(() => import('@/domains/assessment/pages/ReviewQueuePage')),
    parentPath: '/assessment',
  },
  {
    path: '/assessment/review/:examId/:streamId/:subjectId',
    label: 'Review',
    permission: 'assessment.exam.review_marks',
    nav: 'hidden',
    component: lazy(() => import('@/domains/assessment/pages/ReviewDetailPage')),
    parentPath: '/assessment/review',
  },
  // ---- End Domain 4 Part 4.3 ---------------------------------------------
  // ---- Domain 4 — Assessment & Exams (Part 4.4) --------------------------
  {
    path: '/assessment/results',
    label: 'Results',
    permission: 'assessment.report_card.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/assessment/pages/ResultsEntryPage')),
    parentPath: '/assessment',
  },
  {
    path: '/assessment/results/view/:studentId',
    label: 'Student results',
    permission: 'assessment.report_card.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/assessment/pages/shared/StudentResultsListPage')),
    parentPath: '/assessment/results',
  },
  {
    path: '/assessment/results/view/:studentId/:examId',
    label: 'Exam result',
    permission: 'assessment.report_card.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/assessment/pages/shared/StudentExamResultPage')),
    parentPath: '/assessment/results',
  },
  {
    path: '/r/:code',
    label: 'Verify report card',
    permission: null,
    nav: 'hidden',
    component: lazy(() => import('@/domains/assessment/pages/shared/VerifyReportCardPage')),
  },
  // ---- End Domain 4 Part 4.4 ---------------------------------------------
    
  // ---- Domain 5 — Attendance & Registers (Part 5.1) ----------------------
  {
    path: '/attendance',
    label: 'Attendance',
    permission: 'attendance.register.read',
    nav: 'side',
    component: lazy(() => import('@/domains/attendance/pages/AttendanceDashboardPage')),
  },
  {
    path: '/attendance/register/:streamId/:date',
    label: 'Register',
    permission: 'attendance.register.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/attendance/pages/RegisterDetailPage')),
    parentPath: '/attendance',
  },
  // ---- End Domain 5 Part 5.1 --------------------------------------------
  // ---- Domain 5 — Attendance & Registers (Part 5.2) ----------------------
  {
    path: '/attendance/students/:studentId',
    label: 'Student attendance',
    permission: 'attendance.aggregate.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/attendance/pages/StudentAttendancePage')),
    parentPath: '/attendance',
  },
  {
    path: '/attendance/children',
    label: 'Children attendance',
    permission: 'attendance.aggregate.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/attendance/pages/GuardianChildrenAttendancePage')),
    parentPath: '/attendance',
  },
  // ---- End Domain 5 Part 5.2 --------------------------------------------
  
  // ---- Domain 5 — Attendance & Registers (Part 5.3) ----------------------
  {
    path: '/attendance/snapshots/:termId',
    label: 'Snapshots',
    permission: 'attendance.snapshot.read',
    nav: 'hidden',
    component: lazy(() => import('@/domains/attendance/pages/SnapshotListPage')),
    parentPath: '/attendance',
  },
  // ---- End Domain 5 Part 5.3 ---------------------------------------------  
  // ---- Developer / preview routes ----------------------------------------
  // ---- make sure to delete this snippet on prouction  --------------------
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
            : route.path.startsWith('/teaching')
              ? 'Teaching'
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
