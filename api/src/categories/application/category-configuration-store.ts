import type { CategoryColor } from './category-color';
import type { CategoryIconKey } from './category-icon';
import type { CategorySchedule, WarningOptions } from './monthly-allocation';
import type { CategoryRecord } from './category-store';
import type {
  CategoryRuleRecord,
  NormalizedReplacementCategoryRule,
} from '../../category-rules/application/category-rule-store';

export const CATEGORY_CONFIGURATION_STORE = Symbol(
  'CATEGORY_CONFIGURATION_STORE',
);

export interface CategoryConfigurationRecord {
  category: CategoryRecord;
  budget: CategoryConfigurationBudget | null;
  rules: CategoryRuleRecord[];
  rulesRevision: string;
}

export interface CategoryConfigurationFields {
  name: string;
  iconKey: CategoryIconKey;
  color: CategoryColor;
  isActive: boolean;
}

export interface CategoryConfigurationBudget extends WarningOptions {
  amount: string;
  frequency: 'monthly' | 'annual' | 'selected';
  months: number[];
  effectiveMonth: string;
}

export interface CategoryConfigurationInput extends CategoryConfigurationFields {
  budget: CategoryConfigurationBudget | null;
  rules: Array<{ pattern: string; matchType: 'exact' | 'contains' }>;
  expectedRevision: string | null;
  expectedRulesRevision: string;
}

export interface NormalizedCategoryConfigurationInput extends CategoryConfigurationFields {
  budget: CategoryConfigurationBudget | null;
  rules: NormalizedReplacementCategoryRule[];
}

export interface CategoryConfigurationTransaction {
  readonly rulesRevision: string;
  findCategory(categoryId: string): Promise<CategoryRecord | null>;
  findCategoryByNormalizedName(name: string): Promise<CategoryRecord | null>;
  findBudget(categoryId: string): Promise<CategoryConfigurationBudget | null>;
  findAllRules(): Promise<CategoryRuleRecord[]>;
  createCategory(
    spaceId: string,
    fields: CategoryConfigurationFields,
  ): Promise<CategoryRecord>;
  updateCategory(
    categoryId: string,
    fields: CategoryConfigurationFields,
  ): Promise<CategoryRecord | null>;
  planSchedules(): ReturnType<CategoryConfigurationStore['readPlan']>;
  schedule(categoryId: string): Promise<CategorySchedule>;
  actuals(categoryId: string): Promise<{ month: string; actual: string }[]>;
  appendVersion(
    categoryId: string,
    budget: CategoryConfigurationBudget,
  ): Promise<void>;
  saveException(
    categoryId: string,
    exception: CategorySchedule['exceptions'][number],
  ): Promise<void>;
  bumpRevision(categoryId: string): Promise<void>;
  replaceRules(
    categoryId: string,
    rules: NormalizedReplacementCategoryRule[],
  ): Promise<void>;
  bumpRulesRevision(): Promise<string>;
}

export interface CategoryConfigurationStore {
  readPlan(
    spaceId: string,
  ): Promise<{ category: CategoryRecord; schedule: CategorySchedule }[]>;
  findInSpace(
    spaceId: string,
    categoryId: string,
  ): Promise<CategoryConfigurationRecord | null>;
  inWritableSpace<T>(
    spaceId: string,
    work: (transaction: CategoryConfigurationTransaction) => Promise<T>,
  ): Promise<T>;
}
