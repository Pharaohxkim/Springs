import { Link } from 'react-router-dom';
import { registerSyncAdapter } from '@/foundation/offline/adapters';
import { registerReadiness } from '@/foundation/health';
import { registerSettingsSection } from '@/foundation/settings';
import { registerHomePrimarySection } from '@/foundation/home';
import { registerDetailSection } from '@/foundation/slots';
import { assessmentSyncAdapter } from './sync.adapter';
import { assessmentReadinessSlice } from './readiness';
import { AssessmentAdminHomeSection } from './components/home/AssessmentAdminHomeSection';
import { AssessmentEntriesHomeSection } from './components/home/AssessmentEntriesHomeSection';
import { AssessmentReviewHomeSection } from './components/home/AssessmentReviewHomeSection';
import { StudentResultsHomeSection } from './components/results/StudentResultsHomeSection';
import { GuardianResultsHomeSection } from './components/results/GuardianResultsHomeSection';
import { StudentResultsSlotSection } from './components/results/StudentResultsSlotSection';

function AssessmentSettingsSection() {
  return (
    <div className="flex flex-col gap-2">
      <Link to="/assessment" className="underline">Assessment overview</Link>
      <Link to="/assessment/exams" className="underline">Exams</Link>
      <Link to="/assessment/grade-scales" className="underline">Grade scales</Link>
      <Link to="/assessment/review" className="underline">Review queue</Link>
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
    id: 'assessment.review-admin',
    scope: 'admin',
    order: 245,
    component: AssessmentReviewHomeSection,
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
  registerHomePrimarySection({
    id: 'assessment.student-results',
    scope: 'student',
    order: 240,
    component: StudentResultsHomeSection,
  });
  registerHomePrimarySection({
    id: 'assessment.guardian-results',
    scope: 'guardian',
    order: 240,
    component: GuardianResultsHomeSection,
  });

  registerDetailSection({
    entity: 'student',
    domain: 'assessment',
    sectionId: 'report-cards',
    order: 180,
    permission: 'assessment.report_card.read',
    component: StudentResultsSlotSection,
  });
}