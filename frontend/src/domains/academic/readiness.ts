import type { ReadinessSlice } from '@/foundation/health';
import { supabase } from '@/lib/supabase';

export const academicReadinessSlice: ReadinessSlice = {
  domain: 'academic',
  label: 'Academic Structure',
  checks: [
    {
      id: 'academic.current-year',
      label: 'A current academic year is set',
      run: async () => {
        const { data, error } = await supabase.rpc('academic_get_current');
        if (error) return false;
        return !!(data as { year?: unknown } | null)?.year;
      },
    },
    {
      id: 'academic.current-term',
      label: 'A current term is set',
      run: async () => {
        const { data, error } = await supabase.rpc('academic_get_current');
        if (error) return false;
        return !!(data as { term?: unknown } | null)?.term;
      },
    },
    {
      id: 'academic.streams-exist',
      label: 'At least one active stream exists',
      run: async () => {
        const { count, error } = await supabase
          .from('academic_streams')
          .select('id', { count: 'exact', head: true })
          .eq('is_active', true);
        if (error) return false;
        return (count ?? 0) > 0;
      },
    },
  ],
};