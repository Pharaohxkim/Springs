import { useEffect, useState } from 'react';
import { PageHeader, Button, EmptyState, Field, Input, Skeleton, ErrorState, useToast } from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { PageWrapper } from '@/domains/_shared/ui';
import { useSchoolProfile, useUpdateSchoolProfile } from '../hooks';
import type { SchoolProfile } from '../types';

export default function SchoolProfilePage() {
  const { data, isLoading, error, refetch } = useSchoolProfile();
  const update = useUpdateSchoolProfile();
  const toast = useToast();
  const [form, setForm] = useState<Partial<SchoolProfile>>({});

  useEffect(() => { if (data) setForm(data); }, [data]);

  if (isLoading) {
    return (
      <PageWrapper size="narrow">
        <Skeleton className="h-8 w-64 mb-8" />
        <Skeleton className="h-96 w-full" />
      </PageWrapper>
    );
  }
  if (error) {
    return (
      <PageWrapper size="narrow">
        <ErrorState
          title="Couldn't load the school profile"
          message={error.message}
          onRetry={() => { void refetch(); }}
        />
      </PageWrapper>
    );
  }
  if (!data) {
    return (
      <PageWrapper size="narrow">
        <EmptyState
          title="School profile unavailable"
          description="Retry the request or contact an administrator if this continues."
          action={
            <Button variant="secondary" size="md" onClick={() => { void refetch(); }}>
              Try again
            </Button>
          }
        />
      </PageWrapper>
    );
  }

  const set = <K extends keyof SchoolProfile>(k: K, v: SchoolProfile[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const field = (
    label: string,
    key: keyof SchoolProfile,
    type: 'text' | 'number' | 'email' = 'text',
  ) => (
    <Field label={label}>
      <Input
        type={type}
        value={(form[key] as string | number | undefined) ?? ''}
        onChange={(e) =>
          set(key, (type === 'number' ? Number(e.target.value) : e.target.value) as never)
        }
      />
    </Field>
  );

  return (
    <PageWrapper size="narrow">
      <PageHeader
        title="School profile"
        subtitle="Identity, contact, and defaults for every branded document."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Settings' },
          { label: 'School profile' },
        ]}
        actions={
          <Can permission="identity.school_profile.manage">
            <Button
              variant="primary"
              size="md"
              loading={update.isPending}
              onClick={() =>
                update.mutate(form, {
                  onSuccess: () => toast.success('Saved', 'School profile updated.'),
                  onError: (err) => toast.error('Save failed', (err as Error).message),
                })
              }
            >
              Save changes
            </Button>
          </Can>
        }
      />

      <section className="bg-paper-raised border border-line rounded-md p-6 flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {field('Name', 'name')}
          {field('Short name', 'short_name')}
        </div>
        {field('Motto', 'motto')}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {field('Head teacher', 'head_teacher_name')}
          {field('Established year', 'established_year', 'number')}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {field('Email', 'email', 'email')}
          {field('Phone', 'phone')}
        </div>
        {field('Address', 'address')}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {field('Currency', 'currency')}
          {field('Timezone', 'timezone')}
        </div>
      </section>
    </PageWrapper>
  );
}