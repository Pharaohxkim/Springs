import { useState, type FormEvent } from 'react';
import { useNotes, useCreateNote, useUpdateNote, useDeleteNote } from '../hooks/useNotes';
import { Button } from '@/foundation/design';
import { PrintButton } from '@/foundation/documents';
import { ExportButton } from '@/foundation/export';
import { ImportWizard } from '@/foundation/imports';
import { buildNotesReport } from '../documents/exampleDocument';
import { notesCsv, notesXlsx } from '../exports/notesExport';
import { notesImport } from '../imports/notesImport';
import { useNotesCrossDevice } from '../hooks/useNotesCrossDevice';

export default function SmokePage() {
  const { data: notes = [], isLoading, isError, refetch } = useNotes();
  const createNote = useCreateNote();
  const updateNote = useUpdateNote();
  const deleteNote = useDeleteNote();

  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [editing, setEditing] = useState<{ id: string; title: string; body: string } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const { otherEditing, broadcastEditing } = useNotesCrossDevice();

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    createNote.mutate({ title: newTitle, body: newBody });
    setNewTitle('');
    setNewBody('');
  };

  const handleSaveEdit = (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    updateNote.mutate(editing);
    broadcastEditing(editing.id, false);
    setEditing(null);
  };

  return (
    <div className="px-6 lg:px-10 py-10 max-w-3xl">
      <header className="mb-8">
        <p className="text-caption uppercase tracking-[0.08em] text-ink-muted">Foundation smoke test</p>
        <h1 className="font-display text-h1 mt-2">Notes</h1>
        <div className="h-px w-16 bg-petrol mt-4" />
        <p className="text-body text-ink-muted mt-4">
          A throwaway domain used to prove the offline engine. Create, edit, and delete while offline
          — changes queue and replay when you reconnect.
        </p>

        <div className="flex flex-wrap gap-2">
          <PrintButton model={buildNotesReport(notes)} />
          <ExportButton
            pdf={{ filename: `notes-${Date.now()}.pdf`, document: buildNotesReport(notes) }}
            xlsx={notesXlsx(notes)}
            csv={notesCsv(notes)}
          />
          <Button variant="secondary" onClick={() => setImportOpen(true)}>
            Import
          </Button>
        </div>
        
        <ImportWizard
          open={importOpen}
          onOpenChange={(o) => {
            setImportOpen(o);
            if (!o) void refetch();
          }}
          definition={notesImport}
        />
      </header>

      <form onSubmit={handleCreate} className="bg-paper-raised border border-line rounded-md p-4 mb-8 flex flex-col gap-3">
        <input
          type="text"
          placeholder="Title"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          className="bg-paper-sunk text-ink text-body px-3 py-2 rounded-sm border border-line focus:border-petrol focus:outline-none"
        />
        <textarea
          placeholder="Body (optional)"
          value={newBody}
          onChange={(e) => setNewBody(e.target.value)}
          rows={2}
          className="bg-paper-sunk text-ink text-body px-3 py-2 rounded-sm border border-line focus:border-petrol focus:outline-none"
        />
        <button
          type="submit"
          disabled={!newTitle.trim() || createNote.isPending}
          className="press self-start bg-petrol text-ink-inverse text-small font-medium px-5 py-2 rounded-md hover:bg-petrol-hover disabled:opacity-50"
        >
          Add note
        </button>
      </form>

      {isLoading && <p className="text-small text-ink-muted">Loading…</p>}
      {isError && (
        <div className="text-small text-state-danger">
          Could not load notes. <button className="underline" onClick={() => void refetch()}>Retry</button>
        </div>
      )}
      {!isLoading && notes.length === 0 && (
        <p className="text-small text-ink-muted">No notes yet.</p>
      )}

      {otherEditing && (
        <div className="bg-brass-soft border border-brass rounded-md px-4 py-2.5 mb-4 text-small text-[#7A5525]">
          Another device is editing a note right now.
        </div>
      )}

      <ul className="flex flex-col gap-2">
        {notes.map((note) => (
          <li key={note.id} className="bg-paper-raised border border-line rounded-md px-4 py-3">
            {editing?.id === note.id ? (
              <form onSubmit={handleSaveEdit} className="flex flex-col gap-2">
                <input
                  type="text"
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="bg-paper-sunk text-ink text-body px-3 py-2 rounded-sm border border-line focus:border-petrol focus:outline-none"
                />
                <textarea
                  value={editing.body}
                  onChange={(e) => setEditing({ ...editing, body: e.target.value })}
                  rows={2}
                  className="bg-paper-sunk text-ink text-body px-3 py-2 rounded-sm border border-line focus:border-petrol focus:outline-none"
                />
                <div className="flex gap-3">
                  <button type="submit" className="text-small text-brass hover:underline">Save</button>
                  <button
                    type="button"
                    onClick={() => {
                      broadcastEditing(editing.id, false);
                      setEditing(null);
                    }}
                    className="text-small text-ink-muted hover:text-ink"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="flex items-baseline justify-between gap-4">
                  <h2 className="text-h4">{note.title}</h2>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        broadcastEditing(note.id, true);
                        setEditing({ id: note.id, title: note.title, body: note.body });
                      }}
                      className="text-caption text-brass hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteNote.mutate({ id: note.id })}
                      className="text-caption text-state-danger hover:underline"
                    >
                      Delete
                    </button>
                  </div>
                </div>
                {note.body && <p className="text-small text-ink-muted mt-1 whitespace-pre-wrap">{note.body}</p>}
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}