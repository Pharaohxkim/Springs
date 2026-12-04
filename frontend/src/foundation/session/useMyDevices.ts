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
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session) throw new Error('A signed-in user is required to load devices.');

      const { data, error } = await supabase
        .from('user_devices')
        .select('id, device_id, label, kind, last_seen_at, revoked_at')
        .eq('user_id', session.user.id)
        .order('last_seen_at', { ascending: false });
      if (error) throw error;
      return data;
    },
    staleTime: 30_000,
  });
}