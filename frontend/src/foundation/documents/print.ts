import type { DocumentModel } from './types';

const PRINT_KEY = 'print:document';
const RETURN_KEY = 'print:return';

/**
 * Serializes a DocumentModel and navigates to the print route.
 * The print route reads it, renders, calls window.print(), and
 * navigates back to the return path on completion.
 */
export function triggerPrint(model: DocumentModel): void {
  sessionStorage.setItem(PRINT_KEY, JSON.stringify(model));
  sessionStorage.setItem(RETURN_KEY, window.location.pathname + window.location.search);
  window.location.href = '/print/document';
}

export function readPrintDocument(): DocumentModel | null {
  const raw = sessionStorage.getItem(PRINT_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as DocumentModel;
  } catch {
    return null;
  }
}

export function readPrintReturn(): string {
  return sessionStorage.getItem(RETURN_KEY) ?? '/';
}

export function clearPrint(): void {
  sessionStorage.removeItem(PRINT_KEY);
  sessionStorage.removeItem(RETURN_KEY);
}