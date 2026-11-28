import type { ReadinessSlice } from '@/foundation/health';
import { supabase } from '@/lib/supabase';

export const peopleReadinessSlice: ReadinessSlice = {
  domain: 'people',
  label: 'People',
  order: 2,
  actions: [
    {
      id: 'people.students-exist',
      label: 'At least one student exists',
      permission: 'people.student.read',
      check: async () => {
        const { count, error } = await supabase
          .from('students')
          .select('id', { count: 'exact', head: true });
        if (error) return { state: 'error', message: error.message };
        return (count ?? 0) > 0
          ? { state: 'ready' }
          : { state: 'not-ready', message: 'Add at least one student.' };
      },
    },
    {
      id: 'people.settings-present',
      label: 'People settings seeded',
      permission: 'people.student.read',
      check: async () => {
        const { data, error } = await supabase
          .from('people_settings')
          .select('id')
          .eq('id', 1)
          .maybeSingle();
        if (error) return { state: 'error', message: error.message };
        return data
          ? { state: 'ready' }
          : { state: 'not-ready', message: 'Seed the people settings row.' };
      },
    },
  ],
};
