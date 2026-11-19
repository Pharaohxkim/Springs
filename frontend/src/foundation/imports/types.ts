import type { z } from 'zod';

export interface ImportColumn<T> {
  key: keyof T & string;
  label: string;
  required?: boolean;
  hint?: string;
}

export interface ImportDefinition<T> {
  /** Unique identifier, e.g. "students" or "opening_balances". */
  kind: string;
  /** Human label used in the wizard. */
  label: string;
  /** Description shown above the file uploader. */
  description?: string;
  /** Required columns (used to generate the CSV template). */
  columns: ImportColumn<T>[];
  /** Zod schema that validates a raw-parsed row. */
  schema: z.ZodType<T>;
  /** Parse the raw string-keyed row into the target type or throw a validation error. */
  parse: (raw: Record<string, string>) => T;
  /** Called once per valid row during commit. Throw to mark the row as failed. */
  commit: (row: T) => Promise<void>;
}

export type ImportRowState = 'pending' | 'valid' | 'invalid' | 'committing' | 'committed' | 'failed';

export interface ImportRow<T> {
  rowNumber: number;
  raw: Record<string, string>;
  parsed: T | null;
  error: string | null;
  state: ImportRowState;
}