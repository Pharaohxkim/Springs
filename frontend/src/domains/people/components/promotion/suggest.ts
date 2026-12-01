import type { AcademicStreamListItem, AcademicGrade } from '@/domains/academic';
import type { PromotionCandidate, PromotionPlanInput } from '../../types';

/**
 * Extract the "suffix" of a stream name relative to its grade name.
 * "Grade 5 · A" (grade "Grade 5") → "A"
 * "Grade 5 - North" (grade "Grade 5") → "North"
 * "Grade 5A" (grade "Grade 5") → "A" (best-effort)
 * "Foobar" → "" (no match, treat as suffix "")
 */
export function extractStreamSuffix(streamName: string, gradeName: string): string {
  const name = streamName.trim();
  const grade = gradeName.trim();
  if (!name.toLowerCase().startsWith(grade.toLowerCase())) return '';
  const rest = name.slice(grade.length).replace(/^[\s·\-_]+/, '').trim();
  return rest;
}

/**
 * Build a suggested plan for a candidate set:
 *   - if next grade exists → promote to matching stream (same suffix) or null target
 *   - if no next grade → graduate
 */
export function suggestPlan(
  candidates: PromotionCandidate[],
  targetStreams: AcademicStreamListItem[],
  allGrades: AcademicGrade[],
): PromotionPlanInput[] {
  const nextSeq = new Map<number, number>();
  const sortedGrades = [...allGrades].sort((a, b) => a.sequence - b.sequence);
  for (let i = 0; i < sortedGrades.length - 1; i++) {
    const grade = sortedGrades[i];
    const nextGrade = sortedGrades[i + 1];
    if (grade && nextGrade) nextSeq.set(grade.sequence, nextGrade.sequence);
  }

  // Group target streams by (grade_id, suffix)
  const targetByGradeAndSuffix = new Map<string, AcademicStreamListItem[]>();
  for (const ts of targetStreams) {
    const suffix = extractStreamSuffix(ts.name, ts.grade_name);
    const key = `${ts.grade_id}::${suffix.toLowerCase()}`;
    const arr = targetByGradeAndSuffix.get(key) ?? [];
    arr.push(ts);
    targetByGradeAndSuffix.set(key, arr);
  }

  const byGradeSeq = new Map<number, AcademicGrade>();
  for (const g of allGrades) byGradeSeq.set(g.sequence, g);

  return candidates.map((c) => {
    const suffix = extractStreamSuffix(c.current_stream_name, c.current_grade_name);
    const nextSequence = nextSeq.get(c.current_grade_sequence);

    if (nextSequence === undefined) {
      // No next grade → graduate
      return {
        student_id: c.student_id,
        from_stream_id: c.current_stream_id,
        to_stream_id: null,
        notes: 'Graduate (highest grade)',
      };
    }

    const nextGrade = byGradeSeq.get(nextSequence);
    if (!nextGrade) {
      return {
        student_id: c.student_id,
        from_stream_id: c.current_stream_id,
        to_stream_id: null,
        notes: 'No next grade configured',
      };
    }

    const key = `${nextGrade.id}::${suffix.toLowerCase()}`;
    const matches = targetByGradeAndSuffix.get(key) ?? [];

    const firstMatch = matches[0];
    if (matches.length === 1 && firstMatch) {
      return {
        student_id: c.student_id,
        from_stream_id: c.current_stream_id,
        to_stream_id: firstMatch.id,
        notes: null,
      };
    }

    if (matches.length === 0 || !firstMatch) {
      return {
        student_id: c.student_id,
        from_stream_id: c.current_stream_id,
        to_stream_id: null,
        notes: `No matching stream in ${nextGrade.name} (suffix "${suffix}")`,
      };
    }

    // Multiple matches — pick the first, admin will confirm
    return {
      student_id: c.student_id,
      from_stream_id: c.current_stream_id,
      to_stream_id: firstMatch.id,
      notes: `Multiple matches in ${nextGrade.name}; verify target`,
    };
  });
}