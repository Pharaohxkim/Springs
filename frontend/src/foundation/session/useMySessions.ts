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
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session) throw new Error('A signed-in user is required to load sessions.');

      const { data, error } = await supabase
        .from('user_sessions')
        .select('id, device_id, status, started_at, last_heartbeat_at')
        .eq('user_id', session.user.id)
        .order('last_heartbeat_at', { ascending: false });
      if (error) throw error;
      return data;
    },
    staleTime: 15_000,
  });
}