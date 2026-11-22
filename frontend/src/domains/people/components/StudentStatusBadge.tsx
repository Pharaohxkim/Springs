import { StampBadge } from '@/foundation/design';
import { STATUS_LABELS, STATUS_TONES } from '../constants';
import type { StudentStatus } from '../types';

export function StudentStatusBadge({ status }: { status: StudentStatus }) {
  return (
    <StampBadge tone={STATUS_TONES[status]}>{STATUS_LABELS[status]}</StampBadge>
  );
}