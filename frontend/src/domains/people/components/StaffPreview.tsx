import { Link } from 'react-router-dom';
import { ArrowRight, Briefcase, Calendar, Phone } from '@phosphor-icons/react';
import { Avatar, Button, Separator } from '@/foundation/design';
import { StaffStatusBadge } from './StaffStatusBadge';
import { useStaff } from '../hooks';
import { EMPLOYMENT_TYPE_LABELS } from '../constants';

export function StaffPreview({ staffId }: { staffId: string }) {
  const { data, isLoading } = useStaff(staffId);

  if (isLoading || !data) {
    return <div className="text-small text-ink-muted">Loading…</div>;
  }

  const tenure = (() => {
    const start = new Date(data.date_hired);
    const end = data.date_exited ? new Date(data.date_exited) : new Date();
    const years = (end.getTime() - start.getTime()) / (365.25 * 24 * 3600 * 1000);
    return years.toFixed(1);
  })();

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start gap-4">
        <Avatar name={data.full_name} seed={data.id} size={64} />
        <div className="min-w-0 flex-1">
          <h2 className="text-h3 font-display text-ink truncate">{data.full_name}</h2>
          <div className="mt-1 flex items-center gap-2 flex-wrap">
            <span className="text-small text-ink">{data.position}</span>
            <StaffStatusBadge isActive={data.is_active} />
          </div>
          {data.department ? (
            <div className="mt-1 text-caption text-ink-muted">{data.department}</div>
          ) : null}
        </div>
      </div>

      <Separator />

      <dl className="grid grid-cols-2 gap-y-3 gap-x-6 text-small">
        <div>
          <dt className="text-caption text-ink-muted">Employee #</dt>
          <dd className="text-ink tabular-nums font-mono mt-0.5">
            {data.employee_number ?? '—'}
          </dd>
        </div>
        <div>
          <dt className="text-caption text-ink-muted">Employment</dt>
          <dd className="text-ink mt-0.5">{EMPLOYMENT_TYPE_LABELS[data.employment_type]}</dd>
        </div>
        <div>
          <dt className="text-caption text-ink-muted">Hired</dt>
          <dd className="text-ink tabular-nums mt-0.5">
            {new Date(data.date_hired).toLocaleDateString('en-GB', {
              day: '2-digit', month: 'short', year: 'numeric',
            })}
          </dd>
        </div>
        <div>
          <dt className="text-caption text-ink-muted">Tenure</dt>
          <dd className="text-ink mt-0.5">{tenure} years</dd>
        </div>
        {data.phone ? (
          <div className="col-span-2">
            <dt className="text-caption text-ink-muted">Phone</dt>
            <dd className="text-ink mt-0.5 tabular-nums inline-flex items-center gap-1.5">
              <Phone size={12} weight="bold" className="text-ink-muted" />
              {data.phone}
            </dd>
          </div>
        ) : null}
      </dl>

      {data.active_roles.length > 0 ? (
        <>
          <Separator />
          <div>
            <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-2">
              Roles
            </div>
            <div className="flex flex-wrap gap-1.5">
              {data.active_roles.map((r) => (
                <span
                  key={r.role_code}
                  className="inline-flex items-center gap-1 rounded-md border border-line bg-paper-sunk px-2 py-0.5 text-caption"
                >
                  {r.role_name}
                  {r.sub_role ? <span className="text-ink-muted">· {r.sub_role}</span> : null}
                </span>
              ))}
            </div>
          </div>
        </>
      ) : null}

      <Separator />

      <Link to={`/people/staff/${data.id}`}>
        <Button variant="primary" size="md">
          Open profile
          <ArrowRight size={16} weight="bold" />
        </Button>
      </Link>
    </div>
  );
}