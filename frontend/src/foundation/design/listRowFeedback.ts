import { cn } from './cn';

interface ListRowFeedbackOptions {
  active?: boolean;
  selected?: boolean;
}

export function listRowFeedback({
  active = false,
  selected = false,
}: ListRowFeedbackOptions = {}): string {
  const stateClasses = selected
    ? 'bg-brass-soft hover:bg-brass-soft focus-within:bg-brass-soft'
    : active
      ? 'bg-petrol/8 hover:bg-petrol/12 focus-within:bg-petrol/12'
      : 'hover:bg-paper-sunk/50 focus-within:bg-paper-sunk/50';

  return cn(
    'transition-colors duration-fast ease-standard motion-reduce:transition-none',
    stateClasses,
  );
}
