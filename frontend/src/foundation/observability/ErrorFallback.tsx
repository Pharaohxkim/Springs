import { useState } from 'react';
import { WarningCircle } from '@phosphor-icons/react';
import { Button } from '@/foundation/design/primitives/Button';
import { Modal } from '@/foundation/design/overlays/Modal';
import { Field } from '@/foundation/design/primitives/Field';
import { Textarea } from '@/foundation/design/primitives/Input';
import { useToast } from '@/foundation/design/overlays/Toast';
import { describeError, type CapturedError } from './errors';

interface ErrorFallbackProps {
  error: Error;
  captured: CapturedError | null;
  route: string;
  onRetry: () => void;
  fullScreen?: boolean;
}

export function ErrorFallback({
  error,
  captured,
  route,
  onRetry,
  fullScreen = false,
}: ErrorFallbackProps) {
  const [reportOpen, setReportOpen] = useState(false);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const toast = useToast();

  const referenceId = captured?.id ?? 'unknown';

  const handleSubmit = async () => {
    if (!captured || description.trim().length < 3) return;
    setSubmitting(true);
    try {
      await describeError(captured.id, description.trim());
      toast.success('Report sent', 'Thank you. The team will look into this.');
      setReportOpen(false);
      setDescription('');
    } catch (err) {
      toast.error('Could not send report', err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={
        fullScreen
          ? 'min-h-screen flex items-center justify-center bg-paper px-6 py-16'
          : 'min-h-[60vh] flex items-center justify-center px-6 py-16'
      }
    >
      <div className="max-w-lg w-full text-center">
        <WarningCircle size={48} weight="regular" className="text-state-danger mx-auto" />
        <h1 className="font-display text-h2 mt-4">Something went wrong</h1>
        <p className="text-small text-ink-muted mt-2">
          This page hit an unexpected error. Your data is safe — nothing was lost.
        </p>
        <p className="text-caption text-ink-faint mt-4 uppercase tracking-[0.06em]">
          Reference
        </p>
        <p className="text-caption tabular text-ink-muted select-all">{referenceId}</p>
        <p className="text-micro text-ink-faint mt-1">on {route}</p>

        <div className="flex flex-wrap items-center justify-center gap-3 mt-8">
          <Button variant="primary" onClick={onRetry}>
            Try again
          </Button>
          <Button
            variant="secondary"
            onClick={() => setReportOpen(true)}
            disabled={!captured}
          >
            Report problem
          </Button>
        </div>

        <details className="mt-8 text-left bg-paper-raised border border-line rounded-md p-4">
          <summary className="text-caption text-ink-muted cursor-pointer select-none">
            Technical details
          </summary>
          <pre className="text-micro text-ink-muted overflow-x-auto mt-2 whitespace-pre-wrap break-all">
            {error.message}
            {error.stack ? `\n\n${error.stack.split('\n').slice(0, 8).join('\n')}` : ''}
          </pre>
        </details>

        <Modal
          open={reportOpen}
          onOpenChange={setReportOpen}
          title="Report a problem"
          description="Tell us what you were doing. It helps us fix this faster."
          size="md"
          footer={
            <>
              <Button variant="ghost" onClick={() => setReportOpen(false)} disabled={submitting}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => void handleSubmit()}
                loading={submitting}
                disabled={description.trim().length < 3}
              >
                Send report
              </Button>
            </>
          }
        >
          <Field label="What were you doing?" required>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              placeholder="e.g. I was trying to export the student list to Excel"
              maxLength={1000}
            />
          </Field>
          <p className="text-caption text-ink-muted mt-2">
            Reference <span className="tabular">{referenceId}</span> is attached automatically.
          </p>
        </Modal>
      </div>
    </div>
  );
}