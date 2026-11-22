import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export function PeopleHomeWidget() {
  const { data } = useQuery({
    queryKey: ['people', 'home-widget'],
    queryFn: async () => {
      const { count } = await supabase
        .from('students')
        .select('id', { count: 'exact', head: true })
        .in('status', ['active', 'suspended']);
      return count ?? 0;
    },
    staleTime: 60_000,
  });

  return (
    <div className="rounded-md border border-line p-4">
      <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">People</div>
      <div className="mt-1 text-h2 font-display text-ink tabular-nums">{data ?? '…'}</div>
      <div className="text-caption text-ink-muted">active students</div>
      <div className="mt-3 flex flex-wrap gap-3 text-small">
        <Link to="/people/students" className="text-petrol hover:underline">Students</Link>
        <Link to="/people/alumni" className="text-petrol hover:underline">Alumni</Link>
      </div>
    </div>
  );
}