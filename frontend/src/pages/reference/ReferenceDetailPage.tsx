import { useState } from 'react';
import {  DownloadSimple, DotsThreeVertical, CheckCircle } from '@phosphor-icons/react';
import {
  PageHeader,
  Button,
  IconButton,
  StampBadge,
  TabBar,
  ContextMenu,
  SectionHeader,
  RuledRule,
  useToast,
} from '@/foundation/design';

const LEDGER = [
  { date: '2026-09-01', description: 'Term 1 tuition', amount: 25000 },
  { date: '2026-09-01', description: 'Lunch program', amount: 6000 },
  { date: '2026-09-15', description: 'Payment received — M-Pesa', amount: -15000 },
  { date: '2026-10-02', description: 'Payment received — Bank transfer', amount: -5000 },
];

export default function ReferenceDetailPage() {
  const [tab, setTab] = useState('statement');
  const toast = useToast();

  return (
    <div className="px-6 lg:px-10 py-10 max-w-5xl">
      <PageHeader
        title="Invoice #SSA-INV-2026-0147"
        subtitle="Amara Njoroge · G7A · Term 1 2026"
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Finance' },
          { label: 'Invoices' },
          { label: 'SSA-INV-2026-0147' },
        ]}
        actions={
          <>
            <PrintButton
              size="md"
              model={{
                title: 'Tax Invoice',
                subtitle: 'Amara Njoroge · G7A · Term 1 2026',
                reference: 'SSA-INV-2026-0147',
                meta: [
                  { label: 'Issued', value: '01 Sep 2026' },
                  { label: 'Due', value: '15 Sep 2026' },
                ],
                blocks: [
                  { type: 'heading', level: 2, text: 'Charges' },
                  {
                    type: 'table',
                    columns: [
                      { key: 'date', label: 'Date', mono: true },
                      { key: 'description', label: 'Description' },
                      { key: 'amount', label: 'Amount (KES)', align: 'right', mono: true },
                    ],
                    rows: LEDGER.map((r) => [r.date, r.description, r.amount > 0 ? r.amount.toLocaleString() : `(${Math.abs(r.amount).toLocaleString()})`]),
                    footerRow: ['', 'Balance due', '11,000'],
                    totalRow: true,
                  },
                  { type: 'divider' },
                  { type: 'paragraph', text: 'Thank you for your continued partnership with Suzzie Springs Academy.', emphasis: 'muted' },
                  { type: 'signature', label: 'Bursar', name: 'J. Mwangi', useSignaturePrimary: true },
                ],
                confidential: false,
              }}
            />
            <Button variant="secondary" size="md" onClick={() => toast.info('Preparing PDF export')}>
              <DownloadSimple size={16} weight="regular" />
              Export
            </Button>
            <ContextMenu
              trigger={
                <IconButton aria-label="More actions">
                  <DotsThreeVertical size={18} weight="bold" />
                </IconButton>
              }
              items={[
                { label: 'Record payment', onSelect: () => toast.info('Opens payment sheet') },
                { label: 'Apply discount', onSelect: () => toast.info('Requires finance.discount.manage') },
                { label: 'Cancel invoice', destructive: true, separatorBefore: true, onSelect: () => toast.info('Requires finance.invoice.cancel') },
              ]}
            />
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-8">
        <div>
          <TabBar
            active={tab}
            onChange={setTab}
            tabs={[
              { id: 'statement', label: 'Statement' },
              { id: 'payments', label: 'Payments' },
              { id: 'notes', label: 'Notes' },
            ]}
          />

          <div className="mt-6">
            {tab === 'statement' && (
              <div className="bg-paper-raised border border-line rounded-md">
                <table className="w-full">
                  <thead>
                    <tr className="bg-paper-sunk text-left">
                      <th className="px-4 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Date</th>
                      <th className="px-4 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Description</th>
                      <th className="px-4 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {LEDGER.map((row, i) => (
                      <tr key={i} className="border-t border-line">
                        <td className="px-4 py-3 text-small tabular text-ink-muted">{row.date}</td>
                        <td className="px-4 py-3 text-small text-ink">{row.description}</td>
                        <td className={`px-4 py-3 text-small tabular text-right ${row.amount > 0 ? 'text-ink' : 'text-state-ok'}`}>
                          {row.amount > 0 ? '' : '− '}KES {Math.abs(row.amount).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-line-strong bg-paper-sunk">
                      <td colSpan={2} className="px-4 py-3 text-small font-medium text-ink">
                        Balance due
                      </td>
                      <td className="px-4 py-3 text-small tabular text-right font-medium text-state-danger">
                        KES 11,000
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
            {tab === 'payments' && (
              <div className="text-small text-ink-muted bg-paper-raised border border-line rounded-md p-6">
                No payments recorded against this invoice yet.
              </div>
            )}
            {tab === 'notes' && (
              <div className="text-small text-ink-muted bg-paper-raised border border-line rounded-md p-6">
                Internal notes appear here. They are visible only to staff.
              </div>
            )}
          </div>
        </div>

        <aside className="flex flex-col gap-6">
          <div>
            <SectionHeader title="Status" />
            <div className="flex items-center gap-2">
              <StampBadge tone="warning" rotate>Partially paid</StampBadge>
            </div>
          </div>
          <RuledRule />
          <div>
            <SectionHeader title="Related" />
            <ul className="flex flex-col gap-2 text-small">
              <li>
                <a href="#" className="text-brass hover:underline">Fee statement for Term 1</a>
              </li>
              <li>
                <a href="#" className="text-brass hover:underline">Attendance summary</a>
              </li>
              <li>
                <a href="#" className="text-brass hover:underline">Supplementary — Prep</a>
              </li>
            </ul>
          </div>
          <RuledRule />
          <div>
            <SectionHeader title="Last action" />
            <div className="flex items-start gap-2 text-small text-ink-muted">
              <CheckCircle size={16} className="text-state-ok shrink-0 mt-0.5" />
              <span>Payment of KES 5,000 confirmed on 2 Oct 2026 by Bursar</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}