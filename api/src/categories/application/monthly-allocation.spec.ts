import {
  CategorySchedule,
  monthlyAllocation,
  previewAllocations,
} from './monthly-allocation';

const tuition: CategorySchedule = {
  versions: [
    {
      id: '1',
      effectiveMonth: '2025-01',
      amount: '30000',
      frequency: 'selected',
      months: [1, 6],
    },
  ],
  exceptions: [],
};
const move = {
  originalMonth: '2026-01',
  targetMonth: '2026-06',
  amountOverride: null,
  skipped: false,
};
const combined = { ...tuition, exceptions: [move] };

describe('monthly allocations', () => {
  it('previews both months and restores only the moved occurrence', () => {
    const months = ['2026-01', '2026-06'].map((month) => ({
      month,
      actual: '0',
    }));
    const preview = previewAllocations(tuition, combined, months);
    expect(preview.map((row) => row.after.total)).toEqual(['0.00', '60000.00']);
    expect(preview[1].after.payments.map((item) => item.originalMonth)).toEqual(
      ['2026-06', '2026-01'],
    );
    expect(
      previewAllocations(combined, tuition, months).map(
        (row) => row.after.total,
      ),
    ).toEqual(['30000.00', '30000.00']);
  });

  it('moves the ordinary payment independently without forwarding incoming payments', () => {
    const schedule = {
      ...tuition,
      exceptions: [
        move,
        { ...move, originalMonth: '2026-06', targetMonth: '2026-07' },
      ],
    };
    expect(monthlyAllocation(schedule, '2026-06').payments).toMatchObject([
      { originalMonth: '2026-01' },
    ]);
    expect(monthlyAllocation(schedule, '2026-07').payments).toMatchObject([
      { originalMonth: '2026-06' },
    ]);
  });

  it('preserves the full annual amount across a year and a rate change', () => {
    const annual = {
      id: '1',
      effectiveMonth: '2025-01',
      amount: '24000.10',
      frequency: 'annual' as const,
      months: [12],
    };
    const schedule = {
      versions: [
        { ...annual, id: '2', effectiveMonth: '2026-01', amount: '25000.20' },
        annual,
      ],
      exceptions: [
        { ...move, originalMonth: '2025-12', targetMonth: '2026-12' },
      ],
    };
    expect(monthlyAllocation(schedule, '2025-12').total).toBe('0.00');
    expect(monthlyAllocation(schedule, '2026-11').total).toBe('0.00');
    expect(monthlyAllocation(schedule, '2026-12').total).toBe('49000.30');
  });

  it('skips only the specified payment', () => {
    const skipped = {
      ...combined,
      exceptions: [
        move,
        { ...move, originalMonth: '2026-06', targetMonth: null, skipped: true },
      ],
    };
    expect(monthlyAllocation(skipped, '2026-06').payments).toMatchObject([
      { originalMonth: '2026-01' },
    ]);
    expect(monthlyAllocation(skipped, '2027-06').total).toBe('30000.00');
  });

  it('uses the latest effective version and numeric id before checking frequency', () => {
    const monthly = {
      id: '9',
      effectiveMonth: '2025-01',
      amount: '10000',
      frequency: 'monthly' as const,
      months: [],
    };
    const schedule = {
      versions: [
        { ...tuition.versions[0], effectiveMonth: '2026-01', id: '11' },
        { ...monthly, id: '10', amount: '12000' },
        monthly,
      ],
      exceptions: [],
    };
    expect(monthlyAllocation(schedule, '2024-12').total).toBe('0.00');
    expect(monthlyAllocation(schedule, '2025-12').total).toBe('12000.00');
    expect(monthlyAllocation(schedule, '2026-02').total).toBe('0.00');
  });

  it('previews a historical adjustment without changing December', () => {
    const food = {
      versions: [
        {
          id: '1',
          effectiveMonth: '2025-01',
          amount: '10000',
          frequency: 'monthly' as const,
          months: [],
        },
      ],
      exceptions: [],
    };
    const adjusted = {
      ...food,
      exceptions: [
        {
          ...move,
          originalMonth: '2025-11',
          targetMonth: null,
          amountOverride: '15000',
        },
      ],
    };
    const [november] = previewAllocations(food, adjusted, [
      { month: '2025-11', actual: '14500' },
    ]);
    expect(november.before.remaining).toBe('-4500.00');
    expect(november.after.remaining).toBe('500.00');
    expect(monthlyAllocation(adjusted, '2025-12').total).toBe('10000.00');
  });
});
