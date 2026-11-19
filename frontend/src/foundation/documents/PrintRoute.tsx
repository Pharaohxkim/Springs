import { useEffect, useState } from 'react';
import { useBranding } from '@/foundation/branding';
import { DocumentRenderer } from './DocumentRenderer';
import { readPrintDocument, readPrintReturn, clearPrint } from './print';
import type { DocumentModel } from './types';

export default function PrintRoute() {
  const branding = useBranding();
  const [model, setModel] = useState<DocumentModel | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const m = readPrintDocument();
    if (!m) {
      setMissing(true);
      return;
    }
    setModel(m);
  }, []);

  useEffect(() => {
    if (!model) return;

    // Wait for fonts + images before printing.
    const doPrint = async () => {
      try {
        // Give the browser one frame to lay out
        await new Promise((r) => requestAnimationFrame(() => r(null)));
        await new Promise((r) => setTimeout(r, 150));
        window.print();
      } catch {
        // Non-fatal — user can press Ctrl/Cmd+P
      }
    };

    const onAfterPrint = () => {
      const returnPath = readPrintReturn();
      clearPrint();
      window.location.href = returnPath;
    };

    const t = setTimeout(() => void doPrint(), 200);
    window.addEventListener('afterprint', onAfterPrint);

    return () => {
      clearTimeout(t);
      window.removeEventListener('afterprint', onAfterPrint);
    };
  }, [model]);

  if (missing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper px-6">
        <div className="max-w-sm text-center">
          <h1 className="font-display text-h2">Print failed</h1>
          <p className="text-small text-ink-muted mt-2">
            The document could not be loaded. Go back and try again.
          </p>
          <button
            type="button"
            onClick={() => (window.location.href = readPrintReturn())}
            className="mt-6 text-small text-brass hover:underline"
          >
            Return
          </button>
        </div>
      </div>
    );
  }

  if (!model) return null;

  return (
    <>
      <style>{`
        @media print {
          @page { size: A4; margin: 15mm; }
          body { background: #FAF7F0 !important; }
          .print-actions { display: none !important; }
        }
      `}</style>

      <div className="min-h-screen bg-paper-sunk print:bg-[#FAF7F0] py-8 print:py-0">
        <div className="print-actions max-w-[820px] mx-auto mb-4 flex justify-end gap-2 px-4">
          <button
            type="button"
            onClick={() => window.print()}
            className="text-small px-4 py-2 rounded-md bg-petrol text-ink-inverse font-medium"
          >
            Print
          </button>
          <button
            type="button"
            onClick={() => {
              const returnPath = readPrintReturn();
              clearPrint();
              window.location.href = returnPath;
            }}
            className="text-small px-4 py-2 rounded-md border border-line text-ink bg-paper-raised"
          >
            Close
          </button>
        </div>

        <DocumentRenderer model={model} branding={branding} />
      </div>
    </>
  );
}