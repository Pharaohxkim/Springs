import { describe, it, expect, vi, beforeEach } from 'vitest';

const rpc = vi.hoisted(() => vi.fn());

vi.mock('@/lib/supabase', () => {
  const from = vi.fn();
  return { supabase: { rpc, from } };
});

import * as api from '../api';

function ok<T>(data: T) {
  return { data, error: null };
}

describe('Domain 1 API wrappers', () => {
  beforeEach(() => {
    rpc.mockReset();
  });

  it('listYears calls academic_list_years with no args', async () => {
    rpc.mockResolvedValue(ok([]));
    await api.listYears();
    expect(rpc).toHaveBeenCalledWith('academic_list_years');
  });

  it('listStreams defaults to active streams but supports explicit all-status queries', async () => {
    rpc.mockResolvedValue(ok([]));

    await api.listStreams({ year_id: 'year-id' });
    expect(rpc).toHaveBeenLastCalledWith('academic_list_streams', {
      p_year_id: 'year-id',
      p_grade_id: null,
      p_active: true,
    });

    await api.listStreams({ year_id: 'year-id', active: null });
    expect(rpc).toHaveBeenLastCalledWith('academic_list_streams', {
      p_year_id: 'year-id',
      p_grade_id: null,
      p_active: null,
    });
  });

  it('createYear passes snake_case args', async () => {
    rpc.mockResolvedValue(ok('year-id'));
    await api.createYear({
      name: 'Academic Year 2025',
      start_date: '2025-01-06',
      end_date: '2025-12-05',
      auto_terms: true,
      notes: null,
    });
    expect(rpc).toHaveBeenCalledWith('academic_create_year', {
      p_name: 'Academic Year 2025',
      p_start_date: '2025-01-06',
      p_end_date: '2025-12-05',
      p_auto_terms: true,
      p_notes: null,
    });
  });

  it('closeTerm passes reason (possibly null)', async () => {
    rpc.mockResolvedValue(ok(null));
    await api.closeTerm('term-id', null);
    expect(rpc).toHaveBeenCalledWith('academic_close_term', {
      p_term_id: 'term-id',
      p_reason: null,
    });
  });

  it('reopenTerm requires a reason string', async () => {
    rpc.mockResolvedValue(ok(null));
    await api.reopenTerm('term-id', 'Need to accept late submissions.');
    expect(rpc).toHaveBeenCalledWith('academic_reopen_term', {
      p_term_id: 'term-id',
      p_reason: 'Need to accept late submissions.',
    });
  });

  it('suggestStreamName calls the RPC', async () => {
    rpc.mockResolvedValue(ok('Grade 1 · C'));
    const name = await api.suggestStreamName('year-id', 'grade-id');
    expect(name).toBe('Grade 1 · C');
    expect(rpc).toHaveBeenCalledWith('academic_suggest_stream_name', {
      p_year_id: 'year-id',
      p_grade_id: 'grade-id',
    });
  });

  it('throws on RPC error', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });
    await expect(api.getYear('id')).rejects.toThrow('boom');
  });
});