import type { AnnualReport } from '../../api/monthly-review-response';

const fixedMonth = '2026-07';
const categoryPlans = [
  { id: '1', name: 'Groceries', allocation: 7400, samples: [6200, 7100, 8100, 6650, 7590, 6840] },
  { id: '2', name: 'Housing', allocation: 15500, samples: [15500, 15500, 15500, 15500, 15500, 15500] },
  { id: '3', name: 'Transportation', allocation: 3800, samples: [2325, 2870, 3425, 2410, 4320, 2715] },
  { id: '4', name: 'Home maintenance', allocation: 2700, samples: [1810, 900, 5400, 1165, 780, 2300] },
];

const amount = (value: number) => value.toFixed(2);
const comparison = (actual: number, allocated: number) => ({
  actual: amount(actual), allocated: amount(allocated), variance: amount(actual - allocated),
});

type ReportMonth = AnnualReport['months'][number];

function summarize(months: ReportMonth[]) {
  const actual = months.reduce((sum, month) => sum + Number(month.comparison?.actual ?? 0), 0);
  const allocated = months.reduce((sum, month) => sum + Number(month.comparison?.allocated ?? 0), 0);
  const forecast = months.reduce((sum, month) => sum + Number(month.forecastAllocated), 0);
  return { months, comparison: comparison(actual, allocated), forecastAllocated: amount(forecast) };
}

export function fictionalAnnualReport(year: string, empty: boolean): AnnualReport {
  const months: ReportMonth[] = Array.from({ length: 12 }, (_, index) => {
    const month = year + '-' + String(index + 1).padStart(2, '0');
    const coverageStatus = month > fixedMonth ? 'future' : month === fixedMonth ? 'in_progress'
      : empty ? 'unconfirmed' : year === '2026' && index === 2 ? 'incomplete' : 'complete';
    return { month, coverageStatus, comparison: null, forecastAllocated: '0.00' };
  });

  const categories = empty ? [] : categoryPlans.map(({ id, name, allocation, samples }, categoryIndex) => ({
    categoryId: id, name, iconKey: null, colorKey: null,
    ...summarize(months.map((month, index) => {
      const actual = samples[index % samples.length] - (year === '2026' ? 0 : 100 * (categoryIndex + 1));
      return {
        ...month,
        comparison: month.coverageStatus === 'complete' ? comparison(actual, allocation) : null,
        forecastAllocated: amount(allocation),
      };
    })),
  }));

  const totals = months.map((month, index) => {
    const rows = categories.map(category => category.months[index]);
    const sumActual = rows.reduce((sum, row) => sum + Number(row.comparison?.actual ?? 0), 0);
    const sumAllocated = rows.reduce((sum, row) => sum + Number(row.forecastAllocated), 0);
    return {
      ...month,
      comparison: month.coverageStatus === 'complete' ? comparison(sumActual, sumAllocated) : null,
      forecastAllocated: amount(sumAllocated),
    };
  });

  return {
    year, currentMonth: fixedMonth, categories,
    completeMonthCount: totals.filter(month => month.comparison).length,
    ...summarize(totals),
  };
}
