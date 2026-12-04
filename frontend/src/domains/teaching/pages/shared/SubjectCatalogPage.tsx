import { useMemo, useState } from 'react';
import { BookOpen } from '@phosphor-icons/react';
import { PageHeader, Select, StampBadge, EmptyState, Skeleton, cn } from '@/foundation/design';
import { PageWrapper, SearchInput } from '@/domains/_shared/ui';
import { useCan } from '@/foundation/permissions';
import { useGrades } from '@/domains/academic';
import { useSubjects } from '../../hooks';
import { bandForSequence } from '../../constants';

export default function SubjectCatalogPage() {
  const { allowed: canReadAll } = useCan('teaching.subject.read_all');
  const [search, setSearch] = useState('');
  const [gradeId, setGradeId] = useState('');
  const grades = useGrades();
  const subjects = useSubjects({
    ...(search ? { search } : {}),
    grade_id: gradeId || null,
    include_inactive: false,
  });

  const items = subjects.data ?? [];

  // Group by band using current filter (or all bands)
  const bandedSubjects = useMemo(() => {
    if (!gradeId) return null;
    const grade = (grades.data ?? []).find((g) => g.id === gradeId);
    if (!grade) return null;
    return bandForSequence(grade.sequence);
  }, [gradeId, grades.data]);

  return (
    <PageWrapper size="wide">
      <PageHeader
        title={canReadAll ? 'Subject catalog' : 'My subjects'}
        subtitle={
          canReadAll
            ? 'The full set of subjects taught at the school.'
            : 'Subjects allocated to your teaching.'
        }
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Teaching' }, { label: 'Catalog' }]}
      />

      <div className="flex flex-wrap items-center gap-3 mb-6">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by name or code…" />
        <div className="w-44">
          <Select
            value={gradeId}
            onValueChange={setGradeId}
            options={[
              { value: '', label: 'All grades' },
              ...(grades.data ?? []).map((g) => ({ value: g.id, label: g.name })),
            ]}
          />
        </div>
        {bandedSubjects ? (
          <span className="text-caption text-ink-muted">
            Showing subjects for {bandedSubjects.replace('_', ' ')}
          </span>
        ) : null}
      </div>

      {subjects.isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-28 w-full rounded-md" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="No subjects match"
          description="Try clearing filters or searching for a different subject."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {items.map((s) => (
            <div
              key={s.id}
              className="bg-paper-raised border border-line rounded-md overflow-hidden"
            >
              <div className="h-1" style={{ backgroundColor: s.color }} aria-hidden />
              <div className="p-4">
                <div className="flex items-start justify-between gap-2 mb-1">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: s.color }}
                        aria-hidden
                      />
                      <span className="text-small font-medium text-ink truncate">{s.name}</span>
                    </div>
                    <div className="text-caption text-ink-muted font-mono mt-0.5">{s.code}</div>
                  </div>
                  {!s.is_academic ? <StampBadge tone="draft">Non-academic</StampBadge> : null}
                </div>
                {s.description ? (
                  <p className="text-caption text-ink-muted mt-2 line-clamp-2">{s.description}</p>
                ) : null}
                <div className={cn('mt-3 flex items-center gap-2 text-caption text-ink-muted')}>
                  <BookOpen size={12} weight="bold" />
                  <span>
                    {s.grades_count} grade{s.grades_count === 1 ? '' : 's'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </PageWrapper>
  );
}
