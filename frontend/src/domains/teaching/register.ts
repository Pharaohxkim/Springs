import { registerSyncAdapter } from '@/foundation/offline/adapters';
import { registerReadiness } from '@/foundation/health';
import { registerSettingsSection } from '@/foundation/settings';
import { registerHomePrimarySection } from '@/foundation/home';
import { registerDetailSection } from '@/foundation/slots';
import { teachingSyncAdapter } from './sync.adapter';
import { teachingReadinessSlice } from './readiness';
import { TeachingSettingsSection } from './components/TeachingSettingsSection';
import { TeachingAdminHomeSection } from './components/home/TeachingAdminHomeSection';
import { SubjectTeacherHomeSection } from './components/home/SubjectTeacherHomeSection';
import { ClassTeacherHomeSection } from './components/home/ClassTeacherHomeSection';
import { StreamTeachingTeamSection } from './components/slots/StreamTeachingTeamSection';
import { StaffTeachingScheduleSection } from './components/slots/StaffTeachingScheduleSection';
import { UserTeachingScheduleSection } from './components/slots/UserTeachingScheduleSection';

export function register(): void {
  registerSyncAdapter(teachingSyncAdapter);
  registerReadiness(teachingReadinessSlice);
  registerSettingsSection({
    id: 'teaching',
    label: 'Teaching',
    order: 130,
    permission: 'teaching.subject.read',
    component: TeachingSettingsSection,
  });

  // Home primary sections
  registerHomePrimarySection({
    id: 'teaching.admin-overview',
    scope: 'admin',
    order: 200,
    component: TeachingAdminHomeSection,
  });
  // Rendered under subject_teacher scope; also registered under
  // class_teacher so a pure class-teacher-without-teaching still gets
  // the "My class" panel — the component itself decides what to render
  // based on the caller's actual scope data.
  registerHomePrimarySection({
    id: 'teaching.subject-teacher-overview',
    scope: 'subject_teacher',
    order: 210,
    component: SubjectTeacherHomeSection,
  });
  registerHomePrimarySection({
    id: 'teaching.class-teacher-overview-under-subject',
    scope: 'subject_teacher',
    order: 220,
    component: ClassTeacherHomeSection,
  });
  registerHomePrimarySection({
    id: 'teaching.class-teacher-overview',
    scope: 'class_teacher',
    order: 210,
    component: ClassTeacherHomeSection,
  });

  // Slot contributions
  registerDetailSection({
    entity: 'stream',
    domain: 'teaching',
    sectionId: 'teaching-team',
    order: 150,
    permission: 'teaching.allocation.read',
    component: StreamTeachingTeamSection,
  });
  registerDetailSection({
    entity: 'staff',
    domain: 'teaching',
    sectionId: 'teaching-schedule',
    order: 150,
    permission: 'teaching.allocation.read',
    component: StaffTeachingScheduleSection,
  });
  registerDetailSection({
    entity: 'user',
    domain: 'teaching',
    sectionId: 'teaching-schedule',
    order: 150,
    permission: 'teaching.allocation.read',
    component: UserTeachingScheduleSection,
  });
}
