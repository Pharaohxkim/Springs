export function RoleBadge({
  code,
  name,
  subRole,
}: {
  code: string;
  name: string;
  subRole?: string | null;
}) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs">
      <span className="font-medium">{name}</span>
      {subRole ? <span className="opacity-70">· {subRole}</span> : null}
      <span className="sr-only">{code}</span>
    </span>
  );
}