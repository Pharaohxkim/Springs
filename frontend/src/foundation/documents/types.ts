export interface TableColumn {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
  mono?: boolean;
  width?: string;
}

export type DocumentBlock =
  | { type: 'paragraph'; text: string; emphasis?: 'normal' | 'strong' | 'muted' }
  | { type: 'heading'; level: 1 | 2 | 3; text: string }
  | {
      type: 'table';
      columns: TableColumn[];
      rows: string[][];
      footerRow?: string[];
      totalRow?: boolean;
    }
  | { type: 'kv'; items: { label: string; value: string; mono?: boolean }[] }
  | { type: 'spacer'; height: number }
  | { type: 'divider' }
  | { type: 'signature'; label: string; name?: string; useSignaturePrimary?: boolean }
  | { type: 'page-break' };

export interface DocumentModel {
  title: string;
  subtitle?: string;
  reference?: string;
  meta?: { label: string; value: string }[];
  blocks: DocumentBlock[];
  footer?: string;
  confidential?: boolean;
}