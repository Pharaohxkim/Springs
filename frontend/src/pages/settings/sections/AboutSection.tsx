import { InfoIcon, PaletteIcon } from '@phosphor-icons/react';
import { SectionHeader } from '@/foundation/design/navigation/SectionHeader';
import { tokens } from '@/foundation/design/tokens';

const DETAILS = [
  { label: 'Version', value: '0.1.0' },
  { label: 'Environment', value: import.meta.env.MODE },
  { label: 'Time zone', value: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Unavailable' },
  { label: 'Design system', value: 'The Register' },
];

export function AboutSection() {
  return (
    <div>
      <SectionHeader title="About" description="Application and design-system information." />

      <div className="rounded-md border border-line bg-paper p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-petrol/10 text-petrol">
            <InfoIcon size={20} weight="bold" />
          </span>
          <div>
            <h3 className="text-h3 font-display text-ink">Springs Connect</h3>
            <p className="mt-1 text-small text-ink-muted">
              School operations, organized around the people and roles that make them work.
            </p>
          </div>
        </div>

        <dl className="mt-6 grid gap-3 sm:grid-cols-2">
          {DETAILS.map(({ label, value }) => (
            <div key={label} className="rounded-md border border-line bg-paper-raised p-4">
              <dt className="text-micro font-medium uppercase tracking-[0.08em] text-ink-muted">
                {label}
              </dt>
              <dd className="mt-1 break-words text-small font-medium text-ink">
                {label === 'Environment' ? (
                  <span className="inline-flex rounded-pill bg-brass-soft px-2.5 py-1 capitalize">
                    {value}
                  </span>
                ) : (
                  value
                )}
              </dd>
            </div>
          ))}
          <div className="rounded-md border border-line bg-paper-raised p-4 sm:col-span-2">
            <dt className="inline-flex items-center gap-2 text-micro font-medium uppercase tracking-[0.08em] text-ink-muted">
              <PaletteIcon size={14} />
              Paper palette
            </dt>
            <dd className="mt-2 flex items-center gap-3 text-small text-ink">
              <span
                aria-hidden
                className="h-7 w-7 rounded-md border border-line"
                style={{ backgroundColor: tokens.color.paper }}
              />
              {tokens.color.paper}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
