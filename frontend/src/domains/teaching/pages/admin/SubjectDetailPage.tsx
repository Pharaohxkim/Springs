import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Pencil, Plus, Trash, ArrowSquareOut } from '@phosphor-icons/react';
import {
  Button,
  StampBadge,
  Skeleton,
  EmptyState,
  Separator,
  RuledRule,
  useToast,
} from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { PageWrapper, DetailLayout, FormDrawer } from '@/domains/_shared/ui';
import { useGrades } from '@/domains/academic';
import { useSubject, useUpdateSubject, useSetSubjectGrade, useSetSubjectActive } from '../../hooks';
import { SubjectForm } from '../../components/SubjectForm';
import { useQueryClient } from '@tanstack/react-query';

export default function SubjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const { data, isLoading, refetch } = useSubject(id);
  const grades = useGrades();
  const update = useUpdateSubject();
  const setActive = useSetSubjectActive();
  const setGrade = useSetSubjectGrade();

  const [editOpen, setEditOpen] = useState(false);
  const [addGradeOpen, setAddGradeOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<{
    gradeId: string;
    periods: number;
    isOptional: boolean;
  } | null>(null);

  if (isLoading) {
    return (
      <PageWrapper>
        <Skeleton className="h-8 w-64 mb-6" />
        <Skeleton className="h-64 w-full" />
      </PageWrapper>
    );
  }
  if (!data) {
    return (
      <PageWrapper>
        <EmptyState
          title="Subject not found"
          action={
            <Button variant="secondary" onClick={() => nav('/teaching/subjects')}>
              Back
            </Button>
          }
        />
      </PageWrapper>
    );
  }

  const assignedGradeIds = new Set(data.grade_assignments.map((a) => a.grade_id));
  const availableGrades = (grades.data ?? []).filter(
    (g) => !assignedGradeIds.has(g.id) && g.is_active,
  );

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['teaching', 'subject', data.id] });
    void qc.invalidateQueries({ queryKey: ['teaching', 'subjects'] });
    void qc.invalidateQueries({ queryKey: ['teaching', 'matrix'] });
    void refetch();
  };

  return (
    <PageWrapper>
      <div className="flex items-start gap-3 mb-6">
        <span
          className="h-10 w-10 rounded-md shrink-0"
          style={{ backgroundColor: data.color }}
          aria-hidden
        />
        <div className="flex-1 min-w-0">
          <div className="text-caption text-ink-muted mb-1">
            <Link
              to="/teaching/subjects"
              className="hover:text-ink transition-colors duration-fast"
            >
              Subjects
            </Link>
            <span className="mx-1.5">/</span>
            <span className="text-ink font-mono">{data.code}</span>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-h1 font-display text-ink truncate">{data.name}</h1>
            <StampBadge tone={data.is_academic ? 'info' : 'draft'}>
              {data.is_academic ? 'Academic' : 'Non-academic'}
            </StampBadge>
            <StampBadge tone={data.is_active ? 'success' : 'draft'}>
              {data.is_active ? 'Active' : 'Inactive'}
            </StampBadge>
          </div>
          {data.description ? (
            <p className="mt-2 text-small text-ink-muted">{data.description}</p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-6 pb-4 border-b border-line">
        <Can permission="teaching.subject.update">
          <Button variant="secondary" size="md" onClick={() => setEditOpen(true)}>
            <Pencil size={16} weight="bold" />
            Edit
          </Button>
        </Can>
        <Can permission="teaching.subject.deactivate">
          <Button
            variant="secondary"
            size="md"
            onClick={() =>
              setActive.mutate(
                { subjectId: data.id, isActive: !data.is_active },
                {
                  onSuccess: () => {
                    toast.success(
                      data.is_active ? 'Subject deactivated' : 'Subject reactivated',
                      data.name,
                    );
                    invalidate();
                  },
                },
              )
            }
          >
            {data.is_active ? 'Deactivate' : 'Reactivate'}
          </Button>
        </Can>
      </div>

      <DetailLayout
        main={
          <section className="bg-paper-raised border border-line rounded-md p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-h4 font-display text-ink">
                Grade assignments
                <span className="ml-2 text-caption font-sans font-normal text-ink-muted tabular-nums">
                  ({data.grade_assignments.length})
                </span>
              </h2>
              <Can permission="teaching.subject.update">
                <Button variant="secondary" size="sm" onClick={() => setAddGradeOpen(true)}>
                  <Plus size={14} weight="bold" />
                  Assign grade
                </Button>
              </Can>
            </div>

            {data.grade_assignments.length === 0 ? (
              <p className="text-small text-ink-muted">
                This subject is not yet assigned to any grade. Assign a grade to make it available
                for allocation.
              </p>
            ) : (
              <div className="bg-paper border border-line rounded-md overflow-hidden">
                <table className="w-full">
                  <thead>
                    <tr className="bg-paper-sunk text-left">
                      <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                        Grade
                      </th>
                      <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right">
                        Periods/week
                      </th>
                      <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium w-24">
                        Optional
                      </th>
                      <th className="w-12" />
                    </tr>
                  </thead>
                  <tbody>
                    {data.grade_assignments.map((a) => (
                      <tr key={a.id} className="border-t border-line">
                        <td className="px-4 py-2.5 text-small text-ink">{a.grade_name}</td>
                        <td className="px-4 py-2.5 text-small text-right tabular-nums text-ink">
                          {a.periods_per_week_suggested}
                        </td>
                        <td className="px-4 py-2.5 text-caption text-ink-muted">
                          {a.is_optional ? 'Yes' : '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <Can permission="teaching.subject.update">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingAssignment({
                                  gradeId: a.grade_id,
                                  periods: a.periods_per_week_suggested,
                                  isOptional: a.is_optional,
                                })
                              }
                              className="text-caption text-petrol hover:underline mr-2"
                            >
                              Edit
                            </button>
                          </Can>
                          <Can permission="teaching.subject.update">
                            <button
                              type="button"
                              onClick={() =>
                                setGrade.mutate(
                                  {
                                    subjectId: data.id,
                                    gradeId: a.grade_id,
                                    isAssigned: false,
                                  },
                                  {
                                    onSuccess: () => {
                                      toast.success('Grade unassigned', a.grade_name);
                                      invalidate();
                                    },
                                  },
                                )
                              }
                              aria-label={`Unassign ${a.grade_name}`}
                              className="text-ink-muted hover:text-state-danger"
                            >
                              <Trash size={14} weight="bold" />
                            </button>
                          </Can>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <RuledRule className="mt-4" />
            <p className="text-caption text-ink-muted mt-3">
              Periods/week is the suggested number of periods. Final periods per stream are set on
              the allocations page (Part 3.2).
            </p>
          </section>
        }
        sidebar={
          <>
            <section className="bg-paper-raised border border-line rounded-md p-4">
              <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-3">
                Quick facts
              </div>
              <dl className="flex flex-col gap-2.5 text-small">
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Code</dt>
                  <dd className="font-mono text-ink">{data.code}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Type</dt>
                  <dd>
                    <StampBadge tone={data.is_academic ? 'info' : 'draft'}>
                      {data.is_academic ? 'Academic' : 'Non-academic'}
                    </StampBadge>
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Status</dt>
                  <dd>
                    <StampBadge tone={data.is_active ? 'success' : 'draft'}>
                      {data.is_active ? 'Active' : 'Inactive'}
                    </StampBadge>
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Grades</dt>
                  <dd className="tabular-nums text-ink">{data.grade_assignments.length}</dd>
                </div>
              </dl>
              <Separator className="my-3" />
              <div className="text-caption text-ink-muted">
                <div>Created</div>
                <div className="text-ink">
                  {new Date(data.created_at).toLocaleDateString('en-GB')}
                </div>
              </div>
            </section>
            <section className="bg-paper-raised border border-line rounded-md p-4">
              <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-3">
                Quick links
              </div>
              <ul className="flex flex-col gap-2 text-small">
                <li>
                  <Link
                    to="/teaching/subjects"
                    className="text-petrol hover:underline inline-flex items-center gap-1"
                  >
                    All subjects
                    <ArrowSquareOut size={12} weight="bold" />
                  </Link>
                </li>
                <li>
                  <Link
                    to="/teaching/subjects/matrix"
                    className="text-petrol hover:underline inline-flex items-center gap-1"
                  >
                    Grade matrix
                    <ArrowSquareOut size={12} weight="bold" />
                  </Link>
                </li>
              </ul>
            </section>
          </>
        }
      />

      <FormDrawer open={editOpen} onClose={() => setEditOpen(false)} title="Edit subject" size="md">
        <SubjectForm
          mode="edit"
          initial={data}
          onCancel={() => setEditOpen(false)}
          onSubmitEdit={async (patch) => {
            await update.mutateAsync({
              subjectId: data.id,
              patch: {
                name: patch.name,
                ...(patch.description !== undefined ? { description: patch.description } : {}),
                ...(typeof patch.color === 'string' ? { color: patch.color } : {}),
                ...(patch.is_academic !== undefined ? { is_academic: patch.is_academic } : {}),
              },
            });
            toast.success('Subject updated', patch.name);
            setEditOpen(false);
            invalidate();
          }}
        />
      </FormDrawer>

      <FormDrawer
        open={addGradeOpen}
        onClose={() => setAddGradeOpen(false)}
        title="Assign grade"
        size="sm"
        footer={
          <>
            <Button variant="secondary" size="md" onClick={() => setAddGradeOpen(false)}>
              Close
            </Button>
          </>
        }
      >
        {availableGrades.length === 0 ? (
          <p className="text-small text-ink-muted">
            All active grades already have this subject assigned.
          </p>
        ) : (
          <div className="flex flex-col gap-1">
            {availableGrades.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  setGrade.mutate(
                    { subjectId: data.id, gradeId: g.id, isAssigned: true },
                    {
                      onSuccess: () => {
                        toast.success('Grade assigned', g.name);
                        setAddGradeOpen(false);
                        invalidate();
                      },
                    },
                  );
                }}
                className="flex items-center justify-between gap-2 rounded-md border border-line bg-paper px-3 py-2 text-small hover:bg-paper-sunk transition-colors duration-fast press"
              >
                <span className="text-ink">{g.name}</span>
                <Plus size={14} weight="bold" className="text-petrol" />
              </button>
            ))}
          </div>
        )}
      </FormDrawer>

      <FormDrawer
        open={!!editingAssignment}
        onClose={() => setEditingAssignment(null)}
        title="Edit grade assignment"
        size="sm"
        footer={
          <>
            <Button variant="secondary" size="md" onClick={() => setEditingAssignment(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={() => {
                if (!editingAssignment) return;
                setGrade.mutate(
                  {
                    subjectId: data.id,
                    gradeId: editingAssignment.gradeId,
                    isAssigned: true,
                    periodsPerWeek: editingAssignment.periods,
                    isOptional: editingAssignment.isOptional,
                  },
                  {
                    onSuccess: () => {
                      toast.success('Assignment updated');
                      setEditingAssignment(null);
                      invalidate();
                    },
                  },
                );
              }}
            >
              Save
            </Button>
          </>
        }
      >
        {editingAssignment ? (
          <div className="flex flex-col gap-4">
            <div>
              <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                Periods per week
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={editingAssignment.periods}
                onChange={(e) =>
                  setEditingAssignment({
                    ...editingAssignment,
                    periods: Math.max(1, Math.min(30, Number(e.target.value) || 1)),
                  })
                }
                className="h-10 w-32 rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink tabular-nums"
              />
            </div>
            <label className="flex items-center gap-2 text-small text-ink">
              <input
                type="checkbox"
                checked={editingAssignment.isOptional}
                onChange={(e) =>
                  setEditingAssignment({ ...editingAssignment, isOptional: e.target.checked })
                }
              />
              Optional subject (students may not take it)
            </label>
          </div>
        ) : null}
      </FormDrawer>
    </PageWrapper>
  );
}
