import { usePermissions } from '../hooks';

export default function PermissionCatalogPage() {
  const { data, isLoading, error } = usePermissions();

  if (isLoading) return <div className="p-6 text-sm opacity-70">Loading…</div>;
  if (error) return <div className="p-6 text-sm">Failed to load permissions.</div>;

  const grouped = (data ?? []).reduce<Record<string, typeof data>>((acc, p) => {
    (acc[p.domain] ??= [] as never).push(p);
    return acc;
  }, {});

  return (
    <div className="flex flex-col gap-6 p-6">
      <h1 className="text-xl font-semibold">Permission catalog</h1>
      {Object.entries(grouped).sort().map(([domain, items]) => (
        <section key={domain}>
          <h2 className="mb-2 text-sm font-semibold capitalize">{domain}</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left">
                <th className="py-1">Code</th>
                <th>Scope</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {(items ?? []).map((p) => (
                <tr key={p.code} className="border-b">
                  <td className="py-1 font-mono text-xs">{p.code}</td>
                  <td className="text-xs">{p.scope_kind}</td>
                  <td className="opacity-70">{p.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}