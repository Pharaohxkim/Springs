import { useNavigate, useParams } from 'react-router-dom';
import { getSettingsSections } from '@/foundation/settings';
import { useCan } from '@/foundation/permissions/useMyPermissions';
import { PageHeader } from '@/foundation/design/navigation/PageHeader';
import { Navigate } from 'react-router-dom';

export default function SettingsLayout() {
  const { section } = useParams<{ section: string }>();
  const navigate = useNavigate();
  const allSections = getSettingsSections();

  // Filter to sections the caller can access
  const visible = allSections.filter((s) => {
    if (s.permission === null) return true;
    const { allowed } = useCan(s.permission);
    return allowed;
  });

  const current = section ? allSections.find((s) => s.id === section) : undefined;

  if (!current) {
    return <Navigate to={visible[0]?.id ? `/settings/${visible[0].id}` : '/'} replace />;
  }

  const CurrentComponent = current.component;

  return (
    <div className="px-6 lg:px-10 py-10 max-w-4xl">
      <PageHeader
        title="Settings"
        subtitle="Manage your account and preferences."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Settings' },
          { label: current.label },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[200px_1fr] gap-8">
        <nav aria-label="Settings sections" className="lg:sticky lg:top-6 self-start">
          <ul className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible -mx-2 px-2 lg:mx-0 lg:px-0">
            {visible.map((s) => (
              <li key={s.id} className="flex-shrink-0">
                <button
                  type="button"
                  onClick={() => navigate(`/settings/${s.id}`)}
                  className={
                    current.id === s.id
                      ? 'w-full text-left px-3 py-2 rounded-md text-small text-ink bg-paper-sunk font-medium'
                      : 'w-full text-left px-3 py-2 rounded-md text-small text-ink-muted hover:text-ink hover:bg-paper-sunk transition-colors duration-fast'
                  }
                >
                  {s.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <CurrentComponent />
        </div>
      </div>
    </div>
  );
}