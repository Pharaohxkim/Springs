import { useNavigate } from 'react-router-dom';
import { PageHeader, useToast } from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useCreateStudent } from '../hooks';
import { StudentForm } from '../components/StudentForm';

export default function StudentNewPage() {
  const nav = useNavigate();
  const toast = useToast();
  const create = useCreateStudent();

  return (
    <PageWrapper>
      <PageHeader
        title="New student"
        subtitle="Register a student record. The admission number is assigned automatically."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'People', to: '/people' },
          { label: 'Students', to: '/people/students' },
          { label: 'New' },
        ]}
      />

      <StudentForm
        mode="create"
        onCancel={() => nav('/people/students')}
        onSubmitCreate={async (payload) => {
          const id = await create.mutateAsync(payload);
          toast.success('Student created', payload.first_name + ' ' + payload.last_name);
          nav(`/people/students/${id}`);
        }}
      />
    </PageWrapper>
  );
}