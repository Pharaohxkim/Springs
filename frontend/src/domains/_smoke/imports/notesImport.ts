import { z } from 'zod';
import type { ImportDefinition } from '@/foundation/imports';
import { supabase } from '@/lib/supabase';

interface NoteImport {
  title: string;
  body: string;
}

export const notesImport: ImportDefinition<NoteImport> = {
  kind: 'smoke_notes',
  label: 'Notes',
  description: 'Import a batch of notes. Each row is validated before commit.',
  columns: [
    { key: 'title', label: 'Title', required: true },
    { key: 'body', label: 'Body' },
  ],
  schema: z.object({
    title: z.string().min(1, 'Title is required').max(200),
    body: z.string(),
  }),
  parse: (raw) => ({
    title: raw['Title'] ?? raw['title'] ?? '',
    body: raw['Body'] ?? raw['body'] ?? '',
  }),
  commit: async (row) => {
    const { error } = await supabase.rpc('create_smoke_note', {
      p_title: row.title,
      p_body: row.body,
    });
    if (error) throw new Error(error.message);
  },
};