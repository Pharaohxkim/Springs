import { WarningCircle, ArrowClockwise } from '@phosphor-icons/react';
import { Button } from '../primitives/Button';

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({ title = 'Something went wrong', message, onRetry }: ErrorStateProps) {
  return (
    <div role="alert" className="flex flex-col items-center text-center py-16 px-6 rounded-md border border-state-danger/30 bg-paper-raised">
      <WarningCircle size={40} weight="regular" className="text-state-danger" />
      <h3 className="font-display text-h3 text-ink mt-4">{title}</h3>
      <p className="text-small text-ink-muted mt-2 max-w-md">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-6">
          <ArrowClockwise size={14} weight="bold" />
          Try again
        </Button>
      )}
    </div>
  );
}