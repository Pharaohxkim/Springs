import { SectionHeader } from '@/foundation/design/navigation/SectionHeader';
import { useFeatureFlag } from '@/foundation/feature-flags';
import { tokens } from '@/foundation/design/tokens';

export function AboutSection() {
  // Placeholder flag — must exist for the row to render. Domains add their own.
  const sampleFlag = useFeatureFlag('app.sample_flag');

  return (
    <div>
      <SectionHeader
        title="About"
        description="Version and environment information."
      />
      <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-small">
        <dt className="text-ink-muted">Version</dt>
        <dd className="text-ink tabular">0.1.0</dd>
        <dt className="text-ink-muted">Environment</dt>
        <dd className="text-ink">{import.meta.env.MODE}</dd>
        <dt className="text-ink-muted">Platform</dt>
        <dd className="text-ink">{navigator.platform}</dd>
        <dt className="text-ink-muted">Sample feature flag</dt>
        <dd className="text-ink">{sampleFlag ? 'On' : 'Off'}</dd>
        <dt className="text-ink-muted">Design system</dt>
        <dd className="text-ink">The Register · paper {tokens.color.paper}</dd>
      </dl>
    </div>
  );
}