import { authorizedRequest, type AuthorizedRequestOptions } from './authorized-request.ts';
import { InvalidApiResponseError } from './request-failure.ts';

export const CATEGORY_ICON_KEYS = [
  'utensils', 'car-front', 'bus', 'heart-pulse', 'shopping-bag', 'ticket',
  'plug-zap', 'house', 'shopping-basket', 'heart-handshake', 'shield-plus',
  'baby', 'wrench', 'smartphone', 'shapes', 'plane', 'paw-print', 'book-open',
  'dumbbell', 'briefcase-business', 'gift', 'coffee', 'wallet', 'headphones',
] as const;
export type CategoryIconKey = (typeof CATEGORY_ICON_KEYS)[number];

export const CATEGORY_COLOR_KEYS = [
  'coral', 'scarlet', 'crimson', 'rose', 'magenta', 'orchid', 'plum', 'violet',
  'indigo', 'cobalt', 'azure', 'sky', 'cyan', 'teal', 'emerald', 'forest',
  'lime', 'olive', 'gold', 'amber', 'copper', 'cocoa', 'slate', 'steel',
] as const;
export type CategoryColorKey = (typeof CATEGORY_COLOR_KEYS)[number];

export type SpaceCategory = {
  id: string;
  name: string;
  isActive: boolean;
  iconKey: CategoryIconKey;
  colorKey: CategoryColorKey;
  revision: string;
};

export type CategoryRule = {
  id?: string;
  categoryId?: string;
  pattern: string;
  matchType: 'exact' | 'contains';
};

export type CategoryRuleCollection = {
  revision: string;
  rules: CategoryRule[];
};

export type CategoryConfigurationDraft = {
  name: string;
  iconKey: CategoryIconKey;
  colorKey: CategoryColorKey;
  isActive: boolean;
  budget: { amount: string; currency: 'PHP'; recurrence: 'monthly' | 'yearly'; schedule?: Omit<BudgetSchedule, 'amount' | 'currency'> } | null;
  rules: CategoryRule[];
};

export type CategoryConfiguration = {
  category: SpaceCategory;
  budget: CategoryConfigurationDraft['budget'];
  rules: CategoryRule[];
  rulesRevision: string;
};

export type CategoryConfigurationSave = CategoryConfigurationDraft & {
  expectedRevision: string | null;
  expectedRulesRevision: string;
};

export function createCategoriesApiClient(options: AuthorizedRequestOptions) {
  async function getCategoryRules(spaceId: string): Promise<CategoryRuleCollection> {
    const payload = await authorizedRequest<unknown>(
      options,
      `/api/v1/users/me/spaces/${encodeURIComponent(spaceId)}/category-rules`,
    );
    return readCategoryRuleCollection(payload);
  }

  return {
    async listCategories(spaceId: string): Promise<SpaceCategory[]> {
      const payload = await authorizedRequest<unknown>(
        options,
        `/api/v1/users/me/spaces/${encodeURIComponent(spaceId)}/categories`,
      );
      return readSpaceCategories(payload);
    },
    async getCategoryConfiguration(spaceId: string, categoryId: string): Promise<CategoryConfiguration> {
      const payload = await authorizedRequest<unknown>(
        options,
        `/api/v1/users/me/spaces/${encodeURIComponent(spaceId)}/categories/${encodeURIComponent(categoryId)}/configuration`,
      );
      return readCategoryConfiguration(payload);
    },
    async getRulesRevision(spaceId: string): Promise<string> {
      return (await getCategoryRules(spaceId)).revision;
    },
    getCategoryRules,
    async createCategoryConfiguration(spaceId: string, draft: CategoryConfigurationSave): Promise<CategoryConfiguration> {
      const payload = await authorizedRequest<unknown>(
        options,
        `/api/v1/users/me/spaces/${encodeURIComponent(spaceId)}/categories`,
        { method: 'POST', body: configurationBody(draft) },
      );
      return readCategoryConfiguration(payload);
    },
    async saveCategoryConfiguration(spaceId: string, categoryId: string, draft: CategoryConfigurationSave): Promise<CategoryConfiguration> {
      const payload = await authorizedRequest<unknown>(
        options,
        `/api/v1/users/me/spaces/${encodeURIComponent(spaceId)}/categories/${encodeURIComponent(categoryId)}/configuration`,
        { method: 'PUT', body: configurationBody(draft) },
      );
      return readCategoryConfiguration(payload);
    },
  };
}

export function readSpaceCategories(value: unknown): SpaceCategory[] {
  if (!Array.isArray(value)) {
    throw new InvalidApiResponseError();
  }
  return value.map(readSpaceCategory);
}

function readSpaceCategory(value: unknown): SpaceCategory {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new InvalidApiResponseError();
  }
  const record = value as Record<string, unknown>;
  if (typeof record.id !== 'string' || typeof record.name !== 'string') {
    throw new InvalidApiResponseError();
  }
  if (typeof record.isActive !== 'boolean') {
    throw new InvalidApiResponseError();
  }
  const iconKey = readIconKey(record.iconKey);
  const colorKey = readColorKey(record.colorKey);
  const revision = readRevision(record.revision);
  return {
    id: record.id,
    name: record.name,
    isActive: record.isActive,
    iconKey,
    colorKey,
    revision,
  };
}

function readCategoryConfiguration(value: unknown): CategoryConfiguration {
  const record = readObject(value);
  const category = readSpaceCategory(record.category);
  const budget = record.budget === null ? null : readBudget(record.budget);
  if (!Array.isArray(record.rules)) throw new InvalidApiResponseError();
  const rules = record.rules.map(readRule);
  return {
    category,
    budget,
    rules,
    rulesRevision: readRevision(record.rulesRevision, true),
  };
}

function readCategoryRuleCollection(value: unknown): CategoryRuleCollection {
  const record = readObject(value);
  if (!Array.isArray(record.rules)) throw new InvalidApiResponseError();
  return {
    revision: readRevision(record.revision, true),
    rules: record.rules.map(readRule),
  };
}

function readBudget(value: unknown): NonNullable<CategoryConfiguration['budget']> {
  const record = readObject(value);
  if (
    typeof record.amount !== 'string' ||
    !/^\d+\.\d{2}$/u.test(record.amount) ||
    record.currency !== 'PHP' ||
    Number(record.amount) <= 0 ||
    typeof record.effectiveMonth !== 'string' || !monthPattern.test(record.effectiveMonth) ||
    !Array.isArray(record.months) || new Set(record.months).size !== record.months.length ||
    record.months.some(m => !Number.isInteger(m) || m < 1 || m > 12) ||
    (record.frequency !== 'monthly' && record.frequency !== 'annual' && record.frequency !== 'selected') ||
    !(record.frequency === 'monthly' ? record.months.length === 0 :
      record.frequency === 'annual' ? record.months.length === 1 :
      record.frequency === 'selected' && record.months.length >= 2)
  ) {
    throw new InvalidApiResponseError();
  }
  return {
    amount: record.amount,
    currency: 'PHP',
    recurrence: record.frequency === 'monthly' ? 'monthly' : 'yearly',
    schedule: { frequency: record.frequency, months: record.months, effectiveMonth: record.effectiveMonth, ...readWarnings(record) },
  };
}

function readRule(value: unknown): CategoryRule {
  const record = readObject(value);
  if (
    typeof record.pattern !== 'string' ||
    (record.matchType !== 'exact' && record.matchType !== 'contains')
  ) {
    throw new InvalidApiResponseError();
  }
  return {
    ...(typeof record.id === 'string' ? { id: record.id } : {}),
    ...(typeof record.categoryId === 'string' ? { categoryId: record.categoryId } : {}),
    pattern: record.pattern,
    matchType: record.matchType,
  };
}

function readIconKey(value: unknown): CategoryIconKey {
  if (!CATEGORY_ICON_KEYS.includes(value as CategoryIconKey)) {
    throw new InvalidApiResponseError();
  }
  return value as CategoryIconKey;
}

function readColorKey(value: unknown): CategoryColorKey {
  if (!CATEGORY_COLOR_KEYS.includes(value as CategoryColorKey)) {
    throw new InvalidApiResponseError();
  }
  return value as CategoryColorKey;
}

function readRevision(value: unknown, allowZero = false): string {
  if (
    typeof value !== 'string' ||
    !(allowZero ? /^\d+$/u : /^[1-9]\d*$/u).test(value)
  ) {
    throw new InvalidApiResponseError();
  }
  return value;
}

function readObject(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new InvalidApiResponseError();
  }
  return value as Record<string, unknown>;
}

const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/;
function readWarnings(record: Record<string, unknown>) {
  return {
    ...(typeof record.warningPercent === 'number' ? { warningPercent: record.warningPercent } : {}),
    ...(typeof record.nearLimitEnabled === 'boolean' ? { nearLimitEnabled: record.nearLimitEnabled } : {}),
    ...(typeof record.underuseEnabled === 'boolean' ? { underuseEnabled: record.underuseEnabled } : {}),
  };
}

export type BudgetSchedule = {
  warningPercent?: number;
  nearLimitEnabled?: boolean;
  underuseEnabled?: boolean;
  amount: string;
  currency: 'PHP';
  frequency: 'monthly' | 'annual' | 'selected';
  months: number[];
  effectiveMonth: string;
};

function configurationBody(draft: CategoryConfigurationSave) {
  const { budget } = draft;
  if (!budget) return draft;
  const now = new Date();
  const month = now.getMonth() + 1;
  const schedule = budget.schedule ?? {
    frequency: budget.recurrence === 'monthly' ? 'monthly' : 'annual',
    months: budget.recurrence === 'monthly' ? [] : [month],
    effectiveMonth: now.getFullYear() + '-' + String(month).padStart(2, '0'),
  };
  return { ...draft, budget: { amount: budget.amount, currency: budget.currency, ...schedule } };
}

export type BudgetRevision =
  | { action: 'recurring'; budget: BudgetSchedule }
  | { action: 'move'; originalMonth: string; targetMonth: string }
  | { action: 'adjust'; originalMonth: string; amount: string }
  | { action: 'skip' | 'restore'; originalMonth: string };

export function createBudgetApiClient(options: AuthorizedRequestOptions) {
  const space = (id: string) => '/api/v1/users/me/spaces/' + encodeURIComponent(id);
  const budget = (id: string, category: string) => space(id) + '/categories/' + encodeURIComponent(category) + '/budget';
  return {
    async plan(spaceId: string, month: string) {
      const payload = await authorizedRequest<unknown>(options, space(spaceId) + '/budget-plan?month=' + readMonth(month));
      if (!Array.isArray(payload)) throw new InvalidApiResponseError();
      return payload.map(readPlanCategory);
    },
    async preview(spaceId: string, categoryId: string, body: BudgetRevision) {
      return readPreview(await authorizedRequest(options, budget(spaceId, categoryId) + '/preview', { method: 'POST', body }));
    },
    async confirm(spaceId: string, categoryId: string, body: BudgetRevision & { token: string; confirmCombined: boolean }) {
      return readPreview(await authorizedRequest(options, budget(spaceId, categoryId), { method: 'PUT', body }));
    },
    async monthly(spaceId: string, period: string) {
      const [year, month] = readMonth(period).split('-');
      const url = space(spaceId) + '/category-summaries?period=monthly&year=' + year + '&month=' + month;
      const result = readObject(await authorizedRequest(options, url));
      if (result.period !== 'monthly' || result.year !== year || result.month !== month || !Array.isArray(result.categories)) {
        throw new InvalidApiResponseError();
      }
      return result.categories.map(readAllocationSummary);
    },
  };
}

function readAllocationSummary(value: unknown) {
  const { categoryId, allocationStatus, budgetAmount } = readObject(value);
  if (typeof categoryId !== 'string' || !/^[1-9]\d*$/.test(categoryId)) throw new InvalidApiResponseError();
  if (allocationStatus === 'unconfigured' && budgetAmount === null) return { categoryId, allocationStatus, budgetAmount } as const;
  if ((allocationStatus === 'skipped' || allocationStatus === 'unscheduled') && budgetAmount === '0.00') {
    return { categoryId, allocationStatus, budgetAmount } as const;
  }
  if (allocationStatus === 'funded' && Number(readAmount(budgetAmount)) > 0) {
    return { categoryId, allocationStatus, budgetAmount: readAmount(budgetAmount) } as const;
  }
  throw new InvalidApiResponseError();
}

function readMonth(value: unknown) {
  if (typeof value !== 'string' || !monthPattern.test(value)) throw new InvalidApiResponseError();
  return value;
}

function readAmount(value: unknown, signed = false) {
  if (typeof value !== 'string' || !/^-?\d+\.\d{2}$/.test(value) || (!signed && value.startsWith('-'))) {
    throw new InvalidApiResponseError();
  }
  return value;
}

function readPayments(value: unknown) {
  if (!Array.isArray(value)) throw new InvalidApiResponseError();
  return value.map(item => {
    const payment = readObject(item);
    return {
      originalMonth: readMonth(payment.originalMonth),
      ordinaryAmount: readAmount(payment.ordinaryAmount),
      amount: readAmount(payment.amount),
    };
  });
}

function readPlanCategory(value: unknown) {
  const row = readObject(value);
  const version = row.version === null ? null : readBudget(row.version);
  if (!Array.isArray(row.exceptions)) throw new InvalidApiResponseError();
  const upcoming = row.upcoming === null ? null : readObject(row.upcoming);
  return {
    category: readSpaceCategory(row.category),
    version: version?.schedule ? { ...version.schedule, amount: version.amount, currency: version.currency } : null,
    payments: readPayments(row.payments),
    total: readAmount(row.total),
    exceptions: row.exceptions.map(item => {
      const exception = readObject(item);
      if (typeof exception.skipped !== 'boolean') throw new InvalidApiResponseError();
      return {
        originalMonth: readMonth(exception.originalMonth),
        targetMonth: exception.targetMonth === null ? null : readMonth(exception.targetMonth),
        amountOverride: exception.amountOverride === null ? null : readAmount(exception.amountOverride),
        skipped: exception.skipped,
      };
    }),
    upcoming: upcoming && { month: readMonth(upcoming.month), amount: readAmount(upcoming.amount) },
  };
}

export type BudgetPlanCategory = ReturnType<typeof readPlanCategory>;
export type BudgetPreview = ReturnType<typeof readPreview>;

function readAllocation(value: unknown) {
  const { total, remaining, payments } = readObject(value);
  return { total: readAmount(total), remaining: readAmount(remaining, true), payments: readPayments(payments) };
}

function readPreview(value: unknown) {
  const { token, requiresCombinedConfirmation, affectedMonths } = readObject(value);
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token) ||
      typeof requiresCombinedConfirmation !== 'boolean' || !Array.isArray(affectedMonths)) {
    throw new InvalidApiResponseError();
  }
  return {
    token, requiresCombinedConfirmation,
    affectedMonths: affectedMonths.map(item => {
      const row = readObject(item);
      return {
        month: readMonth(row.month), actual: readAmount(row.actual),
        before: readAllocation(row.before), after: readAllocation(row.after),
        planBefore: readAmount(row.planBefore), planAfter: readAmount(row.planAfter),
      };
    }),
  };
}
