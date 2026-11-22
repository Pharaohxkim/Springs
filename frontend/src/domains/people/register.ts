import { registerSyncAdapter } from '@/foundation/offline/adapters';
import { registerReadiness } from '@/foundation/health';
import { registerSettingsSection } from '@/foundation/settings';
import { registerHomeWidget } from '@/foundation/home';
import { peopleSyncAdapter } from './sync.adapter';
import { peopleReadinessSlice } from './readiness';
import { PeopleHomeWidget } from './components/PeopleHomeWidget';
import { PeopleSettingsSection } from './components/PeopleSettingsSection';

export function register(): void {
  registerSyncAdapter(peopleSyncAdapter);
  registerReadiness(peopleReadinessSlice);
  registerSettingsSection({
    id: 'people',
    label: 'People',
    order: 120,
    permission: 'people.student.read',
    component: PeopleSettingsSection,
  });
  registerHomeWidget({
    id: 'people.students',
    domain: 'people',
    order: 120,
    permissions: ['people.student.read'],
    component: PeopleHomeWidget,
  });
  // Domain 2 Part 2.1 owns entity="student" slots (rendered by
  // StudentDetailPage). Contributions from Domains 4/5/7 will register in
  // later parts. Part 2.5 will contribute into Domain 1's entity="stream".
}