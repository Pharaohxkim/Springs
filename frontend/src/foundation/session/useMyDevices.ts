import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface MyDevice {
  id: string;
  device_id: string;
  label: string;
  kind: 'phone' | 'tablet' | 'desktop';
  last_seen_at: string;
  revoked_at: string | null;
}

export function useMyDevices() {
  return useQuery({
    queryKey: ['foundation', 'my-devices'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_devices')
        .select('id, device_id, label, kind, last_seen_at, revoked_at')
        .order('last_seen_at', { ascending: false });
      if (error) throw error;
      return data as MyDevice[];
    },
    staleTime: 30_000,
  });
}