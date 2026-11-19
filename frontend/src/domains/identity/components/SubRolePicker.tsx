import { subRolesFor } from '../constants';

export function SubRolePicker({
  roleCode,
  value,
  onChange,
  disabled,
}: {
  roleCode: string;
  value: string | null;
  onChange: (next: string | null) => void;
  disabled?: boolean;
}) {
  const options = subRolesFor(roleCode);
  if (!options) return null;
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium">Sub-role</span>
      <select
        value={value ?? ''}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value || null)}
        className="rounded-md border px-2 py-1.5"
      >
        <option value="">—</option>
        {options.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}