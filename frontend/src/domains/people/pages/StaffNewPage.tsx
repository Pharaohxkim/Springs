import { useNavigate } from 'react-router-dom';
import { PageHeader, useToast } from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useCreateStaff } from '../hooks';
import { StaffForm } from '../components/StaffForm';

export default function StaffNewPage() {
  const nav = useNavigate();
  const toast = useToast();
  const create = useCreateStaff();

  return (
    <PageWrapper>
      <PageHeader
        title="New staff record"
        subtitle="Employment details for an existing user. Employee number is assigned automatically."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'People', to: '/people' },
          { label: 'Staff', to: '/people/staff' },
          { label: 'New' },
        ]}
      />

      <StaffForm
        mode="create"
        onCancel={() => nav('/people/staff')}
        onSubmitCreate={async (payload) => {
          const id = await create.mutateAsync(payload);
          toast.success('Staff record created', payload.full_name);
          nav(`/people/staff/${id}`);
        }}
      />
    </PageWrapper>
  );
}