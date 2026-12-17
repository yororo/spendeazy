import {
  assessBudget,
  recurringUnderuse,
  warningSettings,
} from './budget-warnings';
import type { CategorySchedule, WarningOptions } from './monthly-allocation';

function assess(
  actual: string,
  options: WarningOptions = {},
  month = '2026-01',
  complete = true,
  exceptions: CategorySchedule['exceptions'] = [],
) {
  return assessBudget(
    {
      versions: [
        {
          id: '1',
          frequency: 'monthly',
          months: [],
          effectiveMonth: '2025-01',
          amount: '100.00',
          ...options,
        },
      ],
      exceptions,
    },
    { actual, month, complete },
  );
}
describe('Category warnings', () => {
  it.each([
    ['89.99', 'within'],
    ['90.00', 'near-limit'],
    ['100.00', 'at-limit'],
    ['100.01', 'over'],
  ])('classifies %s as %s', (actual, status) => {
    expect(assess(actual).status).toBe(status);
  });
  it('retains limits and overruns independently of Category preferences', () => {
    const disabled = { nearLimitEnabled: false, underuseEnabled: false };
    expect(assess('85.00', { warningPercent: 85 }).status).toBe('near-limit');
    expect(assess('95.00', disabled).status).toBe('within');
    expect(assess('100.00', disabled).status).toBe('at-limit');
    expect(assess('100.01', disabled).status).toBe('over');
    expect(assess('10.00', disabled).underused).toBe(false);
  });
  it.each(['annual', 'selected'])(
    'defaults underuse off for %s',
    (frequency) => {
      expect(warningSettings({ frequency }).underuseEnabled).toBe(false);
    },
  );
  it('requires adjacent complete months strictly below half, including across December', () => {
    const previous = assess('49.99', {}, '2025-12');
    expect(recurringUnderuse(previous, assess('49.99'))).toBe(true);
    expect(recurringUnderuse(previous, assess('50.00'))).toBe(false);
    expect(recurringUnderuse(previous, assess('0.00', {}, '2026-02'))).toBe(
      false,
    );
    expect(
      recurringUnderuse(previous, assess('0.00', {}, '2026-01', false)),
    ).toBe(false);
    expect(
      recurringUnderuse(
        previous,
        assess('0.00', {}, '2026-01', true, [
          {
            originalMonth: '2026-01',
            skipped: true,
            targetMonth: null,
            amountOverride: null,
          },
        ]),
      ),
    ).toBe(false);
  });
});
