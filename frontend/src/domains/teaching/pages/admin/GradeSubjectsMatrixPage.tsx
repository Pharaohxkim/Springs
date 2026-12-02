import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Copy } from '@phosphor-icons/react';
import { PageHeader, Button, Select, useToast, EmptyState } from '@/foundation/design';
import { PageWrapper, FormDrawer } from '@/domains/_shared/ui';
import { useGrades } from '@/domains/academic';
import { useGradeSubjectMatrix, useSetSubjectGrade, useCopyGradeSubjects } from '../../hooks';
import { GradeSubjectMatrix } from '../../components/GradeSubjectMatrix';

export default function GradeSubjectsMatrixPage() {
  const nav = useNavigate();
  const toast = useToast();
  const matrix = useGradeSubjectMatrix();
  const grades = useGrades();
  const setGrade = useSetSubjectGrade();
  const copy = useCopyGradeSubjects();

  const [showCopy, setShowCopy] = useState(false);
  const [fromGradeId, setFromGradeId] = useState('');
  const [toGradeId, setToGradeId] = useState('');
  const [merge, setMerge] = useState(false);
  const [editingCell, setEditingCell] = useState<{ subjectId: string; gradeId: string } | null>(null);
  const [editPeriods, setEditPeriods] = useState(3);
  const [editOptional, setEditOptional] = useState(false);

  const gradeOptions = (grades.data ?? []).map((g) => ({ value: g.id, label: g.name }));

  const toggleAssignment = (subjectId: string, gradeId: string, assigned: boolean) => {
    setGrade.mutate(
      { subjectId, gradeId, isAssigned: assigned },
      {
        onSuccess: () => toast.success(assigned ? 'Subject added to grade' : 'Subject removed'),
        onError: (err) => toast.error('Could not update', err.message),
      },
    );
  };

  const openCellEditor = (subjectId: string, gradeId: string) => {
    const a = (matrix.data?.assignments ?? []).find(
      (x) => x.subject_id === subjectId && x.grade_id === gradeId,
    );
    if (!a) return;
    setEditingCell({ subjectId, gradeId });
    setEditPeriods(a.periods_per_week_suggested);
    setEditOptional(a.is_optional);
  };

  return (
    <PageWrapper size="full">
      <PageHeader
        title="Grade × subject matrix"
        subtitle="Which subjects are taught in which grades, and how many periods per week."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Teaching' },
          { label: 'Subjects', to: '/teaching/subjects' },
          { label: 'Matrix' },
        ]}
        actions={
          <>
            <Button variant="ghost" size="md" onClick={() => nav('/teaching/subjects')}>
              <ArrowLeft size={16} weight="bold" />
              Back
            </Button>
            <Button variant="primary" size="md" onClick={() => setShowCopy(true)}>
              <Copy size={16} weight="bold" />
              Copy from grade
            </Button>
          </>
        }
      />

      {matrix.error ? (
        <EmptyState title="Could not load matrix" description={matrix.error.message} />
      ) : (
        <GradeSubjectMatrix
          matrix={matrix.data}
          loading={matrix.isLoading}
          editable
          onToggle={toggleAssignment}
          onOpenAssignment={openCellEditor}
        />
      )}

      <FormDrawer
        open={!!editingCell}
        onClose={() => setEditingCell(null)}
        title="Adjust assignment"
        size="sm"
        footer={
          <>
            <Button variant="secondary" size="md" onClick={() => setEditingCell(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={() => {
                if (!editingCell) return;
                setGrade.mutate(
                  {
                    subjectId: editingCell.subjectId,
                    gradeId: editingCell.gradeId,
                    isAssigned: true,
                    periodsPerWeek: editPeriods,
                    isOptional: editOptional,
                  },
                  {
                    onSuccess: () => {
                      toast.success('Assignment updated');
                      setEditingCell(null);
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
        <div className="flex flex-col gap-4">
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Periods per week
            </label>
            <input
              type="number"
              min={1}
              max={30}
              value={editPeriods}
              onChange={(e) => setEditPeriods(Math.max(1, Math.min(30, Number(e.target.value) || 1)))}
              className="h-10 w-32 rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink tabular-nums"
            />
          </div>
          <label className="flex items-center gap-2 text-small text-ink">
            <input
              type="checkbox"
              checked={editOptional}
              onChange={(e) => setEditOptional(e.target.checked)}
            />
            Optional subject
          </label>
        </div>
      </FormDrawer>

      <FormDrawer
        open={showCopy}
        onClose={() => setShowCopy(false)}
        title="Copy grade assignments"
        description="Replicate one grade's subject list onto another grade. Merge adds to existing; replace clears the target first."
        size="sm"
        footer={
          <>
            <Button variant="secondary" size="md" onClick={() => setShowCopy(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="md"
              disabled={!fromGradeId || !toGradeId || fromGradeId === toGradeId}
              loading={copy.isPending}
              onClick={() => {
                copy.mutate(
                  { fromGradeId, toGradeId, merge },
                  {
                    onSuccess: (n) => {
                      toast.success('Subjects copied', `${n} assignment${n === 1 ? '' : 's'} updated`);
                      setShowCopy(false);
                      setFromGradeId('');
                      setToGradeId('');
                    },
                  },
                );
              }}
            >
              Copy
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">From grade</label>
            <Select
              value={fromGradeId}
              onValueChange={setFromGradeId}
              options={[{ value: '', label: 'Choose…' }, ...gradeOptions]}
            />
          </div>
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">To grade</label>
            <Select
              value={toGradeId}
              onValueChange={setToGradeId}
              options={[{ value: '', label: 'Choose…' }, ...gradeOptions]}
            />
          </div>
          <label className="flex items-center gap-2 text-small text-ink">
            <input type="checkbox" checked={merge} onChange={(e) => setMerge(e.target.checked)} />
            Merge (don't clear target's existing assignments)
          </label>
        </div>
      </FormDrawer>
    </PageWrapper>
  );
}