import { DownloadSimple, ArrowClockwise } from '@phosphor-icons/react';
import { Button } from '@/foundation/design';
import { useSignedReportCardUrl } from '../../hooks';

export interface ReportCardDownloadButtonProps {
  instanceId: string;
  size?: 'sm' | 'md';
  variant?: 'primary' | 'secondary' | 'ghost';
}

export function ReportCardDownloadButton({
  instanceId,
  size = 'md',
  variant = 'secondary',
}: ReportCardDownloadButtonProps) {
  const { ready, url, isLoading, refetch } = useSignedReportCardUrl(instanceId);

  if (isLoading) {
    return (
      <Button variant={variant} size={size} disabled>
        Loading…
      </Button>
    );
  }

  if (!ready) {
    return (
      <Button variant="ghost" size={size} onClick={refetch} title="PDF generating">
        <ArrowClockwise size={14} weight="bold" />
        Generating…
      </Button>
    );
  }

  if (!url) {
    return (
      <Button variant="ghost" size={size} onClick={refetch}>
        <ArrowClockwise size={14} weight="bold" />
        Retry
      </Button>
    );
  }

  return (
    <a href={url} target="_blank" rel="noreferrer" download>
      <Button variant={variant} size={size}>
        <DownloadSimple size={14} weight="bold" />
        Download PDF
      </Button>
    </a>
  );
}