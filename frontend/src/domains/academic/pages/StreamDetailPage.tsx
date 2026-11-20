import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Pencil } from '@phosphor-icons/react';
import { PageHeader, Button, Field, Input, StampBadge, Skeleton, EmptyState, ErrorState, Separator, RuledRule, useToast } from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { DetailSlots } from '@/foundation/slots';
import { PageWrapper, DetailLayout, FormDrawer } from '@/domains/_shared/ui';
import { useStream, useUpdateStream, useSetStreamActive } from '../hooks';
import { ClassTeacherPicker } from '../components/ClassTeacherPicker';

export default function StreamDetailPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const { data, isLoading, error, refetch } = useStream(id);
  const update = useUpdateStream();
  const setActive = useSetStreamActive();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [capacity, setCapacity] = useState('');
  const [teacherId, setTeacherId] = useState<string | null>(null);

  if (isLoading) {
    return (
      <PageWrapper>
        <Skeleton className="h-8 w-64 mb-6" />
        <Skeleton className="h-64 w-full" />
      </PageWrapper>
    );
  }
  if (error) {
    return (
      <PageWrapper>
        <ErrorState
          title="Couldn't load this stream"
          message={error.message}
          onRetry={() => { void refetch(); }}
        />
      </PageWrapper>
    );
  }
  if (!data) return <PageWrapper><EmptyState title="Stream not found" /></PageWrapper>;

  const beginEdit = () => {
    setName(data.name);
    setCapacity(data.capacity?.toString() ?? '');
    setTeacherId(data.class_teacher_id);
    setEditing(true);
  };

  return (
    <PageWrapper>
      <PageHeader
        title={data.name}
        subtitle={`${data.year_name} · ${data.grade_name}`}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Academic', to: '/academic' },
          { label: 'Streams', to: '/academic/streams' },
          { label: data.name },
        ]}
        actions={
          <>
            <Can permission="academic.stream.manage">
              <Button variant="secondary" size="md" onClick={beginEdit}>
                <Pencil size={16} weight="bold" />
                Edit
              </Button>
            </Can>
            <Can permission="academic.stream.manage">
              <Button
                variant="secondary"
                size="md"
                onClick={() =>
                  setActive.mutate(
                    { streamId: data.id, isActive: !data.is_active },
                    {
                      onSuccess: () => {
                        toast.success(data.is_active ? 'Deactivated' : 'Reactivated', data.name);
                        refetch();
                      },
                    },
                  )
                }
              >
                {data.is_active ? 'Deactivate' : 'Reactivate'}
              </Button>
            </Can>
          </>
        }
      />

      <DetailLayout
        main={
          <>
            <section className="bg-paper-raised border border-line rounded-md p-5">
              <h2 className="text-h4 font-display text-ink mb-4">Overview</h2>
              <dl className="grid grid-cols-2 gap-y-3 text-small">
                <dt className="text-caption text-ink-muted">Class teacher</dt>
                <dd className="text-ink">{data.class_teacher_name ?? '— not assigned —'}</dd>
                <dt className="text-caption text-ink-muted">Capacity</dt>
                <dd className="tabular-nums text-ink">{data.capacity ?? '—'}</dd>
                <dt className="text-caption text-ink-muted">Grade</dt>
                <dd className="text-ink">{data.grade_name}</dd>
                <dt className="text-caption text-ink-muted">Year</dt>
                <dd>
                  <Link to={`/academic/years/${data.year_id}`} className="text-petrol hover:underline">
                    {data.year_name}
                  </Link>
                </dd>
              </dl>
            </section>

            <DetailSlots entity="stream" entityId={data.id} entityData={data} />
          </>
        }
        sidebar={
          <section className="bg-paper-raised border border-line rounded-md p-4">
            <dl className="flex flex-col gap-3 text-small">
              <div className="flex items-center justify-between">
                <dt className="text-caption text-ink-muted">Status</dt>
                <dd>
                  <StampBadge tone={data.is_active ? 'success' : 'draft'}>
                    {data.is_active ? 'active' : 'inactive'}
                  </StampBadge>
                </dd>
              </div>
              <Separator />
              <div>
                <dt className="text-caption text-ink-muted">Stream ID</dt>
                <dd className="font-mono text-caption text-ink truncate mt-1">{data.id}</dd>
              </div>
            </dl>
            <RuledRule className="my-3" />
            <div className="text-caption text-ink-muted">
              <div>Created</div>
              <div className="text-ink">{new Date(data.created_at).toLocaleDateString()}</div>
            </div>
          </section>
        }
      />

      <FormDrawer
        open={editing}
        onClose={() => setEditing(false)}
        title="Edit stream"
        footer={
          <>
            <Button type="button" variant="secondary" size="md" onClick={() => setEditing(false)}>Cancel</Button>
            <Button
              type="submit"
              form="edit-stream-form"
              variant="primary"
              size="md"
              loading={update.isPending}
            >
              Save
            </Button>
          </>
        }
      >
        <form
          id="edit-stream-form"
          className="flex flex-col gap-4"
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            update.mutate(
              {
                streamId: data.id,
                patch: {
                  name,
                  capacity: capacity ? Number(capacity) : null,
                  class_teacher_id: teacherId,
                },
              },
              {
                onSuccess: () => {
                  toast.success('Stream updated', name);
                  setEditing(false);
                  refetch();
                },
                onError: (err) => toast.error('Update failed', err.message),
              },
            );
          }}
        >
          <Field label="Name" required>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label="Capacity" hint="Optional; enter a whole number.">
            <Input
              type="number"
              min={1}
              step={1}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
            />
          </Field>
          <ClassTeacherPicker value={teacherId} onChange={setTeacherId} />
        </form>
      </FormDrawer>
    </PageWrapper>
  );
}