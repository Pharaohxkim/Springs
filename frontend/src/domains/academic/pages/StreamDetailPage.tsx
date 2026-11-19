// Details on a specific grade on a a particular grade
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Can } from '@/foundation/permissions';
import { DetailSlots } from '@/foundation/slots';
import { useStream, useUpdateStream, useSetStreamActive } from '../hooks';
import { StreamFormDialog } from '../components/StreamFormDialog';

export default function StreamDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, error, refetch } = useStream(id);
  const update = useUpdateStream();
  const setActive = useSetStreamActive();
  const [editing, setEditing] = useState(false);

  if (isLoading) return <div className="p-6 text-sm opacity-70">Loading…</div>;
  if (error || !data) return <div className="p-6 text-sm">Stream not found.</div>;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs opacity-70">
            <Link to={`/academic/years/${data.year_id}`} className="underline">
              {data.year_name}
            </Link>
            {' · '}
            {data.grade_name}
          </div>
          <h1 className="text-xl font-semibold">{data.name}</h1>
          <div className="mt-1 text-xs">
            {data.is_active ? 'Active' : 'Inactive'}
            {data.capacity ? ` · capacity ${data.capacity}` : ''}
          </div>
          <div className="mt-1 text-sm opacity-70">
            Class teacher: {data.class_teacher_name ?? '— none —'}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Can permission="academic.stream.manage">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="rounded-md border px-3 py-1.5 text-sm"
            >
              Edit
            </button>
          </Can>
          <Can permission="academic.stream.manage">
            <button
              type="button"
              onClick={() => setActive.mutate({ streamId: data.id, isActive: !data.is_active })}
              className="rounded-md border px-3 py-1.5 text-sm"
            >
              {data.is_active ? 'Deactivate' : 'Reactivate'}
            </button>
          </Can>
        </div>
      </header>

      <DetailSlots entity="stream" entityId={data.id} entityData={data} />

      <StreamFormDialog
        open={editing}
        onClose={() => setEditing(false)}
        onSubmit={async (values) => {
          await update.mutateAsync({
            streamId: data.id,
            patch: {
              name: values.name,
              capacity: values.capacity,
              class_teacher_id: values.class_teacher_id,
            },
          });
          refetch();
        }}
        yearId={data.year_id}
        yearLocked={false}
        initial={{
          year_id: data.year_id,
          grade_id: data.grade_id,
          name: data.name,
          capacity: data.capacity,
          class_teacher_id: data.class_teacher_id,
        }}
        mode="edit"
      />
    </div>
  );
}