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
        subtitle="Complete the required details to register a student. The admission number is assigned when saved."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'People', to: '/people' },
          { label: 'Students', to: '/people/students' },
          { label: 'New' },
        ]}
      />

      <StudentForm
        mode="create"
        onCancel={() => {
          nav('/people/students');
        }}
        onSubmitCreate={async (payload) => {
          const id = await create.mutateAsync(payload);
          toast.success(
            'Student created',
            'Next, link a guardian or add a photo from the student profile.',
          );
          nav(`/people/students/${id}`);
        }}
      />
    </PageWrapper>
  );
}