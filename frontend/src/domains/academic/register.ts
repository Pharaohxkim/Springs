import { registerSyncAdapter } from '@/foundation/offline/adapters';
import { registerReadiness } from '@/foundation/health';
import { registerSettingsSection } from '@/foundation/settings';
import { registerHomeWidget } from '@/foundation/home';
import { academicSyncAdapter } from './sync.adapter';
import { academicReadinessSlice } from './readiness';
import { AcademicHomeWidget } from './components/AcademicHomeWidget';
import { AcademicSettingsSection } from './components/AcademicSettingsSection';

export function register(): void {
  registerSyncAdapter(academicSyncAdapter);
  registerReadiness(academicReadinessSlice);
  registerSettingsSection({
    id: 'academic',
    label: 'Academic',
    order: 110,
    permission: 'academic.year.read',
    component: AcademicSettingsSection,
  });
  registerHomeWidget({
    id: 'academic.current-term',
    domain: 'academic',
    order: 110,
    permissions: ['academic.term.read'],
    component: AcademicHomeWidget,
  });
  // Domain 1 owns entity="stream" and entity="term" slots (rendered by
  // StreamDetailPage and TermDetailPage). It contributes no slot
  // registrations itself — downstream domains (2,3,4,5,7) will.
}