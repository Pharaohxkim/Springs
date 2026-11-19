import { DownloadSimple, CaretDown, FilePdf, FileCsv, FileXls } from '@phosphor-icons/react';
import { useState } from 'react';
import { Button } from '@/foundation/design/primitives/Button';
import { Popover } from '@/foundation/design/overlays/Popover';
import { useToast } from '@/foundation/design/overlays/Toast';
import { useDownloadFromJob } from '@/foundation/jobs';
import { downloadCsv } from './csv';
import type { CsvExportModel, PdfExportModel, XlsxExportModel } from './types';

interface ExportButtonProps {
  label?: string;
  pdf?: PdfExportModel;
  xlsx?: XlsxExportModel;
  csv?: CsvExportModel;
}

export function ExportButton({ label = 'Export', pdf, xlsx, csv }: ExportButtonProps) {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const download = useDownloadFromJob();

  const handleCsv = () => {
    if (!csv) return;
    setOpen(false);
    try {
      downloadCsv(csv);
      toast.success('Exported', `${csv.filename} downloaded.`);
    } catch (err) {
      toast.error('Export failed', err instanceof Error ? err.message : 'Unknown error');
    }
  };

  const handlePdf = () => {
    if (!pdf) return;
    setOpen(false);
    download.mutate(
      {
        kind: 'render_pdf',
        params: { document: pdf.document },
        filename: pdf.filename.endsWith('.pdf') ? pdf.filename : `${pdf.filename}.pdf`,
      },
      {
        onSuccess: () => toast.success('Exported', 'PDF downloaded.'),
        onError: (err) => toast.error('Export failed', err.message),
      },
    );
  };

  const handleXlsx = () => {
    if (!xlsx) return;
    setOpen(false);
    download.mutate(
      {
        kind: 'render_xlsx',
        params: {
          sheetName: xlsx.sheetName,
          columns: xlsx.columns,
          rows: xlsx.rows,
        },
        filename: xlsx.filename.endsWith('.xlsx') ? xlsx.filename : `${xlsx.filename}.xlsx`,
      },
      {
        onSuccess: () => toast.success('Exported', 'XLSX downloaded.'),
        onError: (err) => toast.error('Export failed', err.message),
      },
    );
  };

  const any = pdf || xlsx || csv;
  if (!any) return null;

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant="secondary" disabled={download.isPending}>
          <DownloadSimple size={16} weight="regular" />
          {download.isPending ? 'Preparing…' : label}
          <CaretDown size={12} weight="bold" />
        </Button>
      }
    >
      <div className="flex flex-col gap-0.5 min-w-[160px]">
        {pdf && (
          <button
            type="button"
            onClick={handlePdf}
            className="flex items-center gap-2 px-3 py-2 rounded-sm text-small text-ink hover:bg-paper-sunk text-left"
          >
            <FilePdf size={16} className="text-state-danger" />
            PDF
          </button>
        )}
        {xlsx && (
          <button
            type="button"
            onClick={handleXlsx}
            className="flex items-center gap-2 px-3 py-2 rounded-sm text-small text-ink hover:bg-paper-sunk text-left"
          >
            <FileXls size={16} className="text-state-ok" />
            XLSX
          </button>
        )}
        {csv && (
          <button
            type="button"
            onClick={handleCsv}
            className="flex items-center gap-2 px-3 py-2 rounded-sm text-small text-ink hover:bg-paper-sunk text-left"
          >
            <FileCsv size={16} className="text-petrol" />
            CSV
          </button>
        )}
      </div>
    </Popover>
  );
}