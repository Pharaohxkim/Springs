import type { Branding } from '@/foundation/branding/types';
import type { DocumentBlock, DocumentModel, TableColumn } from './types';

interface DocumentRendererProps {
  model: DocumentModel;
  branding: Branding;
}

export function DocumentRenderer({ model, branding }: DocumentRendererProps) {
  return (
    <article className="document bg-paper-raised text-ink px-12 py-10 mx-auto max-w-[820px] print:bg-[#FAF7F0] print:shadow-none">
      <DocumentHeader model={model} branding={branding} />

      <div className="mt-8">
        {model.blocks.map((block, i) => (
          <BlockRenderer key={i} block={block} branding={branding} />
        ))}
      </div>

      <DocumentFooter model={model} branding={branding} />
    </article>
  );
}

function DocumentHeader({ model, branding }: { model: DocumentModel; branding: Branding }) {
  return (
    <header className="border-b-2 border-brass pb-6 mb-8">
      <div className="flex items-start justify-between gap-6">
        <div className="flex items-start gap-4">
          {branding.crestUrl && (
            <img
              src={branding.crestUrl}
              alt=""
              className="h-16 w-16 object-contain"
              crossOrigin="anonymous"
            />
          )}
          <div>
            <p className="font-display text-h3 text-petrol">{branding.schoolName}</p>
            {branding.motto && (
              <p className="text-caption italic text-ink-muted mt-0.5">{branding.motto}</p>
            )}
            <div className="text-micro text-ink-muted mt-1 space-y-0.5">
              {branding.address && <p>{branding.address}</p>}
              <p>
                {[branding.phone, branding.email].filter(Boolean).join(' · ') || '\u00A0'}
              </p>
            </div>
          </div>
        </div>
        {model.meta && model.meta.length > 0 && (
          <dl className="text-micro text-right space-y-0.5 min-w-[160px]">
            {model.meta.map((m, i) => (
              <div key={i} className="flex justify-end gap-2">
                <dt className="text-ink-muted uppercase tracking-[0.06em]">{m.label}</dt>
                <dd className="tabular text-ink">{m.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      <div className="mt-6">
        <h1 className="font-display text-h2 text-ink">{model.title}</h1>
        {model.subtitle && <p className="text-small text-ink-muted mt-1">{model.subtitle}</p>}
        {model.reference && (
          <p className="text-caption tabular text-ink-muted mt-1">{model.reference}</p>
        )}
      </div>
    </header>
  );
}

function DocumentFooter({ model, branding }: { model: DocumentModel; branding: Branding }) {
  const now = new Date().toLocaleString('en-GB', {
    timeZone: 'Africa/Nairobi',
    dateStyle: 'long',
    timeStyle: 'short',
  });

  return (
    <footer className="mt-12 pt-4 border-t border-line text-micro text-ink-muted flex items-center justify-between gap-4">
      <div>
        <p>{branding.schoolName}</p>
        {model.footer && <p className="mt-0.5">{model.footer}</p>}
        {model.confidential && (
          <p className="text-state-danger mt-1 uppercase tracking-[0.08em]">Confidential</p>
        )}
      </div>
      <div className="text-right">
        <p>Generated {now} EAT</p>
      </div>
    </footer>
  );
}

function BlockRenderer({ block, branding }: { block: DocumentBlock; branding: Branding }) {
  switch (block.type) {
    case 'paragraph': {
      const cls =
        block.emphasis === 'strong'
          ? 'text-body font-medium text-ink'
          : block.emphasis === 'muted'
          ? 'text-small text-ink-muted'
          : 'text-body text-ink';
      return <p className={`${cls} mb-3 leading-relaxed whitespace-pre-wrap`}>{block.text}</p>;
    }
    case 'heading': {
      const size =
        block.level === 1 ? 'text-h2' : block.level === 2 ? 'text-h3' : 'text-h4';
      return <h2 className={`font-display ${size} text-ink mt-6 mb-3`}>{block.text}</h2>;
    }
    case 'table':
      return <BlockTable columns={block.columns} rows={block.rows} footerRow={block.footerRow} totalRow={block.totalRow} />;
    case 'kv':
      return (
        <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1.5 mb-4 text-small">
          {block.items.map((item, i) => (
            <div key={i} className="contents">
              <dt className="text-ink-muted">{item.label}</dt>
              <dd className={item.mono ? 'tabular text-ink' : 'text-ink'}>{item.value}</dd>
            </div>
          ))}
        </dl>
      );
    case 'spacer':
      return <div style={{ height: block.height }} />;
    case 'divider':
      return <hr className="border-line my-6" />;
    case 'signature': {
      const sigUrl = block.useSignaturePrimary ? branding.signaturePrimaryUrl : branding.signatureSecondaryUrl;
      return (
        <div className="mt-10">
          {sigUrl && <img src={sigUrl} alt="" className="h-12 object-contain mb-2" crossOrigin="anonymous" />}
          <div className="border-t border-ink w-56 mb-1" />
          <p className="text-small text-ink">{block.name ?? '\u00A0'}</p>
          <p className="text-caption text-ink-muted">{block.label}</p>
        </div>
      );
    }
    case 'page-break':
      return <div style={{ breakAfter: 'page' }} className="print:block" />;
  }
}

function BlockTable({
  columns,
  rows,
  footerRow,
  totalRow,
}: {
  columns: TableColumn[];
  rows: string[][];
  footerRow?: string[];
  totalRow?: boolean;
}) {
  return (
    <table className="w-full text-small mb-4">
      <thead>
        <tr className="border-b border-line-strong">
          {columns.map((col) => (
            <th
              key={col.key}
              className={`py-2 px-2 text-micro uppercase tracking-[0.06em] text-ink-muted font-medium ${
                col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
              }`}
              style={{ width: col.width }}
            >
              {col.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i} className="border-b border-line last:border-b-0">
            {row.map((cell, j) => {
              const col = columns[j];
              const align =
                col?.align === 'right' ? 'text-right' : col?.align === 'center' ? 'text-center' : 'text-left';
              const mono = col?.mono ? 'tabular' : '';
              return (
                <td key={j} className={`py-2 px-2 text-ink ${align} ${mono}`}>
                  {cell}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
      {footerRow && (
        <tfoot>
          <tr className={totalRow ? 'border-t-2 border-line-strong bg-paper-sunk' : 'border-t border-line'}>
            {footerRow.map((cell, j) => {
              const col = columns[j];
              const align =
                col?.align === 'right' ? 'text-right' : col?.align === 'center' ? 'text-center' : 'text-left';
              const mono = col?.mono ? 'tabular' : '';
              const bold = totalRow ? 'font-medium' : '';
              return (
                <td key={j} className={`py-2 px-2 text-ink ${align} ${mono} ${bold}`}>
                  {cell}
                </td>
              );
            })}
          </tr>
        </tfoot>
      )}
    </table>
  );
}