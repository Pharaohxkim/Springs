import { useMemo } from 'react';
import { PageHeader, StampBadge, Skeleton, RuledRule, ErrorState } from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { usePermissions } from '../hooks';

export default function PermissionCatalogPage() {
  const { data, isLoading, error, refetch } = usePermissions();

  const grouped = useMemo(() => {
    const map = new Map<string, typeof data>();
    for (const p of data ?? []) {
      const arr = map.get(p.domain) ?? [];
      arr.push(p);
      map.set(p.domain, arr);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [data]);

  return (
    <PageWrapper>
      <PageHeader
        title="Permission catalog"
        subtitle="Every permission that exists in the system. Domains add to this catalog; nothing is repurposed."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Identity', to: '/identity/users' },
          { label: 'Permissions' },
        ]}
      />

      {error ? (
        <ErrorState
          title="Couldn't load permissions"
          message={error.message || 'Check your connection and try again.'}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : isLoading ? (
        <div className="flex flex-col gap-6">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {grouped.map(([domain, perms]) => (
            <section key={domain}>
              <h2 className="text-h4 font-display text-ink mb-1 capitalize">{domain}</h2>
              <p className="text-caption text-ink-muted mb-3">
                {perms?.length ?? 0} permission{perms?.length === 1 ? '' : 's'}
              </p>
              <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
                <table className="w-full">
                  <thead>
                    <tr className="bg-paper-sunk text-left">
                      <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                        Code
                      </th>
                      <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                        Scope
                      </th>
                      <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                        Description
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(perms ?? []).map((p) => (
                      <tr
                        key={p.code}
                        className="border-t border-line hover:bg-paper-sunk/40 transition-colors duration-fast"
                      >
                        <td className="px-4 py-3 text-small font-mono text-ink">{p.code}</td>
                        <td className="px-4 py-3">
                          <StampBadge tone={p.scope_kind === 'global' ? 'draft' : 'warning'}>
                            {p.scope_kind}
                          </StampBadge>
                        </td>
                        <td className="px-4 py-3 text-small text-ink-muted">{p.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
          <RuledRule />
          <p className="text-caption text-ink-muted">
            {data?.length ?? 0} permissions across {grouped.length} domain
            {grouped.length === 1 ? '' : 's'}.
          </p>
        </div>
      )}
    </PageWrapper>
  );
}
