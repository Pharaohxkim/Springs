import { StampBadge } from '@/foundation/design';

export function StaffStatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <StampBadge tone={isActive ? 'success' : 'neutral'}>
      {isActive ? 'Active' : 'Exited'}
    </StampBadge>
  );
}