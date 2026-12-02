import type { ReadinessSlice } from '@/foundation/health';
import { supabase } from '@/lib/supabase';

export const teachingReadinessSlice: ReadinessSlice = {
  domain: 'teaching',
  label: 'Teaching',
  order: 30,
  actions: [
    {
      id: 'teaching.subjects-exist',
      label: 'At least one subject exists',
      permission: 'teaching.subject.read',
      check: async () => {
        const { count, error } = await supabase
          .from('subjects')
          .select('id', { count: 'exact', head: true })
          .eq('is_active', true);
        if (error) return { state: 'error', message: error.message };
        return count && count > 0
          ? { state: 'ready' }
          : { state: 'not-ready', message: 'No active subjects are configured.' };
      },
    },
    {
      id: 'teaching.grades-have-subjects',
      label: 'Every active grade has at least one subject',
      permission: 'teaching.subject.read',
      check: async () => {
        const { data, error } = await supabase.rpc('teaching_list_grade_subject_matrix');
        if (error) return { state: 'error', message: error.message };
        const matrix = data as {
          grades: Array<{ id: string }>;
          assignments: Array<{ grade_id: string }>;
        } | null;
        if (!matrix || !Array.isArray(matrix.grades) || !Array.isArray(matrix.assignments)) {
          return { state: 'error', message: 'The subject matrix response was invalid.' };
        }
        const assignedGrades = new Set(matrix.assignments.map((assignment) => assignment.grade_id));
        const allGradesAssigned = matrix.grades.every((grade) => assignedGrades.has(grade.id));
        return allGradesAssigned
          ? { state: 'ready' }
          : { state: 'not-ready', message: 'One or more active grades have no subjects.' };
      },
    },
  ],
};
