import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from '@phosphor-icons/react';
import {
  PageHeader, Button, Skeleton, EmptyState, StampBadge, useToast,
} from '@/foundation/design';
import { Can, useCan } from '@/foundation/permissions';
import { PageWrapper } from '@/domains/_shared/ui';
import { useTimetableRooms, useSetRoomActive } from '../../hooks';
import { RoomFormDrawer } from '../../components/timetable/RoomFormDrawer';
import { ROOM_TYPE_LABELS } from '../../constants';
import type { TimetableRoom } from '../../types';

export default function RoomsListPage() {
  const toast = useToast();
  const { allowed: canAmend } = useCan('teaching.timetable.amend');
  const { data, isLoading } = useTimetableRooms();
  const setActive = useSetRoomActive();
  const [showNew, setShowNew] = useState(false);
  const [editing, setEditing] = useState<TimetableRoom | null>(null);

  return (
    <PageWrapper size="full">
      <PageHeader
        title="Rooms"
        subtitle="Physical spaces for timetable conflict detection."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Teaching' },
          { label: 'Timetable', to: '/teaching/timetable' },
          { label: 'Rooms' },
        ]}
        actions={
          <>
            <Link to="/teaching/timetable">
              <Button variant="ghost" size="md">Back</Button>
            </Link>
            <Can permission="teaching.timetable.amend">
              <Button variant="primary" size="md" onClick={() => setShowNew(true)}>
                <Plus size={16} weight="bold" />
                New room
              </Button>
            </Can>
          </>
        }
      />

      {isLoading ? (
        <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
          {[1, 2, 3].map((i) => (
            <div key={i} className="px-4 py-3 border-t border-line first:border-t-0 flex items-center gap-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-16 ml-auto" />
            </div>
          ))}
        </div>
      ) : (data ?? []).length === 0 ? (
        <EmptyState
          title="No rooms"
          description="Rooms enable room conflict detection in the timetable editor."
          action={
            <Can permission="teaching.timetable.amend">
              <Button variant="primary" size="md" onClick={() => setShowNew(true)}>
                Add first room
              </Button>
            </Can>
          }
        />
      ) : (
        <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-paper-sunk text-left">
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Name</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Type</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right">Capacity</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Status</th>
                <th className="w-32" />
              </tr>
            </thead>
            <tbody>
              {(data ?? []).map((r) => (
                <tr key={r.id} className="border-t border-line hover:bg-paper-sunk/40 transition-colors duration-fast">
                  <td className="px-4 py-3 text-small text-ink">{r.name}</td>
                  <td className="px-4 py-3 text-caption text-ink-muted">{ROOM_TYPE_LABELS[r.room_type]}</td>
                  <td className="px-4 py-3 text-right text-small tabular-nums text-ink">{r.capacity ?? '—'}</td>
                  <td className="px-4 py-3">
                    <StampBadge tone={r.is_active ? 'success' : 'draft'}>
                      {r.is_active ? 'Active' : 'Inactive'}
                    </StampBadge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {canAmend ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setEditing(r)}
                          className="text-caption text-petrol hover:underline mr-2"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setActive.mutate(
                              { roomId: r.id, isActive: !r.is_active },
                              {
                                onSuccess: () =>
                                  toast.success(r.is_active ? 'Deactivated' : 'Reactivated'),
                              },
                            )
                          }
                          className="text-caption text-ink-muted hover:text-ink"
                        >
                          {r.is_active ? 'Deactivate' : 'Reactivate'}
                        </button>
                      </>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {canAmend ? (
        <>
          <RoomFormDrawer open={showNew} onClose={() => setShowNew(false)} />
          <RoomFormDrawer
            open={!!editing}
            onClose={() => setEditing(null)}
            existing={editing}
          />
        </>
      ) : null}
    </PageWrapper>
  );
}