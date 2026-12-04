import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface MyScope {
  is_admin: boolean;
  is_scoped: boolean;
  is_self_only: boolean;
  stream_ids: string[];
  class_teacher_stream_ids: string[];
  subject_teacher_stream_ids: string[];
  student_ids: string[];
  subject_ids: string[];
  staff_record_id: string | null;
  role_labels: string[];
  display_name: string | null;
}

export interface MyScopeResult {
  scope: MyScope | null;
  isLoading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isMyScope(value: unknown): value is MyScope {
  if (!isRecord(value)) return false;
  return (
    typeof value.is_admin === 'boolean' &&
    typeof value.is_scoped === 'boolean' &&
    typeof value.is_self_only === 'boolean' &&
    isStringArray(value.stream_ids) &&
    isStringArray(value.class_teacher_stream_ids) &&
    isStringArray(value.subject_teacher_stream_ids) &&
    isStringArray(value.student_ids) &&
    isStringArray(value.subject_ids) &&
    (typeof value.staff_record_id === 'string' || value.staff_record_id === null) &&
    isStringArray(value.role_labels) &&
    (typeof value.display_name === 'string' || value.display_name === null)
  );
}

export function useMyScope(): MyScopeResult {
  const query = useQuery<MyScope>({
    queryKey: ['foundation', 'my-scope'],
    queryFn: async () => {
      const result = await supabase.rpc('identity_get_my_scope');
      if (result.error) throw new Error(result.error.message);
      const response: unknown = result.data;
      if (!isMyScope(response)) {
        if (
          isRecord(response) &&
          (!isStringArray(response.class_teacher_stream_ids) ||
            !isStringArray(response.subject_teacher_stream_ids))
        ) {
          throw new TypeError(
            'Role scope is missing teacher stream scopes. Apply Supabase migration 0039_role_scope_boundaries.sql, then reload.',
          );
        }
        throw new TypeError('Role scope response is invalid.');
      }
      return response;
    },
    staleTime: 60_000,
    retry: 1,
  });

  return {
    scope: query.data ?? null,
    isLoading: query.isLoading,
    error: query.error,
    refetch: async () => {
      await query.refetch();
    },
  };
}