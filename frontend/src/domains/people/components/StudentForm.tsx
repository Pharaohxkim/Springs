import { useEffect, useState } from 'react';
import { Button, Select, Separator, useToast } from '@/foundation/design';
import { useGrades, useStreams, useCurrentAcademicContext, useYears } from '@/domains/academic';
import { useNextAdmissionNumber } from '../hooks';
import { PhotoUpload } from './PhotoUpload';
import { GENDER_LABELS, STUDENT_STATUSES, STATUS_LABELS } from '../constants';
import type {
  CreateStudentPayload,
  StudentDetail,
  StudentGender,
  StudentStatus,
  UpdateStudentPatch,
} from '../types';

export interface StudentFormProps {
  mode: 'create' | 'edit';
  initial?: StudentDetail | null;
  studentId?: string;
  onCancel: () => void;
  onSubmitCreate?: (payload: CreateStudentPayload) => Promise<void>;
  onSubmitEdit?: (patch: UpdateStudentPatch) => Promise<void>;
}

type FormState = {
  first_name: string;
  last_name: string;
  other_names: string;
  date_of_birth: string;
  gender: StudentGender;
  nationality: string;
  religion: string;
  phone: string;
  email: string;
  address_line: string;
  address_city: string;
  address_county: string;
  postal_code: string;
  status: StudentStatus;
  enrolled_on: string;
  stream_id: string;
  grade_id: string;
  medical_notes: string;
  medical_alert: boolean;
  previous_school: string;
  photo_url: string | null;
};

function defaultState(): FormState {
  return {
    first_name: '',
    last_name: '',
    other_names: '',
    date_of_birth: '',
    gender: 'female',
    nationality: 'Kenyan',
    religion: '',
    phone: '',
    email: '',
    address_line: '',
    address_city: '',
    address_county: '',
    postal_code: '',
    status: 'active',
    enrolled_on: new Date().toISOString().slice(0, 10),
    stream_id: '',
    grade_id: '',
    medical_notes: '',
    medical_alert: false,
    previous_school: '',
    photo_url: null,
  };
}

function stateFromDetail(s: StudentDetail): FormState {
  return {
    first_name: s.first_name,
    last_name: s.last_name,
    other_names: s.other_names ?? '',
    date_of_birth: s.date_of_birth,
    gender: s.gender,
    nationality: s.nationality ?? '',
    religion: s.religion ?? '',
    phone: s.phone ?? '',
    email: s.email ?? '',
    address_line: s.address.line ?? '',
    address_city: s.address.city ?? '',
    address_county: s.address.county ?? '',
    postal_code: s.address.postal_code ?? '',
    status: s.status,
    enrolled_on: s.enrolled_on,
    stream_id: s.current_stream?.id ?? '',
    grade_id: s.current_stream?.grade_id ?? '',
    medical_notes: s.medical_notes ?? '',
    medical_alert: s.medical_alert,
    previous_school: s.previous_school ?? '',
    photo_url: s.photo_url,
  };
}

export function StudentForm({
  mode,
  initial,
  studentId,
  onCancel,
  onSubmitCreate,
  onSubmitEdit,
}: StudentFormProps) {
  const toast = useToast();
  const current = useCurrentAcademicContext();
  const years = useYears();
  const grades = useGrades();

  const [state, setState] = useState<FormState>(() =>
    initial ? stateFromDetail(initial) : defaultState(),
  );
  const [submitting, setSubmitting] = useState(false);

  const nextAdmission = useNextAdmissionNumber(mode === 'create');

  const yearId = current.year?.id ?? years.data?.[0]?.id ?? '';
  const streams = useStreams({
    year_id: yearId || null,
    grade_id: state.grade_id || null,
    active: true,
  });

  useEffect(() => {
    if (initial) setState(stateFromDetail(initial));
  }, [initial?.id]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) =>
    setState((s) => ({ ...s, [k]: v }));

  const buildPayload = (): CreateStudentPayload => ({
    first_name: state.first_name.trim(),
    last_name: state.last_name.trim(),
    other_names: state.other_names.trim() || undefined,
    date_of_birth: state.date_of_birth,
    gender: state.gender,
    nationality: state.nationality.trim() || undefined,
    religion: state.religion.trim() || undefined,
    phone: state.phone.trim() || undefined,
    email: state.email.trim() || undefined,
    address_line: state.address_line.trim() || undefined,
    address_city: state.address_city.trim() || undefined,
    address_county: state.address_county.trim() || undefined,
    postal_code: state.postal_code.trim() || undefined,
    status: state.status,
    enrolled_on: state.enrolled_on,
    stream_id: state.stream_id || undefined,
    medical_notes: state.medical_notes.trim() || undefined,
    medical_alert: state.medical_alert,
    previous_school: state.previous_school.trim() || undefined,
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!state.first_name.trim() || !state.last_name.trim()) {
      toast.error('Names required', 'First and last name are required.');
      return;
    }
    if (!state.date_of_birth) {
      toast.error('Date of birth required');
      return;
    }
    setSubmitting(true);
    try {
      if (mode === 'create') {
        await onSubmitCreate?.(buildPayload());
      } else {
        await onSubmitEdit?.(buildPayload() as UpdateStudentPatch);
      }
    } catch (err) {
      toast.error('Save failed', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <div className="grid grid-cols-1 lg:grid-cols-[200px_1fr] gap-6">
        <div>
          <PhotoUpload
            studentId={studentId}
            currentUrl={state.photo_url}
            name={`${state.first_name} ${state.last_name}`.trim() || 'New student'}
            seed={studentId ?? 'new'}
            onChange={(path) => set('photo_url', path)}
            disabled={mode === 'create'}
          />
        </div>

        <div className="flex flex-col gap-6">
          <section className="bg-paper-raised border border-line rounded-md p-5 flex flex-col gap-4">
            <h2 className="text-h4 font-display text-ink">Personal</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  First name *
                </label>
                <input
                  required
                  value={state.first_name}
                  onChange={(e) => set('first_name', e.target.value)}
                  className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
                />
              </div>
              <div>
                <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Last name *
                </label>
                <input
                  required
                  value={state.last_name}
                  onChange={(e) => set('last_name', e.target.value)}
                  className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
                />
              </div>
            </div>

            <div>
              <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                Other names
              </label>
              <input
                value={state.other_names}
                onChange={(e) => set('other_names', e.target.value)}
                className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Date of birth *
                </label>
                <input
                  required
                  type="date"
                  value={state.date_of_birth}
                  onChange={(e) => set('date_of_birth', e.target.value)}
                  className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
                />
              </div>
              <div>
                <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Gender *
                </label>
                <Select
                  value={state.gender}
                  onValueChange={(v) => set('gender', v as StudentGender)}
                  options={[
                    { value: 'female', label: GENDER_LABELS.female },
                    { value: 'male', label: GENDER_LABELS.male },
                    { value: 'other', label: GENDER_LABELS.other },
                    { value: 'unspecified', label: GENDER_LABELS.unspecified },
                  ]}
                />
              </div>
              <div>
                <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Nationality
                </label>
                <input
                  value={state.nationality}
                  onChange={(e) => set('nationality', e.target.value)}
                  className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
                />
              </div>
            </div>

            <div>
              <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                Religion
              </label>
              <input
                value={state.religion}
                onChange={(e) => set('religion', e.target.value)}
                className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
              />
            </div>
          </section>

          <section className="bg-paper-raised border border-line rounded-md p-5 flex flex-col gap-4">
            <h2 className="text-h4 font-display text-ink">Contact</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Phone
                </label>
                <input
                  value={state.phone}
                  onChange={(e) => set('phone', e.target.value)}
                  className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
                />
              </div>
              <div>
                <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Email
                </label>
                <input
                  type="email"
                  value={state.email}
                  onChange={(e) => set('email', e.target.value)}
                  className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
                />
              </div>
            </div>

            <div>
              <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                Address
              </label>
              <input
                value={state.address_line}
                onChange={(e) => set('address_line', e.target.value)}
                className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  City
                </label>
                <input
                  value={state.address_city}
                  onChange={(e) => set('address_city', e.target.value)}
                  className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
                />
              </div>
              <div>
                <label className="text-micro tracking-[0.08em] uppercase text-ink-muted font-medium block mb-1.5">
                  County
                </label>
                <input
                  value={state.address_county}
                  onChange={(e) => set('address_county', e.target.value)}
                  className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
                />
              </div>
              <div>
                <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Postal code
                </label>
                <input
                  value={state.postal_code}
                  onChange={(e) => set('postal_code', e.target.value)}
                  className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
                />
              </div>
            </div>
          </section>

          <section className="bg-paper-raised border border-line rounded-md p-5 flex flex-col gap-4">
            <h2 className="text-h4 font-display text-ink">Enrolment</h2>

            {mode === 'create' ? (
              <div>
                <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Admission number
                </label>
                <div className="h-10 w-full rounded-md border border-line bg-paper-sunk px-3 flex items-center text-small text-ink-muted font-mono">
                  {nextAdmission.data
                    ? `Auto-assigned · next is ${nextAdmission.data}`
                    : 'Auto-assigned on save'}
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Grade
                </label>
                <Select
                  value={state.grade_id}
                  onValueChange={(v) => {
                    set('grade_id', v);
                    set('stream_id', '');
                  }}
                  options={[
                    { value: '', label: 'Not assigned' },
                    ...(grades.data ?? []).filter((g) => g.is_active).map((g) => ({
                      value: g.id,
                      label: g.name,
                    })),
                  ]}
                />
              </div>
              <div>
                <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Stream
                </label>
                <Select
                  value={state.stream_id}
                  onValueChange={(v) => set('stream_id', v)}
                  options={[
                    { value: '', label: 'Not assigned' },
                    ...(streams.data ?? []).map((s) => ({
                      value: s.id,
                      label: s.name,
                    })),
                  ]}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Enrolled on
                </label>
                <input
                  type="date"
                  value={state.enrolled_on}
                  onChange={(e) => set('enrolled_on', e.target.value)}
                  className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
                />
              </div>
              <div>
                <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Status
                </label>
                <Select
                  value={state.status}
                  onValueChange={(v) => set('status', v as StudentStatus)}
                  options={STUDENT_STATUSES.map((s) => ({
                    value: s,
                    label: STATUS_LABELS[s],
                  }))}
                />
              </div>
            </div>

            <Separator />

            <div>
              <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                Previous school (if transfer-in)
              </label>
              <input
                value={state.previous_school}
                onChange={(e) => set('previous_school', e.target.value)}
                className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
              />
            </div>
          </section>

          <section className="bg-paper-raised border border-line rounded-md p-5 flex flex-col gap-4">
            <h2 className="text-h4 font-display text-ink">Medical</h2>
            <p className="text-caption text-ink-muted">
              Notes are visible to staff with <span className="font-mono">people.student.medical.read</span>. The alert badge is visible to anyone with student read access.
            </p>

            <div>
              <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                Notes (allergies, conditions)
              </label>
              <textarea
                value={state.medical_notes}
                onChange={(e) => set('medical_notes', e.target.value)}
                rows={3}
                className="w-full rounded-md border border-line-input bg-paper-raised px-3 py-2 text-small text-ink"
              />
            </div>

            <label className="flex items-center gap-2 text-small text-ink">
              <input
                type="checkbox"
                checked={state.medical_alert}
                onChange={(e) => set('medical_alert', e.target.checked)}
              />
              Show medical alert badge to all staff
            </label>
          </section>
        </div>
      </div>

      <div className="sticky bottom-0 lg:static bg-paper border-t border-line lg:border-0 pt-3 lg:pt-0 mt-2 flex flex-wrap items-center justify-end gap-2">
        <Button variant="secondary" size="md" type="button" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="primary" size="md" type="submit" loading={submitting}>
          {mode === 'create' ? 'Create student' : 'Save changes'}
        </Button>
      </div>
    </form>
  );
}