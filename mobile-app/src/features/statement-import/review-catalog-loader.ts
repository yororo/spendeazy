import type { FinancialAccount } from '../../api/financial-accounts-api-client.ts';
import type { createCategoriesApiClient } from '../../api/categories-api-client.ts';
import type { createImportStore } from './import-store.ts';
import { reviewCatalog } from './review-rules.ts';

/** The store fences both reads by authentication generation, draft and attempt identity. */
export async function loadReviewCatalog(store: ReturnType<typeof createImportStore>,
  client: Pick<ReturnType<typeof createCategoriesApiClient>, 'listCategories' | 'getCategoryRules'> & { listFinancialAccounts(spaceId: string): Promise<FinancialAccount[]> }, id: string) {
  const scope = store.captureReview();
  if (!scope) return;
  const request = { ...scope, id };
  if (!store.updateReview(scope, { type: 'catalogRequested', request })) return;
  try {
    const [categories, rules, accounts] = await Promise.all([client.listCategories(scope.owner.spaceId), client.getCategoryRules(scope.owner.spaceId), client.listFinancialAccounts(scope.owner.spaceId)]);
    store.updateReview(scope, { type: 'catalogSucceeded', request, catalog: reviewCatalog(scope.owner.spaceId, categories, rules, accounts) });
  } catch {
    store.updateReview(scope, { type: 'catalogFailed', request });
  }
}
