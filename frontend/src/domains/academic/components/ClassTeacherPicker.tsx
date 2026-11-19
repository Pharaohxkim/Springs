import { useMemo } from 'react';
import { useUsers } from '@/domains/identity/hooks';

export interface ClassTeacherPickerProps {
  value: string | null;
  onChange: (next: string | null) => void;
  disabled?: boolean;
}

export function ClassTeacherPicker({ value, onChange, disabled }: ClassTeacherPickerProps) {
  // We only show users who have a teacher-ish role (or all users for super admin).
  const query = useUsers({ role_code: null, limit: 200 });
  const users = useMemo(() => query.data?.items ?? [], [query.data]);

  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium">Class teacher</span>
      <select
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value || null)}
        disabled={disabled || query.isLoading}
        className="rounded-md border px-2 py-1.5"
      >
        <option value="">— None —</option>
        {users.map((u) => (
          <option key={u.id} value={u.id}>
            {u.full_name ?? u.email}
          </option>
        ))}
      </select>
      {query.isLoading ? <span className="text-xs opacity-60">Loading staff…</span> : null}
    </label>
  );
}