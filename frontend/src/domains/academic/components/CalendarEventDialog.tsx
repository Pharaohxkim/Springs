// the events dialog for view and create
import { useEffect, useState } from 'react';
import { Dialog } from './Dialog';
import { useEventTypes, useGrades, useStreams, useCreateCalendarEvent, useUpdateCalendarEvent, useDeleteCalendarEvent } from '../hooks';
import type { CalendarEvent, CalendarEventVisibility } from '../types';
import { formatLocalDateKey } from '../formatters';

export interface CalendarEventDialogProps {
  open: boolean;
  onClose: () => void;
  yearId: string;
  yearLocked: boolean;
  defaultDate?: string;
  existing?: CalendarEvent | null;
}

export function CalendarEventDialog({
  open,
  onClose,
  yearId,
  yearLocked,
  defaultDate,
  existing,
}: CalendarEventDialogProps) {
  const eventTypes = useEventTypes();
  const grades = useGrades();
  const streams = useStreams({ year_id: yearId, active: true });
  const create = useCreateCalendarEvent();
  const update = useUpdateCalendarEvent();
  const del = useDeleteCalendarEvent();

  const [eventTypeId, setEventTypeId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [allDay, setAllDay] = useState(true);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [gradeId, setGradeId] = useState('');
  const [streamId, setStreamId] = useState('');
  const [visibility, setVisibility] = useState<CalendarEventVisibility>('all');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (existing) {
      setEventTypeId(existing.event_type_id);
      setTitle(existing.title);
      setDescription(existing.description ?? '');
      setStartDate(existing.start_date);
      setEndDate(existing.end_date);
      setAllDay(existing.all_day);
      setStartTime(existing.start_time ?? '');
      setEndTime(existing.end_time ?? '');
      setGradeId(existing.grade_id ?? '');
      setStreamId(existing.stream_id ?? '');
      setVisibility(existing.visibility);
    } else {
      const d = defaultDate ?? formatLocalDateKey(new Date());
      setEventTypeId('');
      setTitle('');
      setDescription('');
      setStartDate(d);
      setEndDate(d);
      setAllDay(true);
      setStartTime('');
      setEndTime('');
      setGradeId('');
      setStreamId('');
      setVisibility('all');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, existing?.id, defaultDate]);

  const handleSave = async () => {
    setError(null);
    if (!eventTypeId || !title.trim() || !startDate || !endDate) {
      setError('Event type, title, and dates are required.');
      return;
    }
    try {
      if (existing) {
        await update.mutateAsync({
          eventId: existing.id,
          patch: {
            event_type_id: eventTypeId,
            title: title.trim(),
            description: description.trim() || null,
            start_date: startDate,
            end_date: endDate,
            all_day: allDay,
            start_time: allDay ? null : startTime || null,
            end_time: allDay ? null : endTime || null,
            grade_id: gradeId || null,
            stream_id: streamId || null,
            visibility,
          },
        });
      } else {
        await create.mutateAsync({
          year_id: yearId,
          event_type_id: eventTypeId,
          title: title.trim(),
          description: description.trim() || null,
          start_date: startDate,
          end_date: endDate,
          all_day: allDay,
          start_time: allDay ? null : startTime || null,
          end_time: allDay ? null : endTime || null,
          grade_id: gradeId || null,
          stream_id: streamId || null,
          visibility,
        });
      }
      onClose();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleDelete = async () => {
    if (!existing) return;
    if (!window.confirm(`Delete "${existing.title}"?`)) return;
    try {
      await del.mutateAsync(existing.id);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const filteredStreams = gradeId
    ? (streams.data ?? []).filter((s) => s.grade_id === gradeId)
    : (streams.data ?? []);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={existing ? 'Edit event' : 'New event'}
      description={yearLocked ? 'Year is locked; cannot modify events.' : undefined}
    >
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Event type</span>
          <select
            required
            value={eventTypeId}
            onChange={(e) => {
              setEventTypeId(e.target.value);
            }}
            disabled={yearLocked}
            className="rounded-md border px-2 py-1.5"
          >
            <option value="">—</option>
            {(eventTypes.data ?? []).map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Title</span>
          <input
            required
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
            }}
            disabled={yearLocked}
            className="rounded-md border px-2 py-1.5"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Description (optional)</span>
          <textarea
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
            }}
            disabled={yearLocked}
            rows={2}
            className="rounded-md border px-2 py-1.5"
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Start date</span>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
              }}
              disabled={yearLocked}
              className="rounded-md border px-2 py-1.5"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">End date</span>
            <input
              type="date"
              required
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
              }}
              disabled={yearLocked}
              className="rounded-md border px-2 py-1.5"
            />
          </label>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={allDay}
            onChange={(e) => {
              setAllDay(e.target.checked);
            }}
            disabled={yearLocked}
          />
          <span className="font-medium">All day</span>
        </label>

        {!allDay ? (
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Start time</span>
              <input
                type="time"
                value={startTime}
                onChange={(e) => {
                  setStartTime(e.target.value);
                }}
                disabled={yearLocked}
                className="rounded-md border px-2 py-1.5"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">End time</span>
              <input
                type="time"
                value={endTime}
                onChange={(e) => {
                  setEndTime(e.target.value);
                }}
                disabled={yearLocked}
                className="rounded-md border px-2 py-1.5"
              />
            </label>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Grade (optional)</span>
            <select
              value={gradeId}
              onChange={(e) => {
                setGradeId(e.target.value);
                setStreamId('');
              }}
              disabled={yearLocked}
              className="rounded-md border px-2 py-1.5"
            >
              <option value="">All grades</option>
              {(grades.data ?? []).map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Stream (optional)</span>
            <select
              value={streamId}
              onChange={(e) => {
                setStreamId(e.target.value);
              }}
              disabled={yearLocked || filteredStreams.length === 0}
              className="rounded-md border px-2 py-1.5"
            >
              <option value="">All streams</option>
              {filteredStreams.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Visibility</span>
          <select
            value={visibility}
            onChange={(e) => {
              setVisibility(e.target.value as CalendarEventVisibility);
            }}
            disabled={yearLocked}
            className="rounded-md border px-2 py-1.5"
          >
            <option value="all">Everyone</option>
            <option value="staff">Staff only</option>
            <option value="admin">Admin only</option>
          </select>
        </label>

        {error ? <p className="text-sm">{error}</p> : null}

        <div className="flex flex-wrap justify-end gap-2">
          {existing ? (
            <button
              type="button"
              onClick={() => {
                void handleDelete();
              }}
              className="mr-auto rounded-md border px-3 py-1.5 text-sm"
              disabled={yearLocked}
            >
              Delete
            </button>
          ) : null}
          <button type="button" onClick={onClose} className="rounded-md border px-3 py-1.5 text-sm">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              void handleSave();
            }}
            disabled={yearLocked || create.isPending || update.isPending}
            className="rounded-md border px-3 py-1.5 text-sm font-medium"
          >
            {create.isPending || update.isPending ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </Dialog>
  );
}