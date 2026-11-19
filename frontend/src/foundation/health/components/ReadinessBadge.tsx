import { CheckCircle, Warning, XCircle, Question, MinusCircle } from '@phosphor-icons/react';
import { cn } from '@/foundation/design/cn';
import type { ReadinessState } from '../types';

const META: Record<ReadinessState, { icon: JSX.Element; label: string; cls: string }> = {
  ready: {
    icon: <CheckCircle size={14} weight="fill" />,
    label: 'Ready',
    cls: 'text-state-ok',
  },
  'not-ready': {
    icon: <Warning size={14} weight="fill" />,
    label: 'Not ready',
    cls: 'text-brass',
  },
  error: {
    icon: <XCircle size={14} weight="fill" />,
    label: 'Error',
    cls: 'text-state-danger',
  },
  'not-applicable': {
    icon: <MinusCircle size={14} weight="regular" />,
    label: '—',
    cls: 'text-ink-faint',
  },
  unknown: {
    icon: <Question size={14} weight="regular" />,
    label: 'Unknown',
    cls: 'text-ink-faint',
  },
};

export function ReadinessBadge({ state }: { state: ReadinessState }) {
  const meta = META[state];
  return (
    <span className={cn('inline-flex items-center gap-1 text-caption', meta.cls)}>
      {meta.icon}
      {meta.label}
    </span>
  );
}