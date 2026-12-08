import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Star, Check } from '@phosphor-icons/react';
import {
  PageHeader, Button, StampBadge, Skeleton, EmptyState, useToast, RuledRule,
} from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { PageWrapper } from '@/domains/_shared/ui';
import { useGradeScales, useSetDefaultGradeScale } from '../hooks';

export default function GradeScalesListPage() {
  const nav = useNavigate();
  const toast = useToast();
  const { data, isLoading } = useGradeScales();
  const setDefault = useSetDefaultGradeScale();

  const items = data ?? [];

  return (
    <PageWrapper size="full">
      <PageHeader
        title="Grade scales"
        subtitle="Define how marks map to grades and points."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Assessment', to: '/assessment' },
          { label: 'Grade scales' },
        ]}
        actions={
          <Can permission="assessment.grade_scale.manage">
            <Button variant="primary" size="md" onClick={() => nav('/assessment/grade-scales/new')}>
              <Plus size={16} weight="bold" />
              New scale
            </Button>
          </Can>
        }
      />

      {isLoading ? (
        <div className="flex flex-col gap-2">
          {[1, 2].map((i) => <Skeleton key={i} className="h-16 w-full rounded-md" />)}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="No grade scales"
          description="Create the first scale to begin."
        />
      ) : (
        <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-paper-sunk text-left">
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Name</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right">Bands</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Status</th>
                <th className="w-40" />
              </tr>
            </thead>
            <tbody>
              {items.map((s) => (
                <tr
                  key={s.id}
                  onClick={() => nav(`/assessment/grade-scales/${s.id}`)}
                  className="border-t border-line hover:bg-paper-sunk/40 transition-colors duration-fast cursor-pointer"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {s.is_default ? <Star size={14} weight="fill" className="text-brass-ink" /> : null}
                      <span className="text-small font-medium text-ink">{s.name}</span>
                      {s.is_default ? <StampBadge tone="neutral">default</StampBadge> : null}
                    </div>
                    {s.description ? (
                      <div className="text-caption text-ink-muted mt-0.5">{s.description}</div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-right text-small tabular-nums text-ink">
                    {s.bands_count}
                  </td>
                  <td className="px-4 py-3">
                    <StampBadge tone={s.is_active ? 'success' : 'draft'}>
                      {s.is_active ? 'Active' : 'Inactive'}
                    </StampBadge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {!s.is_default ? (
                      <Can permission="assessment.grade_scale.manage">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDefault.mutate(s.id, {
                              onSuccess: () => toast.success('Set as default', s.name),
                            });
                          }}
                          className="text-caption text-petrol hover:underline inline-flex items-center gap-1"
                        >
                          <Check size={12} weight="bold" />
                          Set default
                        </button>
                      </Can>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <RuledRule className="mt-6" />
      <p className="text-caption text-ink-muted mt-4">
        The default scale is used for new exams. Changing it does not alter historical grades.
      </p>
    </PageWrapper>
  );
}