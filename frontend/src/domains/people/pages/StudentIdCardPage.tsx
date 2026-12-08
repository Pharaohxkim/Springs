import { useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Printer, ArrowLeft } from '@phosphor-icons/react';
import { PageHeader, Button, Skeleton, EmptyState } from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useStudent } from '../hooks';
import { GENDER_LABELS } from '../constants';

const PRINT_CSS = `
@media print {
  body { background: white !important; }
  body * { visibility: hidden; }
  .id-card-print-root, .id-card-print-root * { visibility: visible; }
  .id-card-print-root {
    position: absolute; left: 0; top: 0; width: 100%;
    background: white;
  }
  .id-card-print-root .grid { justify-items: center; }
  .id-card-wrapper {
    width: 85.6mm; height: 54mm;
    page-break-inside: avoid; break-inside: avoid;
  }
  .no-print { display: none !important; }
  @page { size: A4; margin: 10mm; }
}
`;

export default function StudentIdCardPage() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const { data, isLoading } = useStudent(id);

  useEffect(() => {
    const prev = document.title;
    document.title = data ? `ID Card — ${data.full_name}` : 'ID Card';
    return () => {
      document.title = prev;
    };
  }, [data]);

  const school = useMemo(
    () => ({
      name: 'Suzzie Springs Academy',
      address: 'Nairobi, Kenya',
      phone: '',
    }),
    [],
  );

  if (isLoading) {
    return (
      <PageWrapper>
        <Skeleton className="h-96 w-full max-w-xl" />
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

  const initials = `${data.first_name[0] ?? ''}${data.last_name[0] ?? ''}`.toUpperCase();

  return (
    <>
      <style>{PRINT_CSS}</style>
      <PageWrapper>
        <div className="no-print">
          <PageHeader
            title="Student ID card"
            subtitle={data.full_name}
            breadcrumb={[
              { label: 'People', to: '/people' },
              { label: 'Students', to: '/people/students' },
              { label: data.full_name, to: `/people/students/${data.id}` },
              { label: 'ID card' },
            ]}
            actions={
              <>
                <Button variant="secondary" size="md" onClick={() => nav(`/people/students/${data.id}`)}>
                  <ArrowLeft size={16} weight="bold" />
                  Back
                </Button>
                <Button variant="primary" size="md" onClick={() => window.print()}>
                  <Printer size={16} weight="bold" />
                  Print
                </Button>
              </>
            }
          />
          <p className="text-caption text-ink-muted mb-6">
            Preview below. Click Print to open your browser's print dialog. Choose "Save as PDF" or send to a card printer. Two cards per A4 sheet.
          </p>
        </div>

        <div className="id-card-print-root">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl">
            {[1, 2].map((cardIndex) => (
              <div
                key={cardIndex}
                className="id-card-wrapper relative rounded-lg overflow-hidden border border-line bg-paper-raised"
                style={{ aspectRatio: '85.6 / 54' }}
              >
                {/* Header band */}
                <div className="bg-petrol text-ink-inverse px-4 py-2.5 flex items-center justify-between">
                  <div>
                    <div className="text-caption uppercase tracking-[0.08em] opacity-80">
                      {cardIndex === 1 ? 'Student' : 'Student · Copy'}
                    </div>
                    <div className="text-small font-display font-medium leading-tight mt-0.5">
                      {school.name}
                    </div>
                  </div>
                  <div className="h-10 w-10 rounded-pill bg-ink-inverse/20 flex items-center justify-center text-small font-display font-medium">
                    SS
                  </div>
                </div>

                {/* Body */}
                <div className="px-4 py-3 flex gap-3 h-[calc(100%-3.5rem)]">
                  {/* Photo placeholder */}
                  <div className="shrink-0 w-[68px] aspect-[3/4] rounded-sm bg-paper-sunk border border-line flex items-center justify-center text-h3 font-display text-ink-muted">
                    {data.photo_url ? (
                      <img
                        src={data.photo_url}
                        alt={data.full_name}
                        className="w-full h-full object-cover rounded-sm"
                      />
                    ) : (
                      initials
                    )}
                  </div>

                  {/* Details */}
                  <div className="flex-1 min-w-0 flex flex-col">
                    <div className="text-small font-medium text-ink leading-tight truncate">
                      {data.full_name}
                    </div>
                    <div className="text-caption text-ink-muted tabular-nums mt-0.5">
                      {data.admission_number}
                    </div>

                    <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-caption flex-1">
                      <dt className="text-ink-muted">Grade</dt>
                      <dd className="text-ink truncate">
                        {data.current_stream?.grade_name ?? '—'}
                      </dd>
                      <dt className="text-ink-muted">Stream</dt>
                      <dd className="text-ink truncate">
                        {data.current_stream?.name ?? '—'}
                      </dd>
                      <dt className="text-ink-muted">DOB</dt>
                      <dd className="text-ink tabular-nums truncate">
                        {new Date(data.date_of_birth).toLocaleDateString('en-GB')}
                      </dd>
                      <dt className="text-ink-muted">Gender</dt>
                      <dd className="text-ink truncate">{GENDER_LABELS[data.gender]}</dd>
                      {data.medical_alert ? (
                        <>
                          <dt className="text-state-danger">Alert</dt>
                          <dd className="text-state-danger truncate">Medical</dd>
                        </>
                      ) : null}
                    </dl>

                    <div className="mt-1 pt-1 border-t border-line text-[9px] text-ink-muted">
                      {school.address}{school.phone ? ` · ${school.phone}` : ''}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </PageWrapper>
    </>
  );
}