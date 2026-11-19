import type { ReadinessSlice } from '@/foundation/health';

export const identityReadinessSlice: ReadinessSlice = {
  domain: 'identity',
  label: 'Identity & Access',
  checks: [
    {
      id: 'identity.school-profile',
      label: 'School profile row exists',
      run: async () => {
        const { data } = await import('@/lib/supabase').then(({ supabase }) =>
          supabase.from('school_profile').select('id').eq('id', 1).maybeSingle()
        );
        return data !== null;
      },
    },
    {
      id: 'identity.roles-seeded',
      label: 'System roles present',
      run: async () => {
        const { count } = await import('@/lib/supabase').then(({ supabase }) =>
          supabase.from('roles').select('*', { count: 'exact', head: true })
            .eq('is_system', true)
        );
        return (count ?? 0) >= 9;
      },
    },
  ],
};