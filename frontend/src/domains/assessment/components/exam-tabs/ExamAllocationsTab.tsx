import { useMemo, useState } from 'react';
import {
  UsersThree, UserSwap, WarningCircle, CheckCircle, ArrowSquareOut,
} from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import {
  Button, StampBadge, Skeleton, EmptyState, Select, useToast, cn,
} from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { FormDrawer } from '@/domains/_shared/ui';
import {
  useExamStreams,
  useEligibleMarkers,
  useEligibleReviewers,
  useAssignMarker,
  useUnassignMarker,
  useAssignReviewer,
} from '../../hooks';
import type { ExamDetail, ExamStreamRow } from '../../types';

export function ExamAllocationsTab({
  examId,
  exam,
  onRefetch,
}: {
  examId: string;
  exam: ExamDetail;
  onRefetch: () => void;
}) {
  const streams = useExamStreams(examId);
  const markers = useEligibleMarkers(examId);
  const reviewers = useEligibleReviewers();
  const assignMarker = useAssignMarker();
  const unassignMarker = useUnassignMarker();
  const assignReviewer = useAssignReviewer();
  const toast = useToast();

  const [markerDrawer, setMarkerDrawer] = useState<ExamStreamRow | null>(null);
  const [pickedMarker, setPickedMarker] = useState('');
  const [allowDual, setAllowDual] = useState(false);

  const openMarkerDrawer = (row: ExamStreamRow) => {
    setMarkerDrawer(row);
    setPickedMarker(row.marker_profile_id ?? '');
    setAllowDual(row.is_dual_assigned);
  };

  const rows = streams.data ?? [];
  const assignedCount = rows.filter((r) => r.marker_profile_id).length;

  const submitMarker = () => {
    if (!markerDrawer || !pickedMarker) return;
    assignMarker.mutate(
      {
        examStreamId: markerDrawer.id,
        markerProfileId: pickedMarker,
        allowDual,
      },
      {
        onSuccess: () => {
          toast.success('Marker assigned');
          setMarkerDrawer(null);
          void streams.refetch();
          void markers.refetch();
          onRefetch();
        },
        onError: (err) => toast.error('Assign failed', err.message),
      },
    );
  };

  const isPublished = exam.status === 'published' || exam.status === 'cancelled';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-h4 font-display text-ink">Markers by class</h2>
          <p className="text-caption text-ink-muted mt-0.5">
            {assignedCount} of {rows.length} classes have a marker
          </p>
        </div>
        {isPublished ? (
          <StampBadge tone="warning">Read-only (exam {exam.status})</StampBadge>
        ) : null}
      </div>

      {streams.isLoading ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full rounded-md" />)}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          title="No classes yet"
          description="Schedule this exam to seed classes before assigning markers."
        />
      ) : (
        <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-paper-sunk text-left">
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Class</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Marker</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium hidden md:table-cell">Reviewer</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right">Progress</th>
                <th className="w-12" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const pct = row.total_subjects > 0
                  ? Math.round((row.submitted_count / row.total_subjects) * 100)
                  : 0;
                return (
                  <tr key={row.id} className="border-t border-line">
                    <td className="px-4 py-3">
                      <div className="text-small text-ink">{row.stream_name}</div>
                      <div className="text-caption text-ink-muted">{row.grade_name}</div>
                    </td>
                    <td className="px-4 py-3">
                      {row.marker_profile_id ? (
                        <div className="flex items-center gap-2">
                          <span className="text-small text-ink">{row.marker_name}</span>
                          {row.is_dual_assigned ? (
                            <StampBadge tone="warning">dual</StampBadge>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-caption text-state-warn inline-flex items-center gap-1">
                          <WarningCircle size={12} weight="fill" />
                          Unassigned
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      {row.reviewer_name ? (
                        <span className="text-small text-ink">{row.reviewer_name}</span>
                      ) : (
                        <span className="text-caption text-ink-muted">Any reviewer</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="text-caption tabular-nums text-ink-muted">
                        {row.submitted_count}/{row.total_subjects} submitted
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!isPublished ? (
                        <Can permission="assessment.exam.assign_markers">
                          <button
                            type="button"
                            onClick={() => openMarkerDrawer(row)}
                            className="text-caption text-petrol hover:underline"
                          >
                            {row.marker_profile_id ? 'Change' : 'Assign'}
                          </button>
                        </Can>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <FormDrawer
        open={!!markerDrawer}
        onClose={() => setMarkerDrawer(null)}
        title={markerDrawer?.marker_profile_id ? 'Change marker' : 'Assign marker'}
        description={markerDrawer ? `${markerDrawer.stream_name} · ${markerDrawer.grade_name}` : undefined}
        size="md"
        footer={
          <>
            {markerDrawer?.marker_profile_id ? (
              <Button
                variant="destructive-ghost"
                size="md"
                className="mr-auto"
                onClick={() => {
                  if (!markerDrawer) return;
                  unassignMarker.mutate(markerDrawer.id, {
                    onSuccess: () => {
                      toast.success('Marker unassigned');
                      setMarkerDrawer(null);
                      void streams.refetch();
                      void markers.refetch();
                      onRefetch();
                    },
                  });
                }}
              >
                Unassign
              </Button>
            ) : null}
            <Button variant="secondary" size="md" onClick={() => setMarkerDrawer(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="md"
              loading={assignMarker.isPending}
              disabled={!pickedMarker}
              onClick={submitMarker}
            >
              Save
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Marker
            </label>
            <Select
              value={pickedMarker}
              onValueChange={setPickedMarker}
              options={[
                { value: '', label: 'Choose…' },
                ...(markers.data ?? []).map((m) => ({
                  value: m.profile_id,
                  label: `${m.full_name}${m.classes_in_this_exam > 0 ? ` (${m.classes_in_this_exam} class${m.classes_in_this_exam === 1 ? '' : 'es'})` : ''}`,
                })),
              ]}
            />
          </div>

          {(() => {
            const selected = (markers.data ?? []).find((m) => m.profile_id === pickedMarker);
            if (!selected || selected.classes_in_this_exam === 0) return null;
            if (selected.classes_in_this_exam >= 2) {
              return (
                <div className="rounded-md bg-state-danger/5 border border-state-danger/30 p-3 text-caption">
                  <strong className="text-ink font-medium">Already at max (2 classes)</strong>
                  <p className="text-ink-muted mt-1">
                    This marker cannot take another class. Choose someone else.
                  </p>
                </div>
              );
            }
            return (
              <label className="flex items-start gap-2 rounded-md border border-state-warn/30 bg-state-warn/5 p-3 text-small text-ink">
                <input
                  type="checkbox"
                  checked={allowDual}
                  onChange={(e) => setAllowDual(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  <span className="font-medium">Enable dual assignment</span>
                  <span className="block text-caption text-ink-muted mt-0.5">
                    This teacher already has {selected.classes_in_this_exam} class in this exam. Enable to allow a second.
                  </span>
                </span>
              </label>
            );
          })()}

          <p className="text-caption text-ink-muted">
            The marker enters marks for every subject in this class, regardless of their subject-teaching role.
          </p>
        </div>
      </FormDrawer>
    </div>
  );
}