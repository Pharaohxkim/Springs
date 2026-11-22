import type { ReadinessSlice } from '@/foundation/health';
import { supabase } from '@/lib/supabase';

export const peopleReadinessSlice: ReadinessSlice = {
  domain: 'people',
  label: 'People',
  checks: [
    {
      id: 'people.students-exist',
      label: 'At least one student exists',
      run: async () => {
        const { count, error } = await supabase
          .from('students')
          .select('id', { count: 'exact', head: true });
        if (error) return false;
        return (count ?? 0) > 0;
      },
    },
    {
      id: 'people.settings-present',
      label: 'People settings seeded',
      run: async () => {
        const { data, error } = await supabase
          .from('people_settings')
          .select('id')
          .eq('id', 1)
          .maybeSingle();
        if (error) return false;
        return data !== null;
      },
    },
  ],
};