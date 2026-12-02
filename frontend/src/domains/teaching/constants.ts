/** Curated palette matching the Register design language.
 *  Muted, distinguishable on paper, brass, and petrol backgrounds. */
export const SUBJECT_COLORS: string[] = [
  '#4A6FA5', '#5C9E8F', '#A0563C', '#7A5AA0',
  '#3E7B5C', '#B5833E', '#8B5A8B', '#4B7A9E',
  '#7C6A3F', '#9E5B6E', '#5A7B9E', '#6B8B5C',
];

export const GRADE_BANDS = [
  { code: 'pre_primary', label: 'Pre-Primary', sequences: [1, 2, 3] },
  { code: 'lower_primary', label: 'Lower Primary', sequences: [4, 5, 6] },
  { code: 'upper_primary', label: 'Upper Primary', sequences: [7, 8, 9] },
  { code: 'junior_secondary', label: 'Junior Secondary', sequences: [10, 11, 12] },
] as const;

export function bandForSequence(sequence: number): string | null {
  for (const band of GRADE_BANDS) {
    if ((band.sequences as readonly number[]).includes(sequence)) return band.code;
  }
  return null;
}

// Append:

export const DAY_LABELS: Record<number, string> = {
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
  7: 'Sunday',
};

export const DAY_SHORT: Record<number, string> = {
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
  7: 'Sun',
};

export function recommendedStrategy(gradeSequence: number | null | undefined): 'class_teacher_clustered' | 'conflict_free' {
  if (gradeSequence != null && gradeSequence <= 3) return 'class_teacher_clustered';
  return 'conflict_free';
}

export const ROOM_TYPES: Array<'classroom' | 'lab' | 'hall' | 'outdoor' | 'other'> = [
  'classroom', 'lab', 'hall', 'outdoor', 'other',
];

export const ROOM_TYPE_LABELS: Record<string, string> = {
  classroom: 'Classroom',
  lab: 'Laboratory',
  hall: 'Hall',
  outdoor: 'Outdoor',
  other: 'Other',
};