import type { ReadinessSlice } from '@/foundation/health';
import { supabase } from '@/lib/supabase';

export const attendanceReadinessSlice: ReadinessSlice = {
  domain: 'attendance',
  label: 'Attendance',
  checks: [
    {
      id: 'attendance.settings-present',
      label: 'Attendance settings seeded',
      run: async () => {
        const { data, error } = await supabase
          .from('attendance_settings')
          .select('id')
          .eq('id', 1)
          .maybeSingle();
        if (error) return false;
        return data !== null;
      },
    },
  ],
};