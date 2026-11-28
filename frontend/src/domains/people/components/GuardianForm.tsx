import { useEffect, useState } from 'react';
import { Button, useToast } from '@/foundation/design';
import type {
  CreateGuardianPayload,
  GuardianDetail,
  GuardianRelationship,
  UpdateGuardianPatch,
} from '../types';
import { GUARDIAN_RELATIONSHIPS, RELATIONSHIP_LABELS } from '../constants';

type FormState = {
  full_name: string;
  relationship_default: GuardianRelationship | '';
  primary_phone: string;
  secondary_phone: string;
  email: string;
  national_id: string;
  occupation: string;
  employer: string;
  address_line: string;
  address_city: string;
  address_county: string;
  notes: string;
};

function defaultState(): FormState {
  return {
    full_name: '',
    relationship_default: '',
    primary_phone: '',
    secondary_phone: '',
    email: '',
    national_id: '',
    occupation: '',
    employer: '',
    address_line: '',
    address_city: '',
    address_county: '',
    notes: '',
  };
}

function fromDetail(g: GuardianDetail): FormState {
  return {
    full_name: g.full_name,
    relationship_default: (g.relationship_default as GuardianRelationship | null) ?? '',
    primary_phone: g.primary_phone,
    secondary_phone: g.secondary_phone ?? '',
    email: g.email ?? '',
    national_id: g.national_id ?? '',
    occupation: g.occupation ?? '',
    employer: g.employer ?? '',
    address_line: g.address.line ?? '',
    address_city: g.address.city ?? '',
    address_county: g.address.county ?? '',
    notes: g.notes ?? '',
  };
}

export interface GuardianFormProps {
  mode: 'create' | 'edit';
  initial?: GuardianDetail;
  onCancel: () => void;
  onSubmitCreate?: (payload: CreateGuardianPayload) => Promise<void>;
  onSubmitEdit?: (patch: UpdateGuardianPatch) => Promise<void>;
}

export function GuardianForm({
  mode,
  initial,
  onCancel,
  onSubmitCreate,
  onSubmitEdit,
}: GuardianFormProps) {
  const toast = useToast();
  const [state, setState] = useState<FormState>(() =>
    initial ? fromDetail(initial) : defaultState(),
  );
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initial) setState(fromDetail(initial));
  }, [initial?.id]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) =>
    setState((s) => ({ ...s, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!state.full_name.trim() || !state.primary_phone.trim()) {
      toast.error('Required fields', 'Full name and primary phone are required.');
      return;
    }
    setSubmitting(true);
    try {
      const payload: CreateGuardianPayload = {
        full_name: state.full_name.trim(),
        relationship_default: state.relationship_default || null,
        primary_phone: state.primary_phone.trim(),
        secondary_phone: state.secondary_phone.trim() || null,
        email: state.email.trim() || null,
        national_id: state.national_id.trim() || null,
        occupation: state.occupation.trim() || null,
        employer: state.employer.trim() || null,
        address_line: state.address_line.trim() || null,
        address_city: state.address_city.trim() || null,
        address_county: state.address_county.trim() || null,
        notes: state.notes.trim() || null,
      };
      if (mode === 'create') {
        await onSubmitCreate?.(payload);
      } else {
        await onSubmitEdit?.(payload);
      }
    } catch (err) {
      toast.error('Save failed', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <section className="bg-paper-raised border border-line rounded-md p-5 flex flex-col gap-4">
        <h2 className="text-h4 font-display text-ink">Identity</h2>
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
              Default relationship
            </label>
            <select
              value={state.relationship_default}
              onChange={(e) => set('relationship_default', e.target.value as GuardianRelationship | '')}
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
            >
              <option value="">—</option>
              {GUARDIAN_RELATIONSHIPS.map((r) => (
                <option key={r} value={r}>{RELATIONSHIP_LABELS[r]}</option>
              ))}
            </select>
          </div>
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
      </section>

      <section className="bg-paper-raised border border-line rounded-md p-5 flex flex-col gap-4">
        <h2 className="text-h4 font-display text-ink">Contact</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Primary phone *
            </label>
            <input
              required
              value={state.primary_phone}
              onChange={(e) => set('primary_phone', e.target.value)}
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink tabular-nums"
            />
          </div>
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Secondary phone
            </label>
            <input
              value={state.secondary_phone}
              onChange={(e) => set('secondary_phone', e.target.value)}
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink tabular-nums"
            />
          </div>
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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              County
            </label>
            <input
              value={state.address_county}
              onChange={(e) => set('address_county', e.target.value)}
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
            />
          </div>
        </div>
      </section>

      <section className="bg-paper-raised border border-line rounded-md p-5 flex flex-col gap-4">
        <h2 className="text-h4 font-display text-ink">Employment & notes</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Occupation
            </label>
            <input
              value={state.occupation}
              onChange={(e) => set('occupation', e.target.value)}
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
            />
          </div>
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              Employer
            </label>
            <input
              value={state.employer}
              onChange={(e) => set('employer', e.target.value)}
              className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
            />
          </div>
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
          {mode === 'create' ? 'Create guardian' : 'Save changes'}
        </Button>
      </div>
    </form>
  );
}