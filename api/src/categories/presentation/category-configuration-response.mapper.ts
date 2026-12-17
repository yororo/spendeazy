import { warningSettings } from '../application/budget-warnings';
import type { CategoryConfigurationRecord } from '../application/category-configuration-store';
import { CategoryConfigurationResponseDto } from './category-configuration-response.dto';
import { toSpaceCategoryResponse } from './category-response.mapper';
import { toCategoryRuleResponse } from '../../category-rules/presentation/category-rule-response.mapper';

export function toCategoryConfigurationResponse(
  configuration: CategoryConfigurationRecord,
): CategoryConfigurationResponseDto {
  return {
    category: toSpaceCategoryResponse(configuration.category),
    budget: configuration.budget
      ? {
          ...warningSettings(configuration.budget),
          amount: configuration.budget.amount,
          frequency: configuration.budget.frequency,
          months: configuration.budget.months,
          effectiveMonth: configuration.budget.effectiveMonth,
          currency: 'PHP',
        }
      : null,
    rules: configuration.rules.map(toCategoryRuleResponse),
    rulesRevision: configuration.rulesRevision,
  };
}
