import { useMemo } from 'react';
import { PageHeader } from '@/foundation/design/navigation/PageHeader';
import { LoadingState } from '@/foundation/design/feedback/LoadingState';
import { ErrorState } from '@/foundation/design/feedback/ErrorState';
import { getReadinessSlices, EXPECTED_DOMAINS } from '../registry';
import { useHealthSnapshotWithPermissions } from '../useHealthSnapshot';
import { ReadinessSection } from '../components/ReadinessSection';
import { NotYetContributed } from '../components/NotYetContributed';

export default function HealthPage() {
  // Foundation slice + domain slices are all registered at boot.
  const slices = useMemo(() => getReadinessSlices(), []);
  const { data, isLoading, isError, refetch } = useHealthSnapshotWithPermissions(slices);

  const registeredDomains = new Set(slices.map((s) => s.domain));
  const pendingDomains = EXPECTED_DOMAINS.filter((d) => !registeredDomains.has(d.code));

  return (
    <div className="px-6 lg:px-10 py-10 max-w-4xl">
      <PageHeader
        title="System health"
        subtitle="Live readiness across the platform. Sections appear as each domain registers itself."
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Admin' }, { label: 'Health' }]}
      />

      {isLoading && <LoadingState rows={6} />}
      {isError && (
        <ErrorState
          message="Health checks could not be run. This usually means the network is down."
          onRetry={() => void refetch()}
        />
      )}

      {data && (
        <>
          <div className="mb-6">
            <p className="text-caption uppercase tracking-[0.08em] text-ink-muted">
              Foundation
            </p>
            <div className="h-px w-12 bg-brass mt-1.5" />
          </div>

          {data
            .filter((s) => EXPECTED_DOMAINS.every((d) => d.code !== s.slice.domain) || s.slice.domain === 'foundation')
            .map((snapshot) => (
              <ReadinessSection key={snapshot.slice.domain} snapshot={snapshot} />
            ))}

          <div className="mt-10 mb-6">
            <p className="text-caption uppercase tracking-[0.08em] text-ink-muted">
              Domains
            </p>
            <div className="h-px w-12 bg-brass mt-1.5" />
          </div>

          {data
            .filter((s) => s.slice.domain !== 'foundation')
            .map((snapshot) => (
              <ReadinessSection key={snapshot.slice.domain} snapshot={snapshot} />
            ))}

          {pendingDomains.map((domain) => (
            <NotYetContributed key={domain.code} domain={domain} />
          ))}
        </>
      )}
    </div>
  );
}