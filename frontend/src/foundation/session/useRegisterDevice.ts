import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { getOrCreateDeviceId, detectDeviceKind } from './device';

export function useRegisterDevice() {
  return useMutation({
    mutationFn: async (input: { label: string; capabilities?: Record<string, unknown> }) => {
      const deviceId = getOrCreateDeviceId();
      const kind = detectDeviceKind();
      const { data, error } = await supabase.rpc('register_device', {
        p_device_id: deviceId,
        p_label: input.label,
        p_kind: kind,
        p_capabilities: input.capabilities ?? {},
      });
      if (error) throw error;
      return data as string;
    },
  });
}