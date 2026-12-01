import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader, Skeleton, EmptyState, ErrorState, Button, useToast } from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useGuardian, useUpdateGuardian } from '../hooks';
import { GuardianForm } from '../components/GuardianForm';

export default function GuardianEditPage() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const toast = useToast();
  const { data, isLoading, error, refetch } = useGuardian(id);
  const update = useUpdateGuardian();

  if (isLoading) {
    return (
      <PageWrapper>
        <Skeleton className="h-8 w-64 mb-6" />
        <Skeleton className="h-96 w-full" />
      </PageWrapper>
    );
  }
  if (error && !data) {
    return (
      <PageWrapper>
        <ErrorState
          title="Couldn't load guardian"
          message={error.message || 'Check your connection and try again.'}
          onRetry={() => {
            void refetch();
          }}
        />
      </PageWrapper>
    );
  }
  if (!data) {
    return (
      <PageWrapper>
        <EmptyState
          title="Guardian not found"
          action={<Button variant="secondary" onClick={() => nav('/people/guardians')}>Back</Button>}
        />
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <PageHeader
        title="Edit guardian"
        subtitle={data.full_name}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'People', to: '/people' },
          { label: 'Guardians', to: '/people/guardians' },
          { label: data.full_name, to: `/people/guardians/${data.id}` },
          { label: 'Edit' },
        ]}
      />

      <GuardianForm
        mode="edit"
        initial={data}
        onCancel={() => nav(`/people/guardians/${data.id}`)}
        onSubmitEdit={async (patch) => {
          await update.mutateAsync({ guardianId: data.id, patch });
          toast.success('Saved', data.full_name);
          nav(`/people/guardians/${data.id}`);
        }}
      />
    </PageWrapper>
  );
}