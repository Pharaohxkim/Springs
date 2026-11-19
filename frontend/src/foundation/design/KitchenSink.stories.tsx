import type { Story } from '@ladle/react';
import { useState } from 'react';
import {
  Button, IconButton, Input, Textarea, Field, Select, Checkbox, Radio, Switch,
  Avatar, Badge, StampBadge, Chip, Separator, RuledRule, Skeleton, Spinner, ProgressBar,
  Modal, Sheet, ConfirmDialog, ToastProvider, useToast,
  PageHeader, SectionHeader, TabBar,
  EmptyState, ErrorState, LoadingState, PermissionDenied,
} from './index';
import { DotsThreeVertical, Plus } from '@phosphor-icons/react';

export default { title: 'Kitchen Sink' };

export const Buttons: Story = () => (
  <div className="bg-paper p-8 flex flex-col gap-6">
    <div className="flex flex-wrap gap-3">
      <Button variant="primary">Primary</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="destructive">Destructive</Button>
      <Button variant="destructive-ghost">Destructive ghost</Button>
    </div>
    <div className="flex flex-wrap gap-3 items-center">
      <Button size="sm">Small</Button>
      <Button size="md">Medium</Button>
      <Button size="lg">Large</Button>
      <Button loading>Loading</Button>
      <Button disabled>Disabled</Button>
    </div>
    <div className="flex gap-3">
      <IconButton aria-label="More"><DotsThreeVertical size={18} weight="bold" /></IconButton>
      <IconButton aria-label="Add" size="sm"><Plus size={16} weight="bold" /></IconButton>
    </div>
  </div>
);

export const Form: Story = () => (
  <div className="bg-paper p-8 max-w-md flex flex-col gap-5">
    <Field label="Full name" required>
      <Input placeholder="Amara Njoroge" />
    </Field>
    <Field label="Email" hint="Used for statements and receipts.">
      <Input type="email" placeholder="you@suzzie.springs" />
    </Field>
    <Field label="Notes">
      <Textarea rows={3} placeholder="Anything we should know?" />
    </Field>
    <Field label="Status">
      <Select value="active" onValueChange={() => {}} options={[
        { value: 'active', label: 'Active' },
        { value: 'suspended', label: 'Suspended' },
      ]} />
    </Field>
    <Checkbox label="Send welcome email" />
    <Radio label="Primary guardian" name="guardian" defaultChecked />
    <Switch checked onCheckedChange={() => {}} label="Auto-activate" />
  </div>
);

export const Display: Story = () => (
  <div className="bg-paper p-8 flex flex-col gap-6">
    <div className="flex items-center gap-3">
      <Avatar name="Amara Njoroge" size={32} />
      <Avatar name="Brian Omondi" size={40} />
      <Avatar name="Cynthia Wanjiku" size={48} />
      <Avatar name="David Mwangi" size={64} />
    </div>
    <div className="flex flex-wrap gap-2">
      <Badge tone="neutral">Neutral</Badge>
      <Badge tone="petrol">Petrol</Badge>
      <Badge tone="brass">Brass</Badge>
      <Badge tone="success">Success</Badge>
      <Badge tone="warning">Warning</Badge>
      <Badge tone="danger">Danger</Badge>
    </div>
    <div className="flex flex-wrap gap-2">
      <StampBadge tone="draft">Draft</StampBadge>
      <StampBadge tone="info">Submitted</StampBadge>
      <StampBadge tone="success" rotate>Paid</StampBadge>
      <StampBadge tone="warning">Partial</StampBadge>
      <StampBadge tone="danger">Overdue</StampBadge>
    </div>
    <div className="flex flex-wrap gap-2">
      <Chip>Term 1</Chip>
      <Chip onRemove={() => {}}>G7A</Chip>
    </div>
    <div className="w-64 flex flex-col gap-4">
      <ProgressBar value={42} label="Collection rate" />
      <ProgressBar value={88} tone="success" label="Attendance" />
      <Skeleton height={32} />
      <Skeleton width={120} height={12} />
    </div>
    <Spinner />
    <Separator />
    <RuledRule />
  </div>
);

export const States: Story = () => (
  <div className="bg-paper p-8 flex flex-col gap-6">
    <EmptyState
      title="No students match your search"
      description="Try clearing filters or checking the spelling."
      action={<Button variant="secondary">Clear search</Button>}
    />
    <ErrorState message="The students list could not be loaded. Check your connection." onRetry={() => {}} />
    <LoadingState rows={3} />
    <PermissionDenied />
  </div>
);

export const Overlays: Story = () => {
  const [modal, setModal] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const toast = useToast();
  return (
    <div className="bg-paper p-8 flex gap-3 flex-wrap">
      <Button onClick={() => setModal(true)}>Modal</Button>
      <Button onClick={() => setSheet(true)}>Sheet</Button>
      <Button variant="destructive" onClick={() => setConfirm(true)}>Confirm dialog</Button>
      <Button variant="secondary" onClick={() => toast.success('Saved', 'Fee structure stored as draft.')}>Toast</Button>
      <Modal open={modal} onOpenChange={setModal} title="Edit student" description="Changes are saved on submit.">
        <Field label="Full name"><Input defaultValue="Amara Njoroge" /></Field>
      </Modal>
      <Sheet open={sheet} onOpenChange={setSheet} title="Filters">
        <Field label="Grade"><Select value="g7" onValueChange={() => {}} options={[{ value: 'g7', label: 'Grade 7' }]} /></Field>
      </Sheet>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Cancel this invoice?"
        description="Any confirmed payments will not be refunded automatically."
        confirmLabel="Cancel invoice"
        tone="danger"
        onConfirm={() => setConfirm(false)}
      />
    </div>
  );
};

export const Navigation: Story = () => (
  <div className="bg-paper p-8 flex flex-col gap-8">
    <PageHeader
      title="Invoices"
      subtitle="All invoices issued for the current term."
      breadcrumb={[{ label: 'Home' }, { label: 'Finance' }, { label: 'Invoices' }]}
      actions={<Button>+ New invoice</Button>}
    />
    <SectionHeader title="Recent activity" description="The last five actions on this invoice." />
    <TabBar
      active="statement"
      onChange={() => {}}
      tabs={[{ id: 'statement', label: 'Statement' }, { id: 'payments', label: 'Payments' }]}
    />
  </div>
);