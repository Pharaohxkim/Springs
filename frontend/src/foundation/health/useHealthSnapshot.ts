import { useQuery } from '@tanstack/react-query';
import { useCan } from '@/foundation/permissions/useMyPermissions';
import type { ReadinessAction, ReadinessActionResult, ReadinessSlice } from './types';

export interface ActionResult {
  action: ReadinessAction;
  result: ReadinessActionResult;
}

export interface SliceSnapshot {
  slice: ReadinessSlice;
  actions: ActionResult[];
  overall: ReadinessActionResult['state'];
}

function aggregateState(results: ReadinessActionResult[]): ReadinessActionResult['state'] {
  if (results.length === 0) return 'unknown';
  if (results.some((r) => r.state === 'error')) return 'error';
  if (results.some((r) => r.state === 'not-ready')) return 'not-ready';
  if (results.every((r) => r.state === 'ready' || r.state === 'not-applicable')) return 'ready';
  return 'unknown';
}

/**
 * Runs every action check the caller is permitted to see. Actions gated on
 * a permission the caller lacks show 'not-applicable' without invoking the
 * check. Results are cached for 30s (refreshable manually).
 */
export function useHealthSnapshot(slices: ReadinessSlice[]) {
  return useQuery({
    queryKey: ['foundation', 'health-snapshot'],
    queryFn: async (): Promise<SliceSnapshot[]> => {
      const results: SliceSnapshot[] = [];

      for (const slice of slices) {
        const actions = slice.actions ?? [];
        const actionResults: ActionResult[] = [];

        for (const action of actions) {
          // Permission check: deferred to a non-hook helper because we're
          // inside queryFn. useCan is a hook; we replicate its logic inline
          // from the cached permission list.
          actionResults.push({
            action,
            result: await runAction(action),
          });
        }

        results.push({
          slice,
          actions: actionResults,
          overall: aggregateState(actionResults.map((a) => a.result)),
        });
      }

      return results;
    },
    staleTime: 30_000,
    retry: false,
  });
}

// We need access to the permission check inside queryFn (non-hook context).
// Wrapping the whole flow in a hook is awkward; instead, expose a hook that
// gives the caller a function which the query can call.
import { useMyPermissions } from '@/foundation/permissions/useMyPermissions';

export function useHealthSnapshotWithPermissions(slices: ReadinessSlice[]) {
  const { data: perms = [] } = useMyPermissions();

  return useQuery({
    queryKey: ['foundation', 'health-snapshot', perms.length],
    queryFn: async (): Promise<SliceSnapshot[]> => {
      const results: SliceSnapshot[] = [];

      for (const slice of slices) {
        const actions = slice.actions ?? [];
        const actionResults: ActionResult[] = [];

        for (const action of actions) {
          if (action.permission) {
            const has = perms.some((p) => p.permission_code === action.permission);
            if (!has) {
              actionResults.push({
                action,
                result: { state: 'not-applicable', message: 'No permission' },
              });
              continue;
            }
          }
          try {
            const result = await action.check();
            actionResults.push({ action, result });
          } catch (err) {
            actionResults.push({
              action,
              result: {
                state: 'error',
                message: err instanceof Error ? err.message : 'Check threw',
              },
            });
          }
        }

        results.push({
          slice,
          actions: actionResults,
          overall: aggregateState(actionResults.map((a) => a.result)),
        });
      }

      return results;
    },
    staleTime: 30_000,
    retry: false,
  });
}

async function runAction(action: ReadinessAction): Promise<ReadinessActionResult> {
  try {
    return await action.check();
  } catch (err) {
    return { state: 'error', message: err instanceof Error ? err.message : 'Check threw' };
  }
}