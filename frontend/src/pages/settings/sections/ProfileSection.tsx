import { useEffect, useState } from 'react';
import { useBoot } from '@/foundation/boot';
import { Avatar } from '@/foundation/design/primitives/Avatar';
import { Field } from '@/foundation/design/primitives/Field';
import { Input } from '@/foundation/design/primitives/Input';
import { Button } from '@/foundation/design/primitives/Button';
import { SectionHeader } from '@/foundation/design/navigation/SectionHeader';
import { RuledRule } from '@/foundation/design/primitives/Separator';

export function ProfileSection() {
  const { state } = useBoot();
  const email = state.kind === 'home' || state.kind === 'locked' ? state.session.email : '';
  const userId = state.kind === 'home' || state.kind === 'locked' ? state.session.userId : '';

  return (
    <div>
      <SectionHeader
        title="Profile"
        description="Your identity across Springs Connect. Full profile editing arrives with Domain 0 (Identity)."
      />

      <div className="flex items-center gap-4 mb-8">
        <Avatar name={email} seed={userId} size={64} />
        <div>
          <p className="text-body text-ink">{email}</p>
          <p className="text-caption text-ink-muted mt-0.5">Signed in</p>
        </div>
      </div>

      <RuledRule className="my-8" />

      <div className="grid gap-5">
        <Field label="Email" hint="Contact your administrator to change your email.">
          <Input value={email} readOnly disabled />
        </Field>
      </div>
    </div>
  );
}