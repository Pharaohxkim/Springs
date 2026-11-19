import { useEffect, useState } from 'react';
import { Can, ActionButton } from '@/foundation/permissions';
import { useSchoolProfile, useUpdateSchoolProfile } from '../hooks';
import type { SchoolProfile } from '../types';

export default function SchoolProfilePage() {
  const { data, isLoading, error } = useSchoolProfile();
  const update = useUpdateSchoolProfile();
  const [form, setForm] = useState<Partial<SchoolProfile>>({});

  useEffect(() => { if (data) setForm(data); }, [data]);

  if (isLoading) return <div className="p-6 text-sm opacity-70">Loading…</div>;
  if (error) return <div className="p-6 text-sm">Failed to load school profile.</div>;
  if (!data) return <div className="p-6 text-sm">No profile.</div>;

  const set = <K extends keyof SchoolProfile>(k: K, v: SchoolProfile[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="flex max-w-lg flex-col gap-4 p-6">
      <h1 className="text-xl font-semibold">School profile</h1>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Name</span>
        <input value={form.name ?? ''} onChange={(e) => set('name', e.target.value)}
          className="rounded-md border px-2 py-1.5" />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Short name</span>
        <input value={form.short_name ?? ''} onChange={(e) => set('short_name', e.target.value)}
          className="rounded-md border px-2 py-1.5" />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Motto</span>
        <input value={form.motto ?? ''} onChange={(e) => set('motto', e.target.value)}
          className="rounded-md border px-2 py-1.5" />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Head teacher</span>
        <input value={form.head_teacher_name ?? ''} onChange={(e) => set('head_teacher_name', e.target.value)}
          className="rounded-md border px-2 py-1.5" />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Email</span>
        <input value={form.email ?? ''} onChange={(e) => set('email', e.target.value)}
          className="rounded-md border px-2 py-1.5" />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Phone</span>
        <input value={form.phone ?? ''} onChange={(e) => set('phone', e.target.value)}
          className="rounded-md border px-2 py-1.5" />
      </label>

      <Can permission="identity.school_profile.manage">
        <ActionButton
          permission="identity.school_profile.manage"
          onClick={() => update.mutate(form)}
        >
          Save
        </ActionButton>
      </Can>
    </div>
  );
}