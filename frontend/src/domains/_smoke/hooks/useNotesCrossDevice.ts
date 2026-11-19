import { useCallback, useEffect, useState } from 'react';
import {
  useCrossDeviceBroadcast,
  useCrossDeviceEvent,
} from '@/foundation/realtime';

const EVENT = 'smoke.note.editing';

/**
 * Broadcasts an "editing" event when a note starts being edited, and
 * exposes whether another device is editing the same note.
 * Returns { otherEditingNoteId, broadcastEditing }.
 */
export function useNotesCrossDevice() {
  const broadcast = useCrossDeviceBroadcast();
  const [otherEditing, setOtherEditing] = useState<{ noteId: string; at: number } | null>(null);

  useCrossDeviceEvent(EVENT, (payload) => {
    const data = payload as { noteId: string; editing: boolean } | null;
    if (!data) return;
    if (data.editing) {
      setOtherEditing({ noteId: data.noteId, at: Date.now() });
    } else {
      setOtherEditing((cur) => (cur?.noteId === data.noteId ? null : cur));
    }
  });

  // Expire stale signals after 30s — other device might have disconnected.
  useEffect(() => {
    if (!otherEditing) return;
    const t = setTimeout(() => {
      setOtherEditing((cur) => (cur && Date.now() - cur.at > 30_000 ? null : cur));
    }, 30_000);
    return () => clearTimeout(t);
  }, [otherEditing]);

  const broadcastEditing = useCallback(
    (noteId: string, editing: boolean) => {
      broadcast(EVENT, { noteId, editing });
    },
    [broadcast],
  );

  return { otherEditing, broadcastEditing };
}