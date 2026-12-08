import { Link } from 'react-router-dom';
import { registerSyncAdapter } from '@/foundation/offline/adapters';
import { registerReadiness } from '@/foundation/health';
import { registerSettingsSection } from '@/foundation/settings';
import { registerHomePrimarySection } from '@/foundation/home';
import { assessmentSyncAdapter } from './sync.adapter';
import { assessmentReadinessSlice } from './readiness';
import { AssessmentAdminHomeSection } from './components/home/AssessmentAdminHomeSection';
import { AssessmentEntriesHomeSection } from './components/home/AssessmentEntriesHomeSection';

function AssessmentSettingsSection() {
  return (
    <div className="flex flex-col gap-2">
      <Link to="/assessment" className="underline">Assessment overview</Link>
      <Link to="/assessment/exams" className="underline">Exams</Link>
      <Link to="/assessment/grade-scales" className="underline">Grade scales</Link>
    </div>
  );
}

export function register(): void {
  registerSyncAdapter(assessmentSyncAdapter);
  registerReadiness(assessmentReadinessSlice);
  registerSettingsSection({
    id: 'assessment',
    label: 'Assessment',
    order: 140,
    permission: 'assessment.exam.read',
    component: AssessmentSettingsSection,
  });
  registerHomePrimarySection({
    id: 'assessment.admin-overview',
    scope: 'admin',
    order: 240,
    component: AssessmentAdminHomeSection,
  });
  registerHomePrimarySection({
    id: 'assessment.entries-subject-teacher',
    scope: 'subject_teacher',
    order: 240,
    component: AssessmentEntriesHomeSection,
  });
  registerHomePrimarySection({
    id: 'assessment.entries-class-teacher',
    scope: 'class_teacher',
    order: 240,
    component: AssessmentEntriesHomeSection,
  });
  // Student / guardian home sections land in 4.5 with the results views.
}