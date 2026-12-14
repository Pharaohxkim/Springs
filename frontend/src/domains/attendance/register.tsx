import { Link } from 'react-router-dom';
import { registerSyncAdapter } from '@/foundation/offline/adapters';
import { registerReadiness } from '@/foundation/health';
import { registerSettingsSection } from '@/foundation/settings';
import { registerHomePrimarySection } from '@/foundation/home';
import { registerDetailSection } from '@/foundation/slots';
import { attendanceSyncAdapter } from './sync.adapter';
import { attendanceReadinessSlice } from './readiness';
import { ClassTeacherAttendanceHomeSection } from './components/home/ClassTeacherAttendanceHomeSection';
import { AdminAttendanceHomeSection } from './components/home/AdminAttendanceHomeSection';
import { GuardianAttendanceHomeSection } from './components/home/GuardianAttendanceHomeSection';
import { StudentAttendanceHomeSection } from './components/home/StudentAttendanceHomeSection';
import { StudentAttendanceSlotSection } from './components/slots/StudentAttendanceSlotSection';
import { StreamAttendanceSlotSection } from './components/slots/StreamAttendanceSlotSection';
import { TermAttendanceSlotSection } from './components/slots/TermAttendanceSlotSection';

function AttendanceSettingsSection() {
  return (
    <div className="flex flex-col gap-2">
      <Link to="/attendance" className="underline">Attendance dashboard</Link>
      <Link to="/attendance/children" className="underline">Children's attendance</Link>
    </div>
  );
}

export function register(): void {
  registerSyncAdapter(attendanceSyncAdapter);
  registerReadiness(attendanceReadinessSlice);

  registerSettingsSection({
    id: 'attendance',
    label: 'Attendance',
    order: 150,
    permission: 'attendance.register.read',
    component: AttendanceSettingsSection,
  });

  // Home primary sections
  registerHomePrimarySection({
    id: 'attendance.class-teacher-today',
    scope: 'class_teacher',
    order: 250,
    component: ClassTeacherAttendanceHomeSection,
  });
  registerHomePrimarySection({
    id: 'attendance.admin-today',
    scope: 'admin',
    order: 250,
    component: AdminAttendanceHomeSection,
  });
  registerHomePrimarySection({
    id: 'attendance.guardian-children',
    scope: 'guardian',
    order: 250,
    component: GuardianAttendanceHomeSection,
  });
  registerHomePrimarySection({
    id: 'attendance.student-self',
    scope: 'student',
    order: 250,
    component: StudentAttendanceHomeSection,
  });

  // Slot contributions
  registerDetailSection({
    entity: 'student',
    domain: 'attendance',
    sectionId: 'attendance',
    order: 170,
    permission: 'attendance.aggregate.read',
    component: StudentAttendanceSlotSection,
  });
  registerDetailSection({
    entity: 'stream',
    domain: 'attendance',
    sectionId: 'attendance',
    order: 170,
    permission: 'attendance.aggregate.read',
    component: StreamAttendanceSlotSection,
  });
  registerDetailSection({
    entity: 'term',
    domain: 'attendance',
    sectionId: 'attendance',
    order: 170,
    permission: 'attendance.aggregate.read',
    component: TermAttendanceSlotSection,
  });
}