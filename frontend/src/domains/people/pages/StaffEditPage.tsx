import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader, Skeleton, EmptyState, Button, useToast } from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useStaff, useUpdateStaff } from '../hooks';
import { StaffForm } from '../components/StaffForm';

export default function StaffEditPage() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const toast = useToast();
  const { data, isLoading } = useStaff(id);
  const update = useUpdateStaff();

  if (isLoading) {
    return (
      <PageWrapper>
        <Skeleton className="h-8 w-64 mb-6" />
        <Skeleton className="h-96 w-full" />
      </PageWrapper>
    );
  }
  if (!data) {
    return (
      <PageWrapper>
        <EmptyState
          title="Staff record not found"
          action={<Button variant="secondary" onClick={() => nav('/people/staff')}>Back</Button>}
        />
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <PageHeader
        title="Edit staff record"
        subtitle={data.full_name}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'People', to: '/people' },
          { label: 'Staff', to: '/people/staff' },
          { label: data.full_name, to: `/people/staff/${data.id}` },
          { label: 'Edit' },
        ]}
      />

      <StaffForm
        mode="edit"
        initial={data}
        onCancel={() => nav(`/people/staff/${data.id}`)}
        onSubmitEdit={async (patch) => {
          await update.mutateAsync({ staffId: data.id, patch });
          toast.success('Saved', data.full_name);
          nav(`/people/staff/${data.id}`);
        }}
      />
    </PageWrapper>
  );
}