import { StampBadge } from '@/foundation/design';
import { REGISTER_STATUS_LABELS, REGISTER_STATUS_TONES } from '../constants';
import type { RegisterStatus } from '../types';

export function RegisterStatusBadge({ status }: { status: RegisterStatus }) {
  return (
    <StampBadge tone={REGISTER_STATUS_TONES[status]}>
      {REGISTER_STATUS_LABELS[status]}
    </StampBadge>
  );
}