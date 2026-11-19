import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface MySession {
  id: string;
  device_id: string;
  status: 'active' | 'idle' | 'background' | 'revoked';
  started_at: string;
  last_heartbeat_at: string;
}

export function useMySessions() {
  return useQuery({
    queryKey: ['foundation', 'my-sessions'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_sessions')
        .select('id, device_id, status, started_at, last_heartbeat_at')
        .order('last_heartbeat_at', { ascending: false });
      if (error) throw error;
      return data as MySession[];
    },
    staleTime: 15_000,
  });
}