import { useState } from 'react';
import {
  PageHeader,
  SectionHeader,
  Field,
  Input,
  Switch,
  Button,
  RuledRule,
  TabBar,
  useToast,
} from '@/foundation/design';

export default function ReferenceSettingsPage() {
  const [tab, setTab] = useState('general');
  const [schoolName, setSchoolName] = useState('Suzzie Springs Academy');
  const [motto, setMotto] = useState('Knowledge · Discipline · Service');
  const [emailNotif, setEmailNotif] = useState(true);
  const [smsNotif, setSmsNotif] = useState(false);
  const [pushNotif, setPushNotif] = useState(true);
  const toast = useToast();

  return (
    <div className="px-6 lg:px-10 py-10 max-w-3xl">
      <PageHeader
        title="Settings"
        subtitle="Configure the school's identity, defaults, and notification preferences."
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Settings' }]}
      />

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'general', label: 'General' },
          { id: 'notifications', label: 'Notifications' },
          { id: 'branding', label: 'Branding' },
        ]}
      />

      <div className="mt-8">
        {tab === 'general' && (
          <div className="flex flex-col gap-8">
            <section>
              <SectionHeader title="School identity" description="Shown on documents and in the app header." />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <Field label="School name" required>
                  <Input value={schoolName} onChange={(e) => setSchoolName(e.target.value)} />
                </Field>
                <Field label="Motto">
                  <Input value={motto} onChange={(e) => setMotto(e.target.value)} />
                </Field>
                <Field label="Email" hint="Used for outgoing statements and receipts.">
                  <Input type="email" placeholder="admin@suzzie.springs" />
                </Field>
                <Field label="Phone">
                  <Input type="tel" placeholder="+254 …" />
                </Field>
              </div>
              <div className="mt-6">
                <Button onClick={() => toast.success('Saved', 'School identity updated.')}>Save changes</Button>
              </div>
            </section>

            <RuledRule />

            <section>
              <SectionHeader title="Regional" description="Dates and amounts follow these settings." />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <Field label="Currency">
                  <Input value="KES" disabled />
                </Field>
                <Field label="Timezone">
                  <Input value="Africa/Nairobi" disabled />
                </Field>
              </div>
            </section>
          </div>
        )}

        {tab === 'notifications' && (
          <div className="flex flex-col gap-6">
            <section>
              <SectionHeader
                title="Delivery channels"
                description="Which channels the school uses for outgoing notifications."
              />
              <div className="flex flex-col gap-4">
                <Switch checked={emailNotif} onCheckedChange={setEmailNotif} label="Email" />
                <Switch checked={smsNotif} onCheckedChange={setSmsNotif} label="SMS" />
                <Switch checked={pushNotif} onCheckedChange={setPushNotif} label="Push notifications" />
              </div>
              <div className="mt-6">
                <Button onClick={() => toast.success('Saved', 'Notification settings updated.')}>
                  Save changes
                </Button>
              </div>
            </section>
          </div>
        )}

        {tab === 'branding' && (
          <div className="flex flex-col gap-6">
            <section>
              <SectionHeader title="Crest and letterhead" description="Applied to every printed document and PDF." />
              <div className="bg-paper-sunk border border-line rounded-md p-6 text-center text-small text-ink-muted">
                Upload the school crest here (Domain 11 will wire the uploader).
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}