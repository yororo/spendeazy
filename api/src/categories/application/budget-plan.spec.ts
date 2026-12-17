import type { CategoryConfigurationTransaction } from './category-configuration-store';
import { planCategory } from './budget-plan';
import type { CategorySchedule } from './monthly-allocation';
import { revise, type Revision } from './schedule-revision';

const food: CategorySchedule = {
  versions: [
    {
      id: '1',
      effectiveMonth: '2026-01',
      frequency: 'monthly',
      months: [],
      amount: '9500.00',
    },
    {
      id: '2',
      effectiveMonth: '2026-07',
      frequency: 'monthly',
      months: [],
      amount: '10000.00',
    },
    {
      id: '3',
      effectiveMonth: '2026-12',
      frequency: 'monthly',
      months: [],
      amount: '11000.00',
    },
  ],
  exceptions: [],
};
const tuition: CategorySchedule = {
  versions: [
    {
      id: '4',
      effectiveMonth: '2026-01',
      frequency: 'selected',
      months: [1, 6],
      amount: '30000.00',
    },
  ],
  exceptions: [],
};

function revisions(
  schedule: CategorySchedule,
  other: CategorySchedule,
  actuals: { month: string; actual: string }[] = [],
) {
  const tx = {
    findCategory: () =>
      Promise.resolve({ id: '42', revision: '1', isActive: true }),
    planSchedules: () =>
      Promise.resolve([
        { category: { id: '43', isActive: true }, schedule: other },
      ]),
    schedule: () => Promise.resolve(schedule),
    actuals: () => Promise.resolve(actuals),
    saveException: (
      _id: string,
      exception: CategorySchedule['exceptions'][number],
    ) => {
      schedule = {
        ...schedule,
        exceptions: [
          ...schedule.exceptions.filter(
            (item) => item.originalMonth !== exception.originalMonth,
          ),
          ...(exception.skipped ||
          exception.targetMonth ||
          exception.amountOverride
            ? [exception]
            : []),
        ],
      };
      return Promise.resolve();
    },
    bumpRevision: () => Promise.resolve(),
  } as unknown as CategoryConfigurationTransaction;
  return {
    current: () => schedule,
    run: (
      revision: Revision,
      confirmation?: { token: string; confirmCombined: boolean },
    ) => revise(tx, '7', '42', revision, confirmation),
  };
}

it('previews a November-only Food adjustment against the effective schedule and exact actuals', async () => {
  const edit = revisions(food, tuition, [
    { month: '2026-11', actual: '14500.00' },
  ]);
  const revision = {
    action: 'adjust',
    originalMonth: '2026-11',
    amount: '15000.00',
  } as const;
  const preview = await edit.run(revision);
  expect(preview.affectedMonths).toMatchObject([
    {
      month: '2026-11',
      planBefore: '10000.00',
      planAfter: '15000.00',
      before: { total: '10000.00', remaining: '-4500.00' },
      after: { total: '15000.00', remaining: '500.00' },
    },
  ]);
  await edit.run(revision, { token: preview.token, confirmCombined: false });
  expect(planCategory(edit.current(), '2026-06').total).toBe('9500.00');
  expect(planCategory(edit.current(), '2026-11').payments).toEqual([
    {
      originalMonth: '2026-11',
      ordinaryAmount: '10000.00',
      amount: '15000.00',
    },
  ]);
  expect(planCategory(edit.current(), '2026-12').total).toBe('11000.00');
});

it('shows individually editable combined tuition, then restores January without moving June', async () => {
  const edit = revisions(tuition, food);
  const move = {
    action: 'move',
    originalMonth: '2027-01',
    targetMonth: '2027-06',
  } as const;
  const preview = await edit.run(move);
  expect(preview.requiresCombinedConfirmation).toBe(true);
  expect(preview.affectedMonths).toMatchObject([
    { month: '2027-01', planBefore: '41000.00', planAfter: '11000.00' },
    { month: '2027-06', planBefore: '41000.00', planAfter: '71000.00' },
  ]);
  await expect(
    edit.run(move, { token: preview.token, confirmCombined: false }),
  ).rejects.toThrow('Confirm the combined payments.');
  await edit.run(move, { token: preview.token, confirmCombined: true });
  expect(planCategory(edit.current(), '2027-01')).toMatchObject({
    total: '0.00',
    exceptions: [{ originalMonth: '2027-01', targetMonth: '2027-06' }],
    upcoming: { month: '2027-06', amount: '60000.00' },
  });
  expect(planCategory(edit.current(), '2027-06')).toMatchObject({
    payments: [{ originalMonth: '2027-06' }, { originalMonth: '2027-01' }],
    total: '60000.00',
  });
  const restore = { action: 'restore', originalMonth: '2027-01' } as const;
  const restoration = await edit.run(restore);
  await edit.run(restore, { token: restoration.token, confirmCombined: false });
  expect(planCategory(edit.current(), '2027-01')).toMatchObject({
    payments: [{ originalMonth: '2027-01' }],
    total: '30000.00',
    exceptions: [],
  });
  expect(planCategory(edit.current(), '2027-06')).toMatchObject({
    payments: [{ originalMonth: '2027-06' }],
    total: '30000.00',
    exceptions: [],
  });
});
