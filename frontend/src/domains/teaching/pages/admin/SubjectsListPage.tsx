import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, GridFour } from '@phosphor-icons/react';
import {
  PageHeader,
  Button,
  Select,
  StampBadge,
  EmptyState,
  Skeleton,
  useToast,
  cn,
} from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { PageWrapper, SearchInput, FormDrawer, useKeyboardShortcuts } from '@/domains/_shared/ui';
import { useGrades } from '@/domains/academic';
import { useSubjects, useCreateSubject, useSetSubjectActive } from '../../hooks';
import { SubjectForm } from '../../components/SubjectForm';

export default function SubjectsListPage() {
  const nav = useNavigate();
  const toast = useToast();
  const searchRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState('');
  const [gradeId, setGradeId] = useState('');
  const [academicFilter, setAcademicFilter] = useState<'all' | 'academic' | 'non_academic'>('all');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [showNew, setShowNew] = useState(false);

  const grades = useGrades();
  const subjects = useSubjects({
    ...(search ? { search } : {}),
    grade_id: gradeId || null,
    academic_only: academicFilter === 'all' ? null : academicFilter === 'academic',
    include_inactive: includeInactive,
  });
  const create = useCreateSubject();
  const setActive = useSetSubjectActive();

  useKeyboardShortcuts({
    n: () => setShowNew(true),
    '/': (e) => {
      e.preventDefault();
      searchRef.current?.focus();
    },
  });

  const items = subjects.data ?? [];
  const total = items.length;
  const assigned = useMemo(() => items.filter((s) => s.grades_count > 0).length, [items]);

  return (
    <PageWrapper size="full">
      <PageHeader
        title="Subjects"
        subtitle="The catalog of subjects taught at the school, with per-grade assignments."
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Teaching' }, { label: 'Subjects' }]}
        actions={
          <>
            <Button variant="secondary" size="md" onClick={() => nav('/teaching/subjects/matrix')}>
              <GridFour size={16} weight="bold" />
              Grade matrix
            </Button>
            <Can permission="teaching.subject.create">
              <Button variant="primary" size="md" onClick={() => setShowNew(true)}>
                <Plus size={16} weight="bold" />
                New subject
              </Button>
            </Can>
          </>
        }
      />

      <div className="flex flex-wrap items-end gap-3 mb-6">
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
        <div className="w-40">
          <Select
            value={academicFilter}
            onValueChange={(v) => setAcademicFilter(v as typeof academicFilter)}
            options={[
              { value: 'all', label: 'All types' },
              { value: 'academic', label: 'Academic' },
              { value: 'non_academic', label: 'Non-academic' },
            ]}
          />
        </div>
        <button
          type="button"
          onClick={() => setIncludeInactive((v) => !v)}
          className={cn(
            'rounded-md border px-2 py-1.5 text-caption transition-colors duration-fast press whitespace-nowrap',
            includeInactive
              ? 'border-petrol/40 bg-petrol/10 text-ink font-medium'
              : 'border-line text-ink-muted hover:text-ink',
          )}
        >
          Include inactive
        </button>
      </div>

      {subjects.isLoading ? (
        <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="flex items-center gap-3 px-4 py-3 border-t border-line first:border-t-0"
            >
              <Skeleton className="h-4 w-12" />
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-4 w-8 ml-auto" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="No subjects"
          description={
            search || gradeId || academicFilter !== 'all'
              ? 'No subjects match your filters.'
              : 'Create the first subject for your school.'
          }
          action={
            <Can permission="teaching.subject.create">
              <Button variant="primary" size="md" onClick={() => setShowNew(true)}>
                <Plus size={16} weight="bold" />
                New subject
              </Button>
            </Can>
          }
        />
      ) : (
        <>
          <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="bg-paper-sunk text-left">
                  <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium w-20">
                    Code
                  </th>
                  <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                    Name
                  </th>
                  <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium hidden md:table-cell">
                    Type
                  </th>
                  <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right">
                    Grades
                  </th>
                  <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium w-32">
                    Status
                  </th>
                  <th className="w-12" />
                </tr>
              </thead>
              <tbody>
                {items.map((s) => (
                  <tr
                    key={s.id}
                    onClick={() => nav(`/teaching/subjects/${s.id}`)}
                    className="border-t border-line hover:bg-paper-sunk/40 transition-colors duration-fast cursor-pointer"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-block h-3 w-3 rounded-sm shrink-0"
                          style={{ backgroundColor: s.color }}
                          aria-hidden
                        />
                        <span className="font-mono text-caption text-ink-muted">{s.code}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-small text-ink">{s.name}</div>
                      {s.description ? (
                        <div className="text-caption text-ink-muted truncate max-w-md">
                          {s.description}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <StampBadge tone={s.is_academic ? 'info' : 'draft'}>
                        {s.is_academic ? 'Academic' : 'Non-academic'}
                      </StampBadge>
                    </td>
                    <td className="px-4 py-3 text-right text-small tabular-nums text-ink">
                      {s.grades_count}
                    </td>
                    <td className="px-4 py-3">
                      <StampBadge tone={s.is_active ? 'success' : 'draft'}>
                        {s.is_active ? 'Active' : 'Inactive'}
                      </StampBadge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActive.mutate(
                            { subjectId: s.id, isActive: !s.is_active },
                            {
                              onSuccess: () =>
                                toast.success(s.is_active ? 'Deactivated' : 'Reactivated', s.name),
                            },
                          );
                        }}
                        className="text-caption text-petrol hover:underline"
                      >
                        {s.is_active ? 'Deactivate' : 'Reactivate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-caption text-ink-muted mt-3">
            {total} subject{total === 1 ? '' : 's'} · {assigned} assigned to at least one grade
          </p>
        </>
      )}

      <FormDrawer open={showNew} onClose={() => setShowNew(false)} title="New subject" size="md">
        <SubjectForm
          mode="create"
          onCancel={() => setShowNew(false)}
          onSubmitCreate={async (payload) => {
            const id = await create.mutateAsync(payload);
            toast.success('Subject created', payload.name);
            setShowNew(false);
            nav(`/teaching/subjects/${id}`);
          }}
        />
      </FormDrawer>
    </PageWrapper>
  );
}
