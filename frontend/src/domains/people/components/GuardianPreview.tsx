import { Link } from 'react-router-dom';
import { ArrowRight, Phone, EnvelopeSimple, MapPin } from '@phosphor-icons/react';
import { Avatar, Button, Separator } from '@/foundation/design';
import { useGuardian } from '../hooks';
import { formatStreamLabel, RELATIONSHIP_LABELS } from '../constants';
import type { GuardianRelationship } from '../types';

export function GuardianPreview({ guardianId }: { guardianId: string }) {
  const { data, isLoading } = useGuardian(guardianId);

  if (isLoading || !data) {
    return <div className="text-small text-ink-muted">Loading…</div>;
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start gap-4">
        <Avatar name={data.full_name} seed={data.id} size={64} />
        <div className="min-w-0 flex-1">
          <h2 className="text-h3 font-display text-ink truncate">{data.full_name}</h2>
          {data.relationship_default ? (
            <div className="mt-1 text-small text-ink-muted capitalize">
              {data.relationship_default}
            </div>
          ) : null}
          <div className="mt-2 flex flex-wrap items-center gap-3 text-caption text-ink-muted">
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Phone size={12} weight="bold" />
              {data.primary_phone}
            </span>
            {data.email ? (
              <span className="inline-flex items-center gap-1 truncate">
                <EnvelopeSimple size={12} weight="bold" />
                {data.email}
              </span>
            ) : null}
            {data.address.city ? (
              <span className="inline-flex items-center gap-1">
                <MapPin size={12} weight="bold" />
                {data.address.city}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <Separator />

      <div>
        <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-3">
          Linked students ({data.linked_students.length})
        </div>
        {data.linked_students.length === 0 ? (
          <p className="text-small text-ink-muted">No students linked yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.linked_students.map((s) => {
              const streamLabel = formatStreamLabel(s.grade_name, s.stream_name);
              return (
                <li key={s.link_id}>
                  <Link
                    to={`/people/students/${s.student_id}`}
                    className="flex items-center gap-3 rounded-md border border-line bg-paper-raised p-3 hover:bg-paper-sunk transition-colors duration-fast"
                  >
                    <Avatar name={s.full_name} seed={s.student_id} src={s.photo_url} size={32} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-small font-medium text-ink truncate">
                          {s.full_name}
                        </span>
                        {s.is_primary ? (
                          <span className="text-caption text-brass-ink font-medium">★ Primary</span>
                        ) : null}
                      </div>
                      <div className="text-caption text-ink-muted truncate tabular-nums">
                        {s.admission_number}
                        {streamLabel ? ` · ${streamLabel}` : ''}
                      </div>
                    </div>
                    <span className="text-caption text-ink-muted capitalize shrink-0">
                      {RELATIONSHIP_LABELS[s.relationship as GuardianRelationship] ??
                        s.relationship}
                    </span>
                    <ArrowRight size={14} className="text-ink-muted shrink-0" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <Separator />

      <Link to={`/people/guardians/${data.id}`}>
        <Button variant="primary" size="md">
          Open full profile
          <ArrowRight size={16} weight="bold" />
        </Button>
      </Link>
    </div>
  );
}
