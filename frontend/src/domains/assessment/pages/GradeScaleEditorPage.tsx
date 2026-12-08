import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Plus, Trash, FloppyDisk, Star } from '@phosphor-icons/react';
import {
  PageHeader, Button, StampBadge, Skeleton, EmptyState, RuledRule,
  useToast, cn,
} from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { PageWrapper } from '@/domains/_shared/ui';
import { useGradeScale, useCreateGradeScale, useUpdateGradeScale, useSetDefaultGradeScale } from '../hooks';
import type { CreateScaleBandInput } from '../api';

export default function GradeScaleEditorPage() {
  const { id } = useParams<{ id: string }>();
  const isNew = id === 'new';
  const nav = useNavigate();
  const toast = useToast();

  const existing = useGradeScale(isNew ? undefined : id);
  const create = useCreateGradeScale();
  const update = useUpdateGradeScale();
  const setDefault = useSetDefaultGradeScale();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [bands, setBands] = useState<CreateScaleBandInput[]>([]);

  useEffect(() => {
    if (existing.data) {
      setName(existing.data.name);
      setDescription(existing.data.description ?? '');
      setBands(existing.data.bands.map((b) => ({
        label: b.label,
        min_percentage: Number(b.min_percentage),
        max_percentage: Number(b.max_percentage),
        points: b.points,
        sort_order: b.sort_order,
      })));
    }
  }, [existing.data?.id]);

  useEffect(() => {
    if (isNew && bands.length === 0) {
      setBands([
        { label: 'A', min_percentage: 80, max_percentage: 100, points: 12, sort_order: 1 },
        { label: 'B', min_percentage: 60, max_percentage: 79.99, points: 9, sort_order: 2 },
        { label: 'C', min_percentage: 40, max_percentage: 59.99, points: 6, sort_order: 3 },
        { label: 'D', min_percentage: 20, max_percentage: 39.99, points: 3, sort_order: 4 },
        { label: 'E', min_percentage: 0, max_percentage: 19.99, points: 1, sort_order: 5 },
      ]);
    }
  }, [isNew, bands.length]);

  if (!isNew && existing.isLoading) {
    return (
      <PageWrapper>
        <Skeleton className="h-8 w-64 mb-6" />
        <Skeleton className="h-96 w-full" />
      </PageWrapper>
    );
  }
  if (!isNew && !existing.data) {
    return (
      <PageWrapper>
        <EmptyState
          title="Scale not found"
          action={<Button variant="secondary" onClick={() => nav('/assessment/grade-scales')}>Back</Button>}
        />
      </PageWrapper>
    );
  }

  const save = () => {
    if (!name.trim()) {
      toast.error('Name required');
      return;
    }
    if (bands.length < 2) {
      toast.error('At least 2 bands required');
      return;
    }
    for (const b of bands) {
      if (b.min_percentage >= b.max_percentage) {
        toast.error(`Band ${b.label} has invalid range`);
        return;
      }
    }

    if (isNew) {
      create.mutate(
        { name: name.trim(), description: description.trim() || null, bands },
        {
          onSuccess: (newId) => {
            toast.success('Grade scale created');
            nav(`/assessment/grade-scales/${newId}`);
          },
          onError: (err) => toast.error('Save failed', err.message),
        },
      );
    } else {
      update.mutate(
        {
          id: existing.data!.id,
          name: name.trim(),
          description: description.trim() || null,
          bands,
        },
        {
          onSuccess: () => toast.success('Saved'),
          onError: (err) => toast.error('Save failed', err.message),
        },
      );
    }
  };

  const updateBand = (idx: number, patch: Partial<CreateScaleBandInput>) => {
    setBands((prev) => prev.map((b, i) => (i === idx ? { ...b, ...patch } : b)));
  };

  const removeBand = (idx: number) => {
    if (bands.length <= 2) {
      toast.error('At least 2 bands required');
      return;
    }
    setBands((prev) => prev.filter((_, i) => i !== idx).map((b, i) => ({ ...b, sort_order: i + 1 })));
  };

  const addBand = () => {
    setBands((prev) => [
      ...prev,
      {
        label: '',
        min_percentage: 0,
        max_percentage: 0,
        points: 1,
        sort_order: prev.length + 1,
      },
    ]);
  };

  return (
    <PageWrapper>
      <PageHeader
        title={isNew ? 'New grade scale' : (existing.data?.name ?? '')}
        subtitle={isNew ? 'Define how percentages map to grades and points' : 'Edit bands, ranges, and points'}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Assessment', to: '/assessment' },
          { label: 'Grade scales', to: '/assessment/grade-scales' },
          { label: isNew ? 'New' : (existing.data?.name ?? '') },
        ]}
        actions={
          <>
            <Button variant="ghost" size="md" onClick={() => nav('/assessment/grade-scales')}>
              <ArrowLeft size={14} weight="bold" />
              Back
            </Button>
            {!isNew && !existing.data?.is_default ? (
              <Can permission="assessment.grade_scale.manage">
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() =>
                    setDefault.mutate(existing.data!.id, {
                      onSuccess: () => toast.success('Set as default'),
                    })
                  }
                >
                  <Star size={14} weight="bold" />
                  Set default
                </Button>
              </Can>
            ) : null}
            {!isNew && existing.data?.is_default ? (
              <StampBadge tone="neutral">default</StampBadge>
            ) : null}
            <Can permission="assessment.grade_scale.manage">
              <Button
                variant="primary"
                size="md"
                onClick={save}
                loading={create.isPending || update.isPending}
              >
                <FloppyDisk size={14} weight="bold" />
                Save
              </Button>
            </Can>
          </>
        }
      />

      <section className="bg-paper-raised border border-line rounded-md p-5 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Name
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Kenya 8-4-4, CBC 2025"
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
            />
          </div>
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Description
            </label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
            />
          </div>
        </div>
      </section>

      <section className="bg-paper-raised border border-line rounded-md overflow-hidden mb-4">
        <div className="bg-paper-sunk px-4 py-2.5 flex items-center justify-between border-b border-line">
          <span className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
            Bands ({bands.length})
          </span>
          <Can permission="assessment.grade_scale.manage">
            <button
              type="button"
              onClick={addBand}
              className="text-caption text-petrol hover:underline inline-flex items-center gap-1"
            >
              <Plus size={12} weight="bold" />
              Add band
            </button>
          </Can>
        </div>
        <table className="w-full">
          <thead>
            <tr className="bg-paper-sunk/40 text-left">
              <th className="px-3 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">#</th>
              <th className="px-3 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Label</th>
              <th className="px-3 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium w-28">Min %</th>
              <th className="px-3 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium w-28">Max %</th>
              <th className="px-3 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium w-24">Points</th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {bands.map((b, idx) => (
              <tr key={idx} className="border-t border-line">
                <td className="px-3 py-2 text-caption text-ink-muted tabular-nums">{idx + 1}</td>
                <td className="px-3 py-2">
                  <input
                    value={b.label}
                    onChange={(e) => updateBand(idx, { label: e.target.value })}
                    placeholder="e.g. A"
                    className="h-8 w-full rounded-md border border-line-input bg-paper-raised px-2 text-small text-ink"
                  />
                </td>
                <td className="px-3 py-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    value={b.min_percentage}
                    onChange={(e) => updateBand(idx, { min_percentage: Number(e.target.value) })}
                    className="h-8 w-full rounded-md border border-line-input bg-paper-raised px-2 text-small tabular-nums text-ink"
                  />
                </td>
                <td className="px-3 py-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    value={b.max_percentage}
                    onChange={(e) => updateBand(idx, { max_percentage: Number(e.target.value) })}
                    className="h-8 w-full rounded-md border border-line-input bg-paper-raised px-2 text-small tabular-nums text-ink"
                  />
                </td>
                <td className="px-3 py-2">
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={b.points}
                    onChange={(e) => updateBand(idx, { points: Number(e.target.value) })}
                    className="h-8 w-full rounded-md border border-line-input bg-paper-raised px-2 text-small tabular-nums text-ink"
                  />
                </td>
                <td className="px-3 py-2 text-right">
                  <Can permission="assessment.grade_scale.manage">
                    <button
                      type="button"
                      onClick={() => removeBand(idx)}
                      className={cn('text-ink-muted hover:text-state-danger', bands.length <= 2 && 'opacity-40 cursor-not-allowed')}
                      aria-label="Remove band"
                    >
                      <Trash size={14} weight="bold" />
                    </button>
                  </Can>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <RuledRule />
      <p className="text-caption text-ink-muted mt-4">
        Bands should cover 0–100 without overlaps. Points must be unique within the scale.
      </p>
    </PageWrapper>
  );
}