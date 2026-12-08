import { beforeEach, describe, expect, it, vi } from 'vitest';

const { rpcMock } = vi.hoisted(() => ({ rpcMock: vi.fn() }));

vi.mock('@/lib/supabase', () => ({
  supabase: { rpc: rpcMock },
}));

import { listStaff } from './staff';

describe('listStaff', () => {
  beforeEach(() => {
    rpcMock.mockReset();
    rpcMock.mockResolvedValue({ data: { items: [], total: 0, offset: 0 }, error: null });
  });

  it('passes a null active filter through to include both active and exited records', async () => {
    await listStaff({ active: null });

    expect(rpcMock).toHaveBeenCalledWith('people_list_staff', {
      p_search: null,
      p_department: null,
      p_active: null,
      p_limit: 50,
      p_offset: 0,
    });
  });

  it('keeps the active-only default when no active filter is supplied', async () => {
    await listStaff({});

    expect(rpcMock).toHaveBeenCalledWith('people_list_staff', {
      p_search: null,
      p_department: null,
      p_active: true,
      p_limit: 50,
      p_offset: 0,
    });
  });
});
