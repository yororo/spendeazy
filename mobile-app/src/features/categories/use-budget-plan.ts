import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createBudgetApiClient, type BudgetPlanCategory } from '@/api/categories-api-client';
import { useAuthorizedClient } from '@/application/authorized-client';
import { createSessionResource } from '@/application/session-resource';
import { session } from '@/application/session-runtime';

export function useBudgetPlan(spaceId: string | null, month: string) {
  const authorized = useAuthorizedClient();
  const client = useMemo(() => createBudgetApiClient(authorized), [authorized]);
  const [requestId, setRequestId] = useState(0);
  const resource = useMemo(
    () => createSessionResource<BudgetPlanCategory[]>(session, authorized.scope, (spaceId ?? '') + '/' + month),
    [authorized.scope, month, spaceId],
  );
  const state = useSyncExternalStore(resource.subscribe, resource.snapshot, resource.snapshot);
  const reload = useCallback(() => setRequestId(id => id + 1), []);
  useEffect(() => {
    if (spaceId && spaceId === authorized.scope.spaceId) void resource.load(() => client.plan(spaceId, month));
    return resource.cancel;
  }, [authorized.scope.spaceId, client, month, requestId, resource, spaceId]);
  return { client, state, reload, isCurrent: authorized.isCurrent };
}
