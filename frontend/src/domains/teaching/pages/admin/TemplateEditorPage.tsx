import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Pencil, Star } from '@phosphor-icons/react';
import {
  PageHeader, Button, StampBadge, Skeleton, EmptyState, useToast,
} from '@/foundation/design';
import { Can, useCan } from '@/foundation/permissions';
import { PageWrapper } from '@/domains/_shared/ui';
import { useTimetableTemplate, useSetDefaultTemplate, useTimetableTemplates } from '../../hooks';
import { TemplatePeriodsEditor } from '../../components/timetable/TemplatePeriodsEditor';
import { TemplateFormDrawer } from '../../components/timetable/TemplateFormDrawer';

export default function TemplateEditorPage() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const toast = useToast();
  const { allowed: canAmend } = useCan('teaching.timetable.amend');
  const { data, isLoading, error } = useTimetableTemplate(id);
  const templates = useTimetableTemplates();
  const setDefault = useSetDefaultTemplate();
  const [editOpen, setEditOpen] = useState(false);

  if (isLoading) {
    return (
      <PageWrapper>
        <Skeleton className="h-8 w-64 mb-6" />
        <Skeleton className="h-64 w-full" />
      </PageWrapper>
    );
  }
  if (error || !data) {
    return (
      <PageWrapper>
        <EmptyState
          title="Template not found"
          action={<Button variant="secondary" onClick={() => nav('/teaching/timetable/templates')}>Back</Button>}
        />
      </PageWrapper>
    );
  }

  const isCurrentlyDefault =
    (templates.data ?? []).find((t) => t.id === data.id)?.is_default ?? false;

  return (
    <PageWrapper size="full">
      <PageHeader
        title={data.name}
        subtitle={data.description ?? 'Timetable template'}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Teaching' },
          { label: 'Timetable', to: '/teaching/timetable' },
          { label: 'Templates', to: '/teaching/timetable/templates' },
          { label: data.name },
        ]}
        actions={
          <>
            <Link to="/teaching/timetable/templates">
              <Button variant="ghost" size="md">Back</Button>
            </Link>
            <Can permission="teaching.timetable.amend">
              {!isCurrentlyDefault ? (
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() =>
                    setDefault.mutate(data.id, {
                      onSuccess: () => toast.success('Set as default template'),
                    })
                  }
                >
                  <Star size={14} weight="bold" />
                  Set as default
                </Button>
              ) : (
                <StampBadge tone="neutral">default</StampBadge>
              )}
            </Can>
            <Can permission="teaching.timetable.amend">
              <Button variant="primary" size="md" onClick={() => setEditOpen(true)}>
                <Pencil size={14} weight="bold" />
                Edit details
              </Button>
            </Can>
          </>
        }
      />

      <TemplatePeriodsEditor template={data} readonly={!canAmend} />

      <TemplateFormDrawer
        open={canAmend && editOpen}
        onClose={() => setEditOpen(false)}
        existing={data}
      />
    </PageWrapper>
  );
}