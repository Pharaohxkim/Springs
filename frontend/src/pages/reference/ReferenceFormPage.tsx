import { useState } from 'react';
import { Plus, Trash } from '@phosphor-icons/react';
import {
  PageHeader,
  Button,
  IconButton,
  Input,
  Field,
  Select,
  SectionHeader,
  RuledRule,
  Switch,
  useToast,
} from '@/foundation/design';

export default function ReferenceFormPage() {
  const [name, setName] = useState('Grade 7 — Term 1 2026');
  const [status, setStatus] = useState('draft');
  const [lines, setLines] = useState([
    { id: 1, head: 'tuition', amount: '25000' },
    { id: 2, head: 'lunch', amount: '6000' },
  ]);
  const [autoActivate, setAutoActivate] = useState(false);
  const toast = useToast();

  const addLine = () => setLines((l) => [...l, { id: Date.now(), head: 'tuition', amount: '0' }]);
  const removeLine = (id: number) => setLines((l) => l.filter((x) => x.id !== id));

  return (
    <div className="px-6 lg:px-10 py-10 max-w-3xl pb-32">
      <PageHeader
        title="New fee structure"
        subtitle="Define a named bundle of charges that applies to a grade for one term."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Finance' },
          { label: 'Fee structures' },
          { label: 'New' },
        ]}
      />

      <div className="flex flex-col gap-10">
        <section>
          <SectionHeader title="Basics" description="Name and status of this fee structure." />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Field label="Structure name" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Status" hint="Draft structures are not yet billed.">
              <Select
                value={status}
                onValueChange={setStatus}
                options={[
                  { value: 'draft', label: 'Draft' },
                  { value: 'active', label: 'Active' },
                  { value: 'archived', label: 'Archived' },
                ]}
              />
            </Field>
          </div>
        </section>

        <RuledRule />

        <section>
          <SectionHeader
            title="Charges"
            description="Each line applies to every student in the grade for this term."
            actions={
              <Button variant="ghost" size="sm" onClick={addLine}>
                <Plus size={14} weight="bold" />
                Add charge
              </Button>
            }
          />
          <div className="flex flex-col gap-2">
            {lines.map((line, idx) => (
              <div key={line.id} className="grid grid-cols-[1fr_1fr_auto] gap-2 items-end">
                <Field label={idx === 0 ? 'Vote head' : ''}>
                  <Select
                    value={line.head}
                    onValueChange={(v) =>
                      setLines((l) => l.map((x) => (x.id === line.id ? { ...x, head: v } : x)))
                    }
                    options={[
                      { value: 'tuition', label: 'Tuition' },
                      { value: 'lunch', label: 'Lunch program' },
                      { value: 'transport', label: 'Transport' },
                      { value: 'activities', label: 'Activities' },
                    ]}
                  />
                </Field>
                <Field label={idx === 0 ? 'Amount (KES)' : ''}>
                  <Input
                    type="number"
                    value={line.amount}
                    onChange={(e) =>
                      setLines((l) => l.map((x) => (x.id === line.id ? { ...x, amount: e.target.value } : x)))
                    }
                  />
                </Field>
                <IconButton
                  aria-label="Remove charge"
                  size="md"
                  onClick={() => removeLine(line.id)}
                  className="mb-0.5"
                >
                  <Trash size={16} weight="regular" />
                </IconButton>
              </div>
            ))}
          </div>
        </section>

        <RuledRule />

        <section>
          <SectionHeader title="Options" />
          <Switch
            checked={autoActivate}
            onCheckedChange={setAutoActivate}
            label="Activate immediately after saving"
          />
        </section>
      </div>

      <div className="fixed bottom-0 left-0 right-0 lg:pl-56 bg-paper-raised border-t border-line">
        <div className="max-w-3xl mx-auto px-6 lg:px-10 py-4 flex items-center justify-end gap-3">
          <Button variant="ghost" onClick={() => toast.info('Discarded')}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={() => toast.success('Saved', 'Fee structure stored as draft.')}
          >
            Save draft
          </Button>
        </div>
      </div>
    </div>
  );
}