import { useEffect, useState } from 'react';
import { Button, Select, Separator, useToast, Skeleton } from '@/foundation/design';
import {
  useNextEmployeeNumber,
  useCreateStaff,
  useUpdateStaff,
  useUnrecordedStaffUsers,
} from '../hooks';
import { EMPLOYMENT_TYPES, EMPLOYMENT_TYPE_LABELS, GENDER_LABELS } from '../constants';
import type {
  CreateStaffPayload,
  EmploymentType,
  StaffDetail,
  StudentGender,
  UpdateStaffPatch,
} from '../types';
import { useDebounced } from '@/domains/_shared/ui';

type FormState = {
  profile_id: string;
  employee_number: string;
  full_name: string;
  position: string;
  department: string;
  employment_type: EmploymentType;
  tsc_number: string;
  national_id: string;
  kra_pin: string;
  nssf_number: string;
  nhif_number: string;
  date_of_birth: string;
  gender: StudentGender | '';
  phone: string;
  email: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  qualifications: string;
  date_hired: string;
  notes: string;
};

function defaultState(): FormState {
  return {
    profile_id: '',
    employee_number: '',
    full_name: '',
    position: '',
    department: '',
    employment_type: 'permanent',
    tsc_number: '',
    national_id: '',
    kra_pin: '',
    nssf_number: '',
    nhif_number: '',
    date_of_birth: '',
    gender: '',
    phone: '',
    email: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    qualifications: '',
    date_hired: new Date().toISOString().slice(0, 10),
    notes: '',
  };
}

function fromDetail(s: StaffDetail): FormState {
  return {
    profile_id: s.profile_id ?? '',
    employee_number: s.employee_number ?? '',
    full_name: s.full_name,
    position: s.position,
    department: s.department ?? '',
    employment_type: s.employment_type,
    tsc_number: s.tsc_number ?? '',
    national_id: s.national_id ?? '',
    kra_pin: s.kra_pin ?? '',
    nssf_number: s.nssf_number ?? '',
    nhif_number: s.nhif_number ?? '',
    date_of_birth: s.date_of_birth ?? '',
    gender: s.gender ?? '',
    phone: s.phone ?? '',
    email: s.email ?? '',
    emergency_contact_name: s.emergency_contact_name ?? '',
    emergency_contact_phone: s.emergency_contact_phone ?? '',
    qualifications: s.qualifications ?? '',
    date_hired: s.date_hired,
    notes: s.notes ?? '',
  };
}

export interface StaffFormProps {
  mode: 'create' | 'edit';
  initial?: StaffDetail | null;
  onCancel: () => void;
  onSubmitCreate?: (payload: CreateStaffPayload) => Promise<void>;
  onSubmitEdit?: (patch: UpdateStaffPatch) => Promise<void>;
}

export function StaffForm({
  mode,
  initial,
  onCancel,
  onSubmitCreate,
  onSubmitEdit,
}: StaffFormProps) {
  const toast = useToast();
  const [state, setState] = useState<FormState>(() =>
    initial ? fromDetail(initial) : defaultState(),
  );
  const [submitting, setSubmitting] = useState(false);

  const nextEmployee = useNextEmployeeNumber(mode === 'create');

  // User picker for create mode
  const [userSearch, setUserSearch] = useState('');
  const debouncedSearch = useDebounced(userSearch, 200);
  const unrecorded = useUnrecordedStaffUsers(debouncedSearch, mode === 'create');

  useEffect(() => {
    if (initial) setState(fromDetail(initial));
  }, [initial?.id]);

  // Pre-fill from picked user
  const onPickUser = (profileId: string) => {
    const u = (unrecorded.data ?? []).find((x) => x.profile_id === profileId);
    if (!u) return;
    setState((s) => ({
      ...s,
      profile_id: u.profile_id,
      full_name: u.full_name,
      email: u.email,
    }));
  };

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) =>
    setState((s) => ({ ...s, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'create' && !state.profile_id) {
      toast.error('Pick a user', 'Choose an existing user from the list.');
      return;
    }
    if (!state.full_name.trim() || !state.position.trim()) {
      toast.error('Required fields', 'Name and position are required.');
      return;
    }
    if (!state.date_hired) {
      toast.error('Date hired required');
      return;
    }
    setSubmitting(true);
    try {
      const base: CreateStaffPayload = {
        profile_id: state.profile_id,
        full_name: state.full_name.trim(),
        position: state.position.trim(),
        department: state.department.trim() || null,
        employment_type: state.employment_type,
        tsc_number: state.tsc_number.trim() || null,
        national_id: state.national_id.trim() || null,
        kra_pin: state.kra_pin.trim() || null,
        nssf_number: state.nssf_number.trim() || null,
        nhif_number: state.nhif_number.trim() || null,
        date_of_birth: state.date_of_birth || null,
        gender: (state.gender as StudentGender) || null,
        phone: state.phone.trim() || null,
        email: state.email.trim() || null,
        emergency_contact_name: state.emergency_contact_name.trim() || null,
        emergency_contact_phone: state.emergency_contact_phone.trim() || null,
        qualifications: state.qualifications.trim() || null,
        date_hired: state.date_hired,
        notes: state.notes.trim() || null,
      };
      if (mode === 'create') {
        await onSubmitCreate?.(base);
      } else {
        const { profile_id: _ignore, ...patch } = base;
        await onSubmitEdit?.(patch);
      }
    } catch (err) {
      toast.error('Save failed', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      {mode === 'create' ? (
        <section className="bg-paper-raised border border-line rounded-md p-5">
          <h2 className="text-h4 font-display text-ink mb-3">Select user</h2>
          <p className="text-caption text-ink-muted mb-3">
            Staff records link to an existing login. Users with a guardian or student role are
            hidden. Not here yet?{' '}
            <a href="/identity/users/invite" className="text-petrol hover:underline">
              Invite them first
            </a>
            .
          </p>

          <input
            type="text"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder="Search unrecorded staff…"
            className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink mb-3"
          />

          {unrecorded.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : (unrecorded.data ?? []).length === 0 ? (
            <p className="text-small text-ink-muted">
              No unrecorded staff-shaped users match. Try clearing the search, or invite a new user
              first.
            </p>
          ) : (
            <ul className="flex flex-col gap-1 max-h-56 overflow-y-auto">
              {(unrecorded.data ?? []).map((u) => {
                const selected = state.profile_id === u.profile_id;
                return (
                  <li key={u.profile_id}>
                    <button
                      type="button"
                      onClick={() => onPickUser(u.profile_id)}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-left transition-colors duration-fast press ${
                        selected
                          ? 'bg-petrol/10 border border-petrol/40'
                          : 'border border-line hover:bg-paper-sunk'
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="text-small font-medium text-ink truncate">
                          {u.full_name}
                        </div>
                        <div className="text-caption text-ink-muted truncate">
                          {u.email}
                          {u.roles.length > 0
                            ? ` · ${u.roles.map((r) => r.role_name).join(', ')}`
                            : ''}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}

      <section className="bg-paper-raised border border-line rounded-md p-5 flex flex-col gap-4">
        <h2 className="text-h4 font-display text-ink">Employment</h2>

        {mode === 'create' ? (
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Employee number
            </label>
            <div className="h-10 w-full rounded-md border border-line bg-paper-sunk px-3 flex items-center text-small text-ink-muted font-mono">
              {nextEmployee.data
                ? `Auto-assigned · next is ${nextEmployee.data}`
                : 'Auto-assigned on save'}
            </div>
          </div>
        ) : (
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Employee number
            </label>
            <div className="h-10 w-full rounded-md border border-line bg-paper-sunk px-3 flex items-center text-small text-ink-muted font-mono">
              {state.employee_number}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Full name *
            </label>
            <input
              required
              value={state.full_name}
              onChange={(e) => set('full_name', e.target.value)}
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
            />
          </div>
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Position *
            </label>
            <input
              required
              value={state.position}
              onChange={(e) => set('position', e.target.value)}
              placeholder="Teacher, Librarian, Driver…"
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Department
            </label>
            <input
              value={state.department}
              onChange={(e) => set('department', e.target.value)}
              placeholder="Teaching, Library, Administration…"
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
            />
          </div>
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Employment type *
            </label>
            <Select
              value={state.employment_type}
              onValueChange={(v) => set('employment_type', v as EmploymentType)}
              options={EMPLOYMENT_TYPES.map((t) => ({
                value: t,
                label: EMPLOYMENT_TYPE_LABELS[t],
              }))}
            />
          </div>
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Date hired *
            </label>
            <input
              required
              type="date"
              value={state.date_hired}
              onChange={(e) => set('date_hired', e.target.value)}
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
            />
          </div>
        </div>
      </section>

      <section className="bg-paper-raised border border-line rounded-md p-5 flex flex-col gap-4">
        <h2 className="text-h4 font-display text-ink">Statutory & identification</h2>
        <p className="text-caption text-ink-muted">
          Kenya-specific identifiers. All optional; fill as available.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              TSC number
            </label>
            <input
              value={state.tsc_number}
              onChange={(e) => set('tsc_number', e.target.value)}
              placeholder="TSC/2022/12345"
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink font-mono"
            />
          </div>
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              National ID
            </label>
            <input
              value={state.national_id}
              onChange={(e) => set('national_id', e.target.value)}
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink font-mono"
            />
          </div>
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              KRA PIN
            </label>
            <input
              value={state.kra_pin}
              onChange={(e) => set('kra_pin', e.target.value)}
              placeholder="A123456789Z"
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink font-mono"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              NSSF number
            </label>
            <input
              value={state.nssf_number}
              onChange={(e) => set('nssf_number', e.target.value)}
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink font-mono"
            />
          </div>
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              NHIF number
            </label>
            <input
              value={state.nhif_number}
              onChange={(e) => set('nhif_number', e.target.value)}
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink font-mono"
            />
          </div>
        </div>
      </section>

      <section className="bg-paper-raised border border-line rounded-md p-5 flex flex-col gap-4">
        <h2 className="text-h4 font-display text-ink">Personal & contact</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Date of birth
            </label>
            <input
              type="date"
              value={state.date_of_birth}
              onChange={(e) => set('date_of_birth', e.target.value)}
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
            />
          </div>
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Gender
            </label>
            <Select
              value={state.gender}
              onValueChange={(v) => set('gender', v as StudentGender | '')}
              options={[
                { value: '', label: '—' },
                { value: 'female', label: GENDER_LABELS.female },
                { value: 'male', label: GENDER_LABELS.male },
                { value: 'other', label: GENDER_LABELS.other },
                { value: 'unspecified', label: GENDER_LABELS.unspecified },
              ]}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Phone
            </label>
            <input
              value={state.phone}
              onChange={(e) => set('phone', e.target.value)}
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink tabular-nums"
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Emergency contact name
            </label>
            <input
              value={state.emergency_contact_name}
              onChange={(e) => set('emergency_contact_name', e.target.value)}
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
            />
          </div>
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Emergency contact phone
            </label>
            <input
              value={state.emergency_contact_phone}
              onChange={(e) => set('emergency_contact_phone', e.target.value)}
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink tabular-nums"
            />
          </div>
        </div>
      </section>

      <section className="bg-paper-raised border border-line rounded-md p-5 flex flex-col gap-4">
        <h2 className="text-h4 font-display text-ink">Qualifications & notes</h2>
        <div>
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Qualifications
          </label>
          <textarea
            value={state.qualifications}
            onChange={(e) => set('qualifications', e.target.value)}
            rows={2}
            placeholder="Degrees, certifications, training"
            className="w-full rounded-md border border-line-input bg-paper-raised px-3 py-2 text-small text-ink"
          />
        </div>
        <div>
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Notes
          </label>
          <textarea
            value={state.notes}
            onChange={(e) => set('notes', e.target.value)}
            rows={2}
            className="w-full rounded-md border border-line-input bg-paper-raised px-3 py-2 text-small text-ink"
          />
        </div>
      </section>

      <div className="sticky bottom-0 lg:static bg-paper border-t border-line lg:border-0 pt-3 lg:pt-0 mt-2 flex flex-wrap items-center justify-end gap-2">
        <Button variant="secondary" size="md" type="button" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="primary" size="md" type="submit" loading={submitting}>
          {mode === 'create' ? 'Create staff record' : 'Save changes'}
        </Button>
      </div>
    </form>
  );
}
