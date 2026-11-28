import { useNavigate } from 'react-router-dom';
import { PageHeader, useToast } from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useCreateGuardian } from '../hooks';
import { GuardianForm } from '../components/GuardianForm';

export default function GuardianNewPage() {
  const nav = useNavigate();
  const toast = useToast();
  const create = useCreateGuardian();

  return (
    <PageWrapper>
      <PageHeader
        title="New guardian"
        subtitle="Create a guardian record. Link them to a student afterwards."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'People', to: '/people' },
          { label: 'Guardians', to: '/people/guardians' },
          { label: 'New' },
        ]}
      />

      <GuardianForm
        mode="create"
        onCancel={() => nav('/people/guardians')}
        onSubmitCreate={async (payload) => {
          const id = await create.mutateAsync(payload);
          toast.success('Guardian created', payload.full_name);
          nav(`/people/guardians/${id}`);
        }}
      />
    </PageWrapper>
  );
}