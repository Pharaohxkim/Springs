import type { ReadinessSlice } from '@/foundation/health';
import { supabase } from '@/lib/supabase';

export const assessmentReadinessSlice: ReadinessSlice = {
  domain: 'assessment',
  label: 'Assessment',
  checks: [
    {
      id: 'assessment.default-scale',
      label: 'A default grade scale exists',
      run: async () => {
        const { count } = await supabase
          .from('grade_scales')
          .select('id', { count: 'exact', head: true })
          .eq('is_default', true);
        return (count ?? 0) === 1;
      },
    },
    {
      id: 'assessment.current-exam',
      label: 'Current term has at least one exam',
      run: async () => {
        const { data } = await supabase.rpc('assessment_get_current_exam');
        return data !== null;
      },
    },
  ],
};