import type { UserStatus } from '../types';

const LABEL: Record<UserStatus, string> = {
  active: 'Active',
  invited: 'Invited',
  disabled: 'Disabled',
};

export function UserStatusBadge({ status }: { status: UserStatus }) {
  return (
    <span
      className="inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium"
      data-status={status}
    >
      {LABEL[status]}
    </span>
  );
}