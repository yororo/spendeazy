import type { CategoryConfigurationInput } from '../application/category-configuration-store';
import type { CategoryConfigurationDto } from './category-configuration.dto';

export function toCategoryConfigurationInput(
  input: CategoryConfigurationDto,
): CategoryConfigurationInput {
  return {
    name: input.name,
    iconKey: input.iconKey,
    color: input.colorKey,
    isActive: input.isActive,
    budget:
      input.budget === null
        ? null
        : {
            amount: input.budget.amount,
            frequency: input.budget.frequency,
            months: input.budget.months,
            warningPercent: input.budget.warningPercent,
            nearLimitEnabled: input.budget.nearLimitEnabled,
            underuseEnabled: input.budget.underuseEnabled,
            effectiveMonth: input.budget.effectiveMonth,
          },
    rules: input.rules.map(({ pattern, matchType }) => ({
      pattern,
      matchType,
    })),
    expectedRevision: input.expectedRevision,
    expectedRulesRevision: input.expectedRulesRevision,
  };
}
