import { useEffect, useState, type SyntheticEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Modal, ProgressBar, Select, Separator, useToast } from '@/foundation/design';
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

interface FormState {
  first_name: string;
  last_name: string;
  other_names: string;
  date_of_birth: string;
  gender: StudentGender | '';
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
}

type StudentFormErrorField = 'first_name' | 'last_name' | 'date_of_birth' | 'gender' | 'email';
interface StudentFormErrors {
  first_name?: string | undefined;
  last_name?: string | undefined;
  date_of_birth?: string | undefined;
  gender?: string | undefined;
  email?: string | undefined;
}

const FORM_STEPS = [
  { id: 'personal', label: 'Personal', title: 'Personal details', sectionId: 'student-section-personal' },
  { id: 'contact', label: 'Contact', title: 'Contact details', sectionId: 'student-section-contact' },
  { id: 'enrolment', label: 'Enrolment', title: 'Enrolment', sectionId: 'student-section-enrolment' },
  { id: 'medical', label: 'Medical', title: 'Medical information', sectionId: 'student-section-medical' },
  { id: 'review', label: 'Review', title: 'Review details', sectionId: 'student-section-review' },
] as const;

const VALIDATION_ORDER: StudentFormErrorField[] = [
  'first_name',
  'last_name',
  'date_of_birth',
  'gender',
  'email',
];

const FORM_STATE_FIELDS: (keyof FormState)[] = [
  'first_name',
  'last_name',
  'other_names',
  'date_of_birth',
  'gender',
  'nationality',
  'religion',
  'phone',
  'email',
  'address_line',
  'address_city',
  'address_county',
  'postal_code',
  'status',
  'enrolled_on',
  'stream_id',
  'grade_id',
  'medical_notes',
  'medical_alert',
  'previous_school',
  'photo_url',
];

function defaultState(): FormState {
  return {
    first_name: '',
    last_name: '',
    other_names: '',
    date_of_birth: '',
    gender: '',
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

function validateStudentState(state: FormState): StudentFormErrors {
  const errors: StudentFormErrors = {};
  if (!state.first_name.trim()) errors.first_name = 'Enter the student’s first name.';
  if (!state.last_name.trim()) errors.last_name = 'Enter the student’s last name.';
  if (!state.date_of_birth) errors.date_of_birth = 'Enter the student’s date of birth.';
  if (!state.gender) errors.gender = 'Choose a gender option, or select “Unspecified”.';
  if (state.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(state.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  return errors;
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
  const navigate = useNavigate();
  const toast = useToast();
  const current = useCurrentAcademicContext();
  const years = useYears();
  const grades = useGrades();

  const [initialState, setInitialState] = useState<FormState>(() =>
    initial ? stateFromDetail(initial) : defaultState(),
  );
  const [state, setState] = useState<FormState>(() => initialState);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<StudentFormErrors>({});
  const [focusError, setFocusError] = useState<StudentFormErrorField | null>(null);
  const [activeStep, setActiveStep] = useState(0);
  const [furthestStep, setFurthestStep] = useState(0);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const activeStepConfig = FORM_STEPS[activeStep] ?? FORM_STEPS[0];

  const nextAdmission = useNextAdmissionNumber(mode === 'create');

  const yearId = current.year?.id ?? years.data?.[0]?.id ?? '';
  const streams = useStreams({
    year_id: yearId || null,
    grade_id: state.grade_id || null,
    active: true,
  });
  const academicYearName = current.year?.name
    ?? years.data?.find((year) => year.is_current)?.name
    ?? years.data?.[0]?.name;

  useEffect(() => {
    if (initial) {
      const nextState = stateFromDetail(initial);
      setInitialState(nextState);
      setState(nextState);
    }
  }, [initial]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setState((s) => ({ ...s, [k]: v }));
  };

  const setSavedField = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setState((s) => ({ ...s, [k]: v }));
    setInitialState((s) => ({ ...s, [k]: v }));
  };

  const clearError = (field: StudentFormErrorField) => {
    setErrors((previous) => ({ ...previous, [field]: undefined }));
  };

  const setField = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    set(k, v);
    if (k === 'first_name' || k === 'last_name' || k === 'date_of_birth' || k === 'gender' || k === 'email') {
      clearError(k);
    }
  };

  useEffect(() => {
    document.getElementById(activeStepConfig.sectionId)?.querySelector('h2')?.focus();
  }, [activeStepConfig]);

  useEffect(() => {
    if (!focusError) return;
    document.getElementById(`student-${focusError}`)?.focus();
    setFocusError(null);
  }, [errors, focusError]);

  const buildPayload = (gender: StudentGender): CreateStudentPayload => ({
    first_name: state.first_name.trim(),
    last_name: state.last_name.trim(),
    date_of_birth: state.date_of_birth,
    gender,
    status: state.status,
    enrolled_on: state.enrolled_on,
    medical_alert: state.medical_alert,
    ...(state.other_names.trim() ? { other_names: state.other_names.trim() } : {}),
    ...(state.nationality.trim() ? { nationality: state.nationality.trim() } : {}),
    ...(state.religion.trim() ? { religion: state.religion.trim() } : {}),
    ...(state.phone.trim() ? { phone: state.phone.trim() } : {}),
    ...(state.email.trim() ? { email: state.email.trim() } : {}),
    ...(state.address_line.trim() ? { address_line: state.address_line.trim() } : {}),
    ...(state.address_city.trim() ? { address_city: state.address_city.trim() } : {}),
    ...(state.address_county.trim() ? { address_county: state.address_county.trim() } : {}),
    ...(state.postal_code.trim() ? { postal_code: state.postal_code.trim() } : {}),
    ...(state.stream_id ? { stream_id: state.stream_id } : {}),
    ...(state.medical_notes.trim() ? { medical_notes: state.medical_notes.trim() } : {}),
    ...(state.previous_school.trim() ? { previous_school: state.previous_school.trim() } : {}),
  });

  const isIdentityValid = Boolean(
    state.first_name.trim() && state.last_name.trim() && state.date_of_birth && state.gender,
  );
  const isEmailValid = !state.email.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(state.email.trim());
  const canSave = isIdentityValid && isEmailValid;

  const validateFields = (fields: StudentFormErrorField[]) => {
    const nextErrors = validateStudentState(state);
    setErrors((previous) => {
      const updated = { ...previous };
      fields.forEach((field) => {
        updated[field] = undefined;
        if (nextErrors[field]) updated[field] = nextErrors[field];
      });
      return updated;
    });
    return fields.find((field) => Boolean(nextErrors[field])) ?? null;
  };

  const showReview = () => {
    const nextErrors = validateStudentState(state);
    setErrors(nextErrors);
    const firstInvalid = VALIDATION_ORDER.find((field) => Boolean(nextErrors[field]));
    if (firstInvalid) {
      setActiveStep(firstInvalid === 'email' ? 1 : 0);
      setFocusError(firstInvalid);
      return;
    }
    setActiveStep(FORM_STEPS.length - 1);
  };

  const canAccessStep = (index: number) => {
    if (index === 0 || index === activeStep) return true;
    if (index === FORM_STEPS.length - 1) return canSave;
    if (index <= furthestStep) return index === 1 || (isIdentityValid && isEmailValid);
    if (index === furthestStep + 1) {
      return index === 1 ? isIdentityValid : isIdentityValid && isEmailValid;
    }
    return false;
  };

  const goToStep = (index: number, fromReview = false) => {
    if (index === FORM_STEPS.length - 1) {
      showReview();
      return;
    }
    if (!fromReview && !canAccessStep(index)) return;
    setActiveStep(index);
    if (fromReview) setFurthestStep((previous) => Math.max(previous, index));
  };

  const continueStep = () => {
    const fields = activeStep === 0
      ? ['first_name', 'last_name', 'date_of_birth', 'gender'] as StudentFormErrorField[]
      : VALIDATION_ORDER;
    const firstInvalid = validateFields(fields);
    if (firstInvalid) {
      setActiveStep(firstInvalid === 'email' ? 1 : 0);
      setFocusError(firstInvalid);
      return;
    }
    const nextStep = Math.min(activeStep + 1, FORM_STEPS.length - 1);
    if (nextStep === FORM_STEPS.length - 1) {
      showReview();
      return;
    }
    setFurthestStep((previous) => Math.max(previous, nextStep));
    setActiveStep(nextStep);
  };

  const submit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    if (activeStep !== FORM_STEPS.length - 1) {
      showReview();
      return;
    }
    const nextErrors = validateStudentState(state);
    setErrors(nextErrors);
    const firstInvalid = VALIDATION_ORDER.find((field) => Boolean(nextErrors[field]));
    if (firstInvalid) {
      setActiveStep(firstInvalid === 'email' ? 1 : 0);
      setFocusError(firstInvalid);
      return;
    }
    if (!state.gender) return;

    setSubmitting(true);
    try {
      if (mode === 'create') {
        await onSubmitCreate?.(buildPayload(state.gender));
      } else {
        await onSubmitEdit?.(buildPayload(state.gender));
      }
    } catch (err) {
      toast.error('Save failed', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const fieldInputClass = (invalid = false) =>
    `h-10 w-full rounded-md border bg-paper-raised px-3 text-small text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
      invalid ? 'border-state-danger' : 'border-line-input'
    }`;
  const hasErrors = Object.values(errors).some(Boolean);
  const isDirty = FORM_STATE_FIELDS.some((field) => state[field] !== initialState[field]);
  const completedSteps = [
    isIdentityValid,
    furthestStep >= 2 && isEmailValid,
    furthestStep >= 3,
    furthestStep >= 4,
    false,
  ];
  const renderReviewGroup = (title: string, stepIndex: number, rows: [string, string][]) => (
    <section className="rounded-md border border-line bg-paper-raised p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-small font-semibold text-ink">{title}</h3>
        <Button
          variant="ghost"
          size="sm"
          type="button"
          aria-label={`Edit ${title.toLowerCase()}`}
          onClick={() => { goToStep(stepIndex, true); }}
        >
          Edit
        </Button>
      </div>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-micro font-medium uppercase tracking-[0.08em] text-ink-muted">{label}</dt>
            <dd className="mt-1 break-words text-small text-ink">{value || 'Not provided'}</dd>
          </div>
        ))}
      </dl>
    </section>
  );

  useEffect(() => {
    if (!isDirty || submitting) return;
    const guardNavigation = (event: MouseEvent) => {
      if (
        event.defaultPrevented
        || event.button !== 0
        || event.metaKey
        || event.ctrlKey
        || event.shiftKey
        || event.altKey
      ) return;
      if (!(event.target instanceof Element)) return;
      const link = event.target.closest('a[href]');
      if (
        !(link instanceof HTMLAnchorElement)
        || (link.target && link.target !== '_self')
        || link.hasAttribute('download')
      ) return;

      const destination = new URL(link.href, window.location.href);
      const currentLocation = new URL(window.location.href);
      if (
        destination.origin !== currentLocation.origin
        || (destination.pathname === currentLocation.pathname && destination.search === currentLocation.search)
      ) return;

      event.preventDefault();
      event.stopPropagation();
      setPendingHref(destination.href);
      setDiscardDialogOpen(true);
    };

    document.addEventListener('click', guardNavigation, true);
    return () => {
      document.removeEventListener('click', guardNavigation, true);
    };
  }, [isDirty, submitting]);

  useEffect(() => {
    if (!isDirty || submitting) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', warnBeforeUnload);
    };
  }, [isDirty, submitting]);

  const requestCancel = () => {
    if (isDirty) {
      setPendingHref(null);
      setDiscardDialogOpen(true);
      return;
    }
    onCancel();
  };

  const closeDiscardDialog = () => {
    setDiscardDialogOpen(false);
    setPendingHref(null);
  };

  const discardChanges = () => {
    setDiscardDialogOpen(false);
    if (pendingHref) {
      const destination = new URL(pendingHref, window.location.href);
      setPendingHref(null);
      navigate(`${destination.pathname}${destination.search}${destination.hash}`);
      return;
    }
    onCancel();
  };

  return (
    <form onSubmit={(e) => { void submit(e); }} noValidate className="mx-auto flex w-full max-w-5xl flex-col gap-5 pb-24 lg:pb-0">
      <div className="rounded-md border border-line bg-paper-raised p-4">
        <p className="text-small font-medium text-ink">Student registration</p>
        <p className="mt-1 text-caption text-ink-muted">
          Fields marked <span className="font-semibold text-state-danger">*</span> are required. Other details are optional.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start">
        <aside className="hidden lg:block">
          <nav aria-label="Student registration steps" className="sticky top-24 rounded-md border border-line bg-paper-raised p-3">
            <p className="px-2 pb-2 text-micro font-semibold uppercase tracking-[0.08em] text-ink-muted">Registration steps</p>
            <ol className="flex flex-col gap-1">
              {FORM_STEPS.map((step, index) => {
                const isActive = index === activeStep;
                const isComplete = completedSteps[index];
                const isAvailable = canAccessStep(index);
                return (
                  <li key={step.id}>
                    <button
                      type="button"
                      disabled={!isAvailable}
                      aria-current={isActive ? 'step' : undefined}
                      onClick={() => { goToStep(index); }}
                      className={`flex w-full items-center gap-3 rounded-md px-2 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-45 ${
                        isActive
                          ? 'bg-petrol/10 text-petrol'
                          : 'text-ink-muted hover:bg-paper-sunk/60 hover:text-ink'
                      }`}
                    >
                      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-caption font-semibold ${
                        isComplete
                          ? 'border-state-ok bg-state-ok/10 text-state-ok'
                          : isActive
                            ? 'border-petrol bg-paper-raised text-petrol'
                            : 'border-line bg-paper text-ink-muted'
                      }`}>
                        {isComplete ? '✓' : index + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-small font-medium">{step.title}</span>
                        <span className="mt-0.5 block text-caption">
                          {isActive
                            ? 'Current step'
                            : isComplete
                              ? 'Complete'
                              : index === 4
                                ? isAvailable ? 'Review before saving' : 'Complete required fields first'
                                : isAvailable ? 'Optional' : 'Complete previous step'}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
            <ProgressBar
              value={(completedSteps.filter(Boolean).length / (FORM_STEPS.length - 1)) * 100}
              label="Sections completed"
              className="mt-3 px-2"
            />
          </nav>
        </aside>

        <div className="min-w-0">
          <div className="mb-4 rounded-md border border-line bg-paper-raised p-4 lg:hidden">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-caption font-medium text-ink-muted">Step {activeStep + 1} of {FORM_STEPS.length}</p>
                <p className="mt-0.5 text-small font-semibold text-ink">{activeStepConfig.title}</p>
              </div>
              <span className="text-caption text-ink-muted">
                {completedSteps.filter(Boolean).length} complete
              </span>
            </div>
            <ProgressBar
              value={(activeStep / (FORM_STEPS.length - 1)) * 100}
              label="Registration progress"
              className="mt-3"
            />
          </div>

          {hasErrors ? (
            <div role="alert" aria-live="assertive" className="mb-4 rounded-md border border-state-danger/30 bg-state-danger/5 px-4 py-3">
              <p className="text-small font-medium text-state-danger">Review the highlighted fields before saving.</p>
              <ul className="mt-1 list-inside list-disc text-caption text-state-danger">
                {Object.values(errors).filter((error): error is string => Boolean(error)).map((error) => <li key={error}>{error}</li>)}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-col gap-5">
          <section id="student-section-personal" hidden={activeStep !== 0} aria-labelledby="student-personal-heading" className={`scroll-mt-24 bg-paper-raised border border-line rounded-md p-5 gap-4 ${activeStep === 0 ? 'flex flex-col' : 'hidden'}`}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="student-personal-heading" tabIndex={-1} className="text-h4 font-display text-ink">Personal details</h2>
                <p className="mt-1 text-caption text-ink-muted">Start with the student’s identity and required information.</p>
              </div>
              <PhotoUpload
                {...(studentId ? { studentId } : {})}
                currentUrl={state.photo_url}
                name={`${state.first_name} ${state.last_name}`.trim() || 'New student'}
                seed={studentId ?? 'new'}
                onChange={(path) => { setSavedField('photo_url', path); }}
                disabled={mode === 'create'}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="student-first_name" className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  First name *
                </label>
                <input
                  id="student-first_name"
                  aria-required="true"
                  aria-invalid={Boolean(errors.first_name)}
                  aria-describedby={errors.first_name ? 'student-first_name-error' : undefined}
                  value={state.first_name}
                  onChange={(e) => { setField('first_name', e.target.value); }}
                  className={fieldInputClass(Boolean(errors.first_name))}
                />
                {errors.first_name ? <p id="student-first_name-error" className="mt-1 text-caption text-state-danger">{errors.first_name}</p> : null}
              </div>
              <div>
                <label htmlFor="student-last_name" className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Last name *
                </label>
                <input
                  id="student-last_name"
                  aria-required="true"
                  aria-invalid={Boolean(errors.last_name)}
                  aria-describedby={errors.last_name ? 'student-last_name-error' : undefined}
                  value={state.last_name}
                  onChange={(e) => { setField('last_name', e.target.value); }}
                  className={fieldInputClass(Boolean(errors.last_name))}
                />
                {errors.last_name ? <p id="student-last_name-error" className="mt-1 text-caption text-state-danger">{errors.last_name}</p> : null}
              </div>
            </div>

            <div>
              <label htmlFor="student-other_names" className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                Other names
              </label>
              <input
                id="student-other_names"
                value={state.other_names}
                onChange={(e) => { setField('other_names', e.target.value); }}
                className={fieldInputClass()}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="student-date_of_birth" className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Date of birth *
                </label>
                <input
                  id="student-date_of_birth"
                  type="date"
                  aria-required="true"
                  aria-invalid={Boolean(errors.date_of_birth)}
                  aria-describedby={errors.date_of_birth ? 'student-date_of_birth-error' : undefined}
                  value={state.date_of_birth}
                  onChange={(e) => { setField('date_of_birth', e.target.value); }}
                  className={fieldInputClass(Boolean(errors.date_of_birth))}
                />
                {errors.date_of_birth ? <p id="student-date_of_birth-error" className="mt-1 text-caption text-state-danger">{errors.date_of_birth}</p> : null}
              </div>
              <div>
                <label htmlFor="student-gender" className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Gender *
                </label>
                <Select
                  id="student-gender"
                  value={state.gender}
                  onValueChange={(v) => { setField('gender', v as StudentGender); }}
                  placeholder="Select gender"
                  required
                  aria-required
                  aria-invalid={Boolean(errors.gender)}
                  {...(errors.gender ? { 'aria-describedby': 'student-gender-error' } : {})}
                  options={[
                    { value: '', label: 'Select gender' },
                    { value: 'female', label: GENDER_LABELS.female },
                    { value: 'male', label: GENDER_LABELS.male },
                    { value: 'other', label: GENDER_LABELS.other },
                    { value: 'unspecified', label: GENDER_LABELS.unspecified },
                  ]}
                />
                {errors.gender ? <p id="student-gender-error" className="mt-1 text-caption text-state-danger">{errors.gender}</p> : null}
              </div>
              <div>
                <label htmlFor="student-nationality" className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Nationality
                </label>
                <input
                  id="student-nationality"
                  value={state.nationality}
                  onChange={(e) => { setField('nationality', e.target.value); }}
                  className={fieldInputClass()}
                />
              </div>
            </div>

            <div>
              <label htmlFor="student-religion" className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                Religion
              </label>
              <input
                id="student-religion"
                value={state.religion}
                onChange={(e) => { setField('religion', e.target.value); }}
                className={fieldInputClass()}
              />
            </div>
          </section>

          <section id="student-section-contact" hidden={activeStep !== 1} aria-labelledby="student-contact-heading" className={`scroll-mt-24 bg-paper-raised border border-line rounded-md p-5 gap-4 ${activeStep === 1 ? 'flex flex-col' : 'hidden'}`}>
            <h2 id="student-contact-heading" tabIndex={-1} className="text-h4 font-display text-ink">Contact details</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="student-phone" className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Phone
                </label>
                <input
                  id="student-phone"
                  value={state.phone}
                  onChange={(e) => { setField('phone', e.target.value); }}
                  className={fieldInputClass()}
                />
              </div>
              <div>
                <label htmlFor="student-email" className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Email
                </label>
                <input
                  id="student-email"
                  type="email"
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'student-email-error' : undefined}
                  value={state.email}
                  onChange={(e) => { setField('email', e.target.value); }}
                  className={fieldInputClass(Boolean(errors.email))}
                />
                {errors.email ? <p id="student-email-error" className="mt-1 text-caption text-state-danger">{errors.email}</p> : null}
              </div>
            </div>

            <div>
              <label htmlFor="student-address" className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                Address
              </label>
              <input
                id="student-address"
                value={state.address_line}
                onChange={(e) => { setField('address_line', e.target.value); }}
                className={fieldInputClass()}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="student-city" className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  City
                </label>
                <input
                  id="student-city"
                  value={state.address_city}
                  onChange={(e) => { setField('address_city', e.target.value); }}
                  className={fieldInputClass()}
                />
              </div>
              <div>
                <label htmlFor="student-county" className="text-micro tracking-[0.08em] uppercase text-ink-muted font-medium block mb-1.5">
                  County
                </label>
                <input
                  id="student-county"
                  value={state.address_county}
                  onChange={(e) => { setField('address_county', e.target.value); }}
                  className={fieldInputClass()}
                />
              </div>
              <div>
                <label htmlFor="student-postal-code" className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Postal code
                </label>
                <input
                  id="student-postal-code"
                  value={state.postal_code}
                  onChange={(e) => { setField('postal_code', e.target.value); }}
                  className={fieldInputClass()}
                />
              </div>
            </div>
          </section>

          <section id="student-section-enrolment" hidden={activeStep !== 2} aria-labelledby="student-enrolment-heading" className={`scroll-mt-24 bg-paper-raised border border-line rounded-md p-5 gap-4 ${activeStep === 2 ? 'flex flex-col' : 'hidden'}`}>
            <div>
              <h2 id="student-enrolment-heading" tabIndex={-1} className="text-h4 font-display text-ink">Enrolment</h2>
              <p className="mt-1 text-caption text-ink-muted">
                {current.isLoading || years.isLoading
                  ? 'Loading the academic year…'
                  : academicYearName
                    ? `Academic year: ${academicYearName}`
                    : current.error || years.error
                      ? 'The academic year could not be loaded. Grade and stream options may be unavailable.'
                      : 'No academic year is available. You can still create an unassigned student.'}
              </p>
            </div>

            {mode === 'create' ? (
              <div>
                <p className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Admission number
                </p>
                <div id="student-admission-number" className="h-10 w-full rounded-md border border-line bg-paper-sunk px-3 flex items-center text-small text-ink-muted font-mono">
                  {nextAdmission.data
                    ? `Auto-assigned after save · next is ${nextAdmission.data}`
                    : 'Auto-assigned on save'}
                </div>
                <p className="mt-1 text-caption text-ink-muted">The displayed next number is a preview; it is assigned when the student record is saved.</p>
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="student-grade" className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Grade
                </label>
                <Select
                  id="student-grade"
                  value={state.grade_id}
                  onValueChange={(v) => {
                    set('grade_id', v);
                    set('stream_id', '');
                  }}
                  disabled={grades.isLoading || !!grades.error}
                  options={[
                    { value: '', label: 'Not assigned' },
                    ...(grades.data ?? []).filter((g) => g.is_active).map((g) => ({
                      value: g.id,
                      label: g.name,
                    })),
                  ]}
                />
                {grades.isLoading ? <p role="status" className="mt-1 text-caption text-ink-muted">Loading grades…</p> : null}
                {grades.error ? <p role="alert" className="mt-1 text-caption text-state-danger">Grade options could not be loaded.</p> : null}
                {!grades.isLoading && !grades.error && !(grades.data ?? []).some((grade) => grade.is_active) ? (
                  <p className="mt-1 text-caption text-ink-muted">No active grades are available.</p>
                ) : null}
              </div>
              <div>
                <label htmlFor="student-stream" className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Stream
                </label>
                <Select
                  id="student-stream"
                  value={state.stream_id}
                  onValueChange={(v) => { set('stream_id', v); }}
                  disabled={streams.isLoading || !!streams.error}
                  options={[
                    { value: '', label: 'Not assigned' },
                    ...(streams.data ?? []).map((s) => ({
                      value: s.id,
                      label: s.name,
                    })),
                  ]}
                />
                {streams.isLoading ? <p role="status" className="mt-1 text-caption text-ink-muted">Loading streams…</p> : null}
                {streams.error ? <p role="alert" className="mt-1 text-caption text-state-danger">Stream options could not be loaded.</p> : null}
                {!streams.isLoading && !streams.error && state.grade_id && (streams.data ?? []).length === 0 ? (
                  <p className="mt-1 text-caption text-ink-muted">No active streams are available for this grade.</p>
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="student-enrolled_on" className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Enrolled on
                </label>
                <input
                  id="student-enrolled_on"
                  type="date"
                  value={state.enrolled_on}
                  onChange={(e) => { setField('enrolled_on', e.target.value); }}
                  className={fieldInputClass()}
                />
              </div>
              <div>
                <label htmlFor="student-status" className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                  Status
                </label>
                <Select
                  id="student-status"
                  value={state.status}
                  onValueChange={(v) => { set('status', v as StudentStatus); }}
                  options={STUDENT_STATUSES.map((s) => ({
                    value: s,
                    label: STATUS_LABELS[s],
                  }))}
                />
              </div>
            </div>

            <Separator />

            <div>
              <label htmlFor="student-previous_school" className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                Previous school (if transfer-in)
              </label>
              <input
                id="student-previous_school"
                value={state.previous_school}
                onChange={(e) => { setField('previous_school', e.target.value); }}
                className={fieldInputClass()}
              />
            </div>
          </section>

          <section id="student-section-medical" hidden={activeStep !== 3} aria-labelledby="student-medical-heading" className={`scroll-mt-24 bg-paper-raised border border-line rounded-md p-5 gap-4 ${activeStep === 3 ? 'flex flex-col' : 'hidden'}`}>
            <div>
              <h2 id="student-medical-heading" tabIndex={-1} className="text-h4 font-display text-ink">Medical information</h2>
              <div role="note" className="mt-2 rounded-md border border-state-warn/30 bg-state-warn/5 px-3 py-2.5">
                <p className="text-caption text-ink">
                  Medical notes are restricted to staff with <span className="font-mono">people.student.medical.read</span>.
                </p>
                <p className="mt-1 text-caption text-ink-muted">
                  The alert badge is visible to anyone with student read access.
                </p>
              </div>
            </div>

            <div>
              <label htmlFor="student-medical_notes" className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                Notes (allergies, conditions)
              </label>
              <textarea
                id="student-medical_notes"
                value={state.medical_notes}
                onChange={(e) => { setField('medical_notes', e.target.value); }}
                rows={3}
                className="w-full rounded-md border border-line-input bg-paper-raised px-3 py-2 text-small text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
              />
            </div>

            <div className={`rounded-md border px-3 py-3 ${
              state.medical_alert
                ? 'border-state-danger/40 bg-state-danger/5'
                : 'border-line bg-paper-sunk/40'
            }`}>
              <label htmlFor="student-medical_alert" className="flex cursor-pointer items-start gap-3 text-small text-ink">
                <input
                  id="student-medical_alert"
                  type="checkbox"
                  checked={state.medical_alert}
                  onChange={(e) => { setField('medical_alert', e.target.checked); }}
                  className="mt-0.5 h-4 w-4 shrink-0"
                />
                <span>
                  <span className="block font-medium">Show a medical alert badge to all staff</span>
                  <span className="mt-1 block text-caption text-ink-muted">
                    This reveals that an alert exists, not the private medical notes.
                  </span>
                </span>
              </label>
            </div>
          </section>
          <section
            id="student-section-review"
            hidden={activeStep !== 4}
            aria-labelledby="student-review-heading"
            className={`scroll-mt-24 gap-4 ${activeStep === 4 ? 'flex flex-col' : 'hidden'}`}
          >
            <div className="rounded-md border border-line bg-paper-raised p-5">
              <h2 id="student-review-heading" tabIndex={-1} className="text-h4 font-display text-ink">
                Review details
              </h2>
              <p className="mt-1 text-caption text-ink-muted">
                Check the student information before {mode === 'create' ? 'creating the record' : 'saving your changes'}.
              </p>
            </div>

            {renderReviewGroup('Personal details', 0, [
              ['Student name', [state.first_name, state.other_names, state.last_name].filter(Boolean).join(' ')],
              ['Date of birth', state.date_of_birth],
              ['Gender', state.gender ? GENDER_LABELS[state.gender] : 'Not selected'],
              ['Nationality', state.nationality],
              ['Religion', state.religion],
            ])}
            {renderReviewGroup('Contact details', 1, [
              ['Phone', state.phone],
              ['Email', state.email],
              ['Address', [state.address_line, state.address_city, state.address_county, state.postal_code].filter(Boolean).join(', ')],
            ])}
            {renderReviewGroup('Enrolment', 2, [
              ['Admission number', nextAdmission.data ? `Auto-assigned on save · preview ${nextAdmission.data}` : 'Auto-assigned on save'],
              ['Academic year', academicYearName ?? 'Not available'],
              ['Grade', grades.data?.find((grade) => grade.id === state.grade_id)?.name ?? 'Not assigned'],
              ['Stream', streams.data?.find((stream) => stream.id === state.stream_id)?.name ?? 'Not assigned'],
              ['Enrolled on', state.enrolled_on],
              ['Status', STATUS_LABELS[state.status]],
              ['Previous school', state.previous_school],
            ])}
            {renderReviewGroup('Medical information', 3, [
              ['Medical alert', state.medical_alert ? 'Alert badge shown to staff' : 'No alert badge'],
              ['Medical notes', state.medical_notes || 'No notes recorded'],
            ])}
            <div role="note" className="rounded-md border border-state-warn/30 bg-state-warn/5 px-4 py-3">
              <p className="text-caption text-ink">
                Medical notes are restricted to staff with <span className="font-mono">people.student.medical.read</span>.
                The alert badge is visible to staff with student read access.
              </p>
            </div>
          </section>
          </div>
        </div>
      </div>

      <div
        role="group"
        aria-label="Student form actions"
        className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 -mx-4 mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line bg-paper/95 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] shadow-elev1 backdrop-blur-sm lg:static lg:bottom-auto lg:mx-0 lg:mt-2 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-0"
      >
        <div className="flex flex-1 items-center gap-2 sm:flex-none">
          <Button variant="secondary" size="md" type="button" onClick={requestCancel} className="flex-1 sm:flex-none">
            Cancel
          </Button>
          {activeStep > 0 ? (
            <Button
              variant="secondary"
              size="md"
              type="button"
              onClick={() => { setActiveStep(Math.max(0, Math.min(activeStep - 1, furthestStep))); }}
              className="flex-1 sm:flex-none"
            >
              Back
            </Button>
          ) : null}
        </div>
        <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row">
          {activeStep < FORM_STEPS.length - 1 ? (
            <>
              {activeStep < 3 ? (
                <Button
                  variant="secondary"
                  size="md"
                  type="button"
                  onClick={continueStep}
                  className="flex-1 sm:flex-none"
                >
                  Continue
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="md"
                  type="button"
                  onClick={showReview}
                  className="flex-1 sm:flex-none"
                >
                  Review details
                </Button>
              )}
              {activeStep < 3 ? (
                // eslint-disable-next-line springs/prefer-action-button -- This navigates to review without saving.
                <Button
                  variant="primary"
                  size="md"
                  type="button"
                  disabled={!canSave}
                  onClick={showReview}
                  aria-describedby={!canSave ? 'student-save-requirements' : undefined}
                  className="flex-1 sm:flex-none"
                >
                  Review &amp; save
                </Button>
              ) : null}
            </>
          ) : (
            <Button variant="primary" size="md" type="submit" loading={submitting} className="flex-1 sm:flex-none">
              {mode === 'create' ? 'Create student' : 'Save changes'}
            </Button>
          )}
        </div>
        {!canSave && activeStep < FORM_STEPS.length - 1 ? (
          <p id="student-save-requirements" className="order-first w-full text-caption text-ink-muted sm:order-none sm:w-auto">
            Complete the required personal details and check any email address to enable saving.
          </p>
        ) : null}
      </div>

      <Modal
        open={discardDialogOpen}
        onOpenChange={(open) => {
          if (open) setDiscardDialogOpen(true);
          else closeDiscardDialog();
        }}
        title="Discard unsaved changes?"
        description="Your student details have not been saved. Leaving now will discard them."
        footer={
          <>
            <Button variant="secondary" type="button" onClick={closeDiscardDialog}>
              Keep editing
            </Button>
            {/* eslint-disable-next-line springs/prefer-action-button -- This abandons local unsaved state, not a record mutation. */}
            <Button variant="destructive" type="button" onClick={() => { discardChanges(); }}>
              Discard changes
            </Button>
          </>
        }
      >
        <p className="text-small text-ink-muted">
          You can stay here to finish the form, or leave without saving.
        </p>
      </Modal>
    </form>
  );
}