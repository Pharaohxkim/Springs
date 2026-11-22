import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader, Skeleton, EmptyState, Button, useToast } from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useStudent, useUpdateStudent } from '../hooks';
import { StudentForm } from '../components/StudentForm';

export default function StudentEditPage() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const toast = useToast();
  const { data, isLoading } = useStudent(id);
  const update = useUpdateStudent();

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
          title="Student not found"
          action={<Button variant="secondary" onClick={() => nav('/people/students')}>Back to students</Button>}
        />
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <PageHeader
        title="Edit student"
        subtitle={data.full_name}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'People', to: '/people' },
          { label: 'Students', to: '/people/students' },
          { label: data.full_name, to: `/people/students/${data.id}` },
          { label: 'Edit' },
        ]}
      />

      <StudentForm
        mode="edit"
        initial={data}
        studentId={data.id}
        onCancel={() => nav(`/people/students/${data.id}`)}
        onSubmitEdit={async (patch) => {
          await update.mutateAsync({ studentId: data.id, patch });
          toast.success('Saved', data.full_name);
          nav(`/people/students/${data.id}`);
        }}
      />
    </PageWrapper>
  );
}