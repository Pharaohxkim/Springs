import { Link } from 'react-router-dom';
import { registerSyncAdapter } from '@/foundation/offline/adapters';
import { registerReadiness } from '@/foundation/health';
import { registerSettingsSection } from '@/foundation/settings';
import { registerHomePrimarySection } from '@/foundation/home';
import { registerDetailSection } from '@/foundation/slots';
import { teachingSyncAdapter } from './sync.adapter';
import { teachingReadinessSlice } from './readiness';
import { TeachingAdminHomeSection } from './components/home/TeachingAdminHomeSection';
import { SubjectTeacherHomeSection } from './components/home/SubjectTeacherHomeSection';
import { ClassTeacherHomeSection } from './components/home/ClassTeacherHomeSection';
import { StudentHomeSection } from './components/home/StudentHomeSection';
import { GuardianHomeSection } from './components/home/GuardianHomeSection';
import { StreamTeachingTeamSection } from './components/slots/StreamTeachingTeamSection';
import { StreamTimetableSection } from './components/slots/StreamTimetableSection';
import { StudentTimetableSection } from './components/slots/StudentTimetableSection';
import { StaffTeachingScheduleSection } from './components/slots/StaffTeachingScheduleSection';
import { StaffWeeklyScheduleSection } from './components/slots/StaffWeeklyScheduleSection';
import { UserTeachingScheduleSection } from './components/slots/UserTeachingScheduleSection';
import { UserWeeklyScheduleSection } from './components/slots/UserWeeklyScheduleSection';

function TeachingSettingsSection() {
  return (
    <div className="flex flex-col gap-2">
      <Link to="/teaching/subjects" className="underline">Subjects</Link>
      <Link to="/teaching/subjects/matrix" className="underline">Grade × subject matrix</Link>
      <Link to="/teaching/allocations" className="underline">Allocations</Link>
      <Link to="/teaching/workload" className="underline">Workload</Link>
      <Link to="/teaching/substitutes" className="underline">Substitutes</Link>
      <Link to="/teaching/timetable" className="underline">Timetable</Link>
    </div>
  );
}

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
  registerHomePrimarySection({
    id: 'teaching.student-overview',
    scope: 'student',
    order: 210,
    component: StudentHomeSection,
  });
  registerHomePrimarySection({
    id: 'teaching.guardian-overview',
    scope: 'guardian',
    order: 210,
    component: GuardianHomeSection,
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
    entity: 'stream',
    domain: 'teaching',
    sectionId: 'timetable',
    order: 160,
    permission: 'teaching.timetable.read',
    component: StreamTimetableSection,
  });
  registerDetailSection({
    entity: 'student',
    domain: 'teaching',
    sectionId: 'timetable',
    order: 160,
    permission: 'teaching.timetable.read',
    component: StudentTimetableSection,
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
    entity: 'staff',
    domain: 'teaching',
    sectionId: 'weekly-schedule',
    order: 160,
    permission: 'teaching.timetable.read',
    component: StaffWeeklyScheduleSection,
  });
  registerDetailSection({
    entity: 'user',
    domain: 'teaching',
    sectionId: 'teaching-schedule',
    order: 150,
    permission: 'teaching.allocation.read',
    component: UserTeachingScheduleSection,
  });
  registerDetailSection({
    entity: 'user',
    domain: 'teaching',
    sectionId: 'weekly-schedule',
    order: 160,
    permission: 'teaching.timetable.read',
    component: UserWeeklyScheduleSection,
  });
}