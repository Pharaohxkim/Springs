import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Button, Field, Select } from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { useUsers } from '@/domains/identity';

export interface ClassTeacherPickerProps {
  value: string | null;
  onChange: (next: string | null) => void;
  disabled?: boolean;
}

export function ClassTeacherPicker({ value, onChange, disabled }: ClassTeacherPickerProps) {
  const query = useUsers({ role_code: 'class_teacher', status: 'active', limit: 200 });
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
          onValueChange={(next) => {
            onChange(next.length > 0 ? next : null);
          }}
          disabled={disabled === true || query.isLoading || !!query.error}
          options={[
            { value: '', label: '— None —' },
            ...users.map((user) => ({ value: user.id, label: user.full_name ?? user.email })),
          ]}
        />
      </Field>
      {!query.isLoading && !query.error && users.length === 0 ? (
        <p className="text-caption text-ink-muted">
          No active class-teacher accounts found.{' '}
          <Can permission="identity.user.create">
            <Link to="/identity/users/invite" className="text-petrol hover:underline">
              Invite one in Identity & Access
            </Link>
          </Can>
        </p>
      ) : null}
      {query.error ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => {
            void query.refetch();
          }}
        >
          Retry staff list
        </Button>
      ) : null}
    </div>
  );
}