import { StampBadge } from '@/foundation/design';
import { EXAM_STATUS_LABELS, EXAM_STATUS_TONES, EXAM_TYPE_LABELS } from '../constants';
import type { ExamStatus, ExamType } from '../types';

export function ExamStatusBadge({ status }: { status: ExamStatus }) {
  return (
    <StampBadge tone={EXAM_STATUS_TONES[status] ?? 'draft'}>
      {EXAM_STATUS_LABELS[status] ?? status}
    </StampBadge>
  );
}

export function ExamTypeBadge({ type }: { type: ExamType }) {
  const tone =
    type === 'opener' ? 'neutral' as const :
    type === 'midterm' ? 'info' as const :
    type === 'end_of_term' ? 'warning' as const :
    'danger' as const;
  return <StampBadge tone={tone}>{EXAM_TYPE_LABELS[type] ?? type}</StampBadge>;
}