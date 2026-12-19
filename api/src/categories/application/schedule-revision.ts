import { createHash } from 'node:crypto';
import {
  ApplicationError,
  StaleEditError,
} from '../../errors/application-error';
import { POSITIVE_TWO_DECIMAL_AMOUNT_PATTERN as positive } from '../../normalization/validation-patterns';
import type {
  CategoryConfigurationBudget as Budget,
  CategoryConfigurationTransaction,
} from './category-configuration-store';
import { CategoryNotFoundError } from './category-errors';
import { planTotal } from './budget-plan';
import { addMoney } from './money-arithmetic';
import { dueVersion, previewAllocations } from './monthly-allocation';

export type Revision = {
  action: 'recurring' | 'adjust' | 'move' | 'skip' | 'restore';
  budget?: Budget;
  originalMonth?: string;
  targetMonth?: string;
  amount?: string;
};
export function invalidBudget(message: string) {
  return new ApplicationError('VALIDATION_FAILED', message, [
    { field: '/budget', code: 'invalid_value', message },
  ]);
}
export function assertBudget(
  b: Budget | null | undefined,
): asserts b is Budget {
  if (
    !b ||
    !positive.test(b.amount) ||
    !/^\d{4}-(0[1-9]|1[0-2])$/.test(b.effectiveMonth) ||
    !Array.isArray(b.months) ||
    new Set(b.months).size !== b.months.length ||
    b.months.some((m) => !Number.isInteger(m) || m < 1 || m > 12) ||
    !(b.frequency === 'monthly'
      ? b.months.length === 0
      : b.frequency === 'annual'
        ? b.months.length === 1
        : b.frequency === 'selected' && b.months.length >= 2)
  )
    throw invalidBudget('Provide a positive Budget and valid schedule.');
}
export async function revise(
  tx: CategoryConfigurationTransaction,
  spaceId: string,
  categoryId: string,
  input: Revision,
  confirmation?: { token: string; confirmCombined: boolean },
) {
  const category = await tx.findCategory(categoryId);
  if (!category) throw new CategoryNotFoundError();
  const before = await tx.schedule(categoryId);
  const otherSchedules = (await tx.planSchedules())
    .filter((row) => row.category.id !== categoryId && row.category.isActive)
    .sort((a, b) => a.category.id.localeCompare(b.category.id))
    .map((row) => row.schedule);
  const actuals = new Map(
    (await tx.actuals(categoryId)).map((row) => [row.month, row.actual]),
  );
  const { action, budget, originalMonth, targetMonth, amount } = input;
  const token = createHash('sha256')
    .update(
      JSON.stringify([
        spaceId,
        categoryId,
        category.revision,
        before,
        category.isActive,
        otherSchedules,
        [...actuals],
        action,
        budget?.effectiveMonth,
        budget?.frequency,
        budget?.months,
        budget?.amount,
        budget?.warningPercent,
        budget?.nearLimitEnabled,
        budget?.underuseEnabled,
        originalMonth,
        targetMonth,
        amount,
      ]),
    )
    .digest('hex');
  if (confirmation && confirmation.token !== token) throw new StaleEditError();
  const months = new Set<string>();
  const after = { ...before };
  let persist: () => Promise<void>;
  if (action === 'recurring') {
    assertBudget(budget);
    if (originalMonth || targetMonth || amount)
      throw invalidBudget('Submit only the recurring schedule.');
    const id = String(BigInt(before.versions.at(-1)?.id ?? '0') + 1n);
    after.versions = [...before.versions, { ...budget, id }];
    // Include a complete annual cycle, historical results and distant exceptions.
    const start = new Date(budget.effectiveMonth + '-01T00:00:00Z');
    const end = new Date();
    end.setUTCDate(1);
    end.setUTCMonth(end.getUTCMonth() + 12);
    for (
      let n = 0;
      n < 12 || start < end;
      n++, start.setUTCMonth(start.getUTCMonth() + 1)
    ) {
      if (start.getUTCFullYear() > 9999) break;
      months.add(start.toISOString().slice(0, 7));
    }
    for (const month of actuals.keys())
      if (month >= budget.effectiveMonth) months.add(month);
    for (const e of before.exceptions)
      if (e.originalMonth >= budget.effectiveMonth) {
        months.add(e.originalMonth);
        if (e.targetMonth) months.add(e.targetMonth);
      }
    persist = () => tx.appendVersion(categoryId, budget);
  } else {
    if (
      budget ||
      !originalMonth ||
      !dueVersion(before.versions, originalMonth) ||
      (action === 'move') !== (targetMonth !== undefined) ||
      targetMonth === originalMonth ||
      (action === 'adjust') !== (amount !== undefined) ||
      (amount !== undefined && !positive.test(amount))
    )
      throw invalidBudget('Provide a valid occurrence change.');
    const previous = before.exceptions.find(
      (e) => e.originalMonth === originalMonth,
    );
    const exception = {
      originalMonth,
      skipped: action === 'skip',
      targetMonth:
        targetMonth ??
        (action === 'adjust' ? (previous?.targetMonth ?? null) : null),
      amountOverride:
        amount ??
        (action === 'move' ? (previous?.amountOverride ?? null) : null),
    };
    months.add(originalMonth);
    if (previous?.targetMonth) months.add(previous.targetMonth);
    if (targetMonth) months.add(targetMonth);
    after.exceptions = [
      ...before.exceptions.filter((e) => e.originalMonth !== originalMonth),
      exception,
    ];
    persist = () => tx.saveException(categoryId, exception);
  }
  const affectedMonths = previewAllocations(
    before,
    after,
    [...months]
      .sort()
      .map((month) => ({ month, actual: actuals.get(month) ?? '0.00' })),
  )
    .filter(
      (row) =>
        action !== 'recurring' ||
        row.month === budget?.effectiveMonth ||
        JSON.stringify(row.before) !== JSON.stringify(row.after),
    )
    .map((row) => {
      const rest = planTotal(otherSchedules, row.month);
      return {
        ...row,
        planBefore: category.isActive ? addMoney(rest, row.before.total) : rest,
        planAfter: category.isActive ? addMoney(rest, row.after.total) : rest,
      };
    });
  const requiresCombinedConfirmation = affectedMonths.some(
    (row) =>
      row.after.payments.length > 1 &&
      JSON.stringify(row.before) !== JSON.stringify(row.after),
  );
  if (confirmation) {
    if (requiresCombinedConfirmation && !confirmation.confirmCombined)
      throw invalidBudget('Confirm the combined payments.');
    await persist();
    await tx.bumpRevision(categoryId);
  }
  return { token, affectedMonths, requiresCombinedConfirmation };
}
