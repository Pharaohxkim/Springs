import { Badge } from '@/foundation/design';
import { STATUS_LABELS } from '../constants';
import type { StudentStatus } from '../types';

const STATUS_BADGE_TONES: Record<StudentStatus, 'neutral' | 'success' | 'warning' | 'danger'> = {
  active: 'success',
  suspended: 'warning',
  graduated: 'neutral',
  transferred: 'neutral',
  withdrawn: 'neutral',
  expelled: 'danger',
};

export function StudentStatusBadge({ status }: { status: StudentStatus }) {
  return (
    <Badge tone={STATUS_BADGE_TONES[status]}>{STATUS_LABELS[status]}</Badge>
  );
}