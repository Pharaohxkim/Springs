import { registerSyncAdapter } from '@/foundation/offline/adapters';
import { registerReadiness } from '@/foundation/health';
import { registerSettingsSection } from '@/foundation/settings';
import { registerHomePrimarySection } from '@/foundation/home';
import { registerDetailSection } from '@/foundation/slots';
import { peopleSyncAdapter } from './sync.adapter';
import { peopleReadinessSlice } from './readiness';
import { PeopleHomeWidget } from './components/PeopleHomeWidget';
import { PeopleSettingsSection } from './components/PeopleSettingsSection';
import { PeopleAdminOverview } from './components/PeopleAdminOverview';
import { StudentRosterSection } from './components/StudentRosterSection';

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
  // Part 2.5 — contribute student roster into Domain 1's stream detail slot.
  // This is the Phase M proof: Domain 1 renders <DetailSlots entity="stream">
  // and Domain 2 contributes without Domain 1 importing anything from Domain 2.
  registerDetailSection({
    entity: 'stream',
    domain: 'people',
    sectionId: 'student-roster',
    order: 100,
    permission: 'people.student.read',
    component: StudentRosterSection,
  });

  registerHomePrimarySection({
    id: 'people.admin-overview',
    scope: 'admin',
    order: 100,
    permissionsAnyOf: ['people.student.read', 'people.guardian.read', 'people.staff.read'],
    component: PeopleAdminOverview,
  });

  for (const scope of ['class_teacher', 'subject_teacher', 'guardian', 'student'] as const) {
    registerHomePrimarySection({
      id: `people.scope-${scope}`,
      scope,
      order: 100,
      permissions: ['people.student.read'],
      component: PeopleHomeWidget,
    });
  }
}
