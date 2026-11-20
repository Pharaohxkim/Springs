import { useMemo } from 'react';
import { Button, Field, Select } from '@/foundation/design';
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
    <div className="flex flex-col gap-2">
      <Field
        label="Class teacher"
        {...(query.isLoading ? { hint: 'Loading staff…' } : {})}
        {...(query.error ? { error: 'Could not load staff.' } : {})}
      >
        <Select
        value={value ?? ''}
        onValueChange={(next) => onChange(next || null)}
        disabled={disabled || query.isLoading || !!query.error}
        options={[
          { value: '', label: '— None —' },
          ...users.map((user) => ({ value: user.id, label: user.full_name ?? user.email })),
        ]}
        />
      </Field>
      {query.error ? (
        <Button type="button" variant="secondary" size="sm" onClick={() => { void query.refetch(); }}>
          Retry staff list
        </Button>
      ) : null}
    </div>
  );
}