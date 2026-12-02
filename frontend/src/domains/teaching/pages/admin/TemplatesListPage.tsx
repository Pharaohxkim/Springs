import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Star } from '@phosphor-icons/react';
import {
  PageHeader, Button, StampBadge, Skeleton, EmptyState, useToast,
} from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { PageWrapper } from '@/domains/_shared/ui';
import { useTimetableTemplates } from '../../hooks';
import { TemplateFormDrawer } from '../../components/timetable/TemplateFormDrawer';

export default function TemplatesListPage() {
  const toast = useToast();
  const { data, isLoading } = useTimetableTemplates();
  const [showNew, setShowNew] = useState(false);

  return (
    <PageWrapper size="full">
      <PageHeader
        title="Timetable templates"
        subtitle="Daily period structures. Assign templates to streams from the stream editor."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Teaching' },
          { label: 'Timetable', to: '/teaching/timetable' },
          { label: 'Templates' },
        ]}
        actions={
          <>
            <Link to="/teaching/timetable">
              <Button variant="ghost" size="md">Back</Button>
            </Link>
            <Can permission="teaching.timetable.amend">
              <Button variant="primary" size="md" onClick={() => setShowNew(true)}>
                <Plus size={16} weight="bold" />
                New template
              </Button>
            </Can>
          </>
        }
      />

      {isLoading ? (
        <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
          {[1, 2, 3].map((i) => (
            <div key={i} className="px-4 py-3 border-t border-line first:border-t-0 flex items-center gap-4">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-16 ml-auto" />
            </div>
          ))}
        </div>
      ) : (data ?? []).length === 0 ? (
        <EmptyState
          title="No templates"
          description="Create the first template to begin scheduling."
          action={
            <Button variant="primary" size="md" onClick={() => setShowNew(true)}>
              New template
            </Button>
          }
        />
      ) : (
        <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-paper-sunk text-left">
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Template</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right">Days</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right">Lessons/week</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right">Streams using</th>
                <th className="w-24" />
              </tr>
            </thead>
            <tbody>
              {(data ?? []).map((t) => (
                <tr
                  key={t.id}
                  className="border-t border-line hover:bg-paper-sunk/40 transition-colors duration-fast"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {t.is_default ? (
                        <Star size={14} weight="fill" className="text-brass-ink" />
                      ) : null}
                      <span className="text-small font-medium text-ink">{t.name}</span>
                      {t.is_default ? <StampBadge tone="neutral">default</StampBadge> : null}
                    </div>
                    {t.description ? (
                      <div className="text-caption text-ink-muted mt-0.5">{t.description}</div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-right text-small tabular-nums text-ink">{t.days_configured}</td>
                  <td className="px-4 py-3 text-right text-small tabular-nums text-ink">{t.lesson_periods}</td>
                  <td className="px-4 py-3 text-right text-small tabular-nums text-ink">{t.streams_using}</td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/teaching/timetable/templates/${t.id}`}
                      className="text-caption text-petrol hover:underline"
                    >
                      Edit
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <TemplateFormDrawer open={showNew} onClose={() => setShowNew(false)} />
    </PageWrapper>
  );
}