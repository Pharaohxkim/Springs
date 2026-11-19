import { useMemo } from 'react';
import { getHomeWidgets } from '@/foundation/home';
import { useCan } from '@/foundation/permissions/useMyPermissions';
import { EmptyState } from '@/foundation/design/feedback/EmptyState';

export default function HomePage() {
  const allWidgets = useMemo(() => getHomeWidgets(), []);

  const visible = allWidgets.filter((w) =>
    w.permissions.every((p) => useCan(p).allowed),
  );

  if (visible.length === 0) {
    return (
      <div className="px-6 lg:px-10 py-10">
        <EmptyState
          title="Welcome to Springs Connect"
          description="Your home dashboard will populate as domains become available."
        />
      </div>
    );
  }

  return (
    <div className="px-6 lg:px-10 py-10 max-w-4xl">
      <div className="flex flex-col gap-6">
        {visible.map((w) => {
          const Widget = w.component;
          return <Widget key={w.id} />;
        })}
      </div>
    </div>
  );
}