import type { ReportMode } from '../../features/reports/annual-report-model';

export type ReportScenario = { mode: ReportMode; year: string; state: 'populated' | 'loading' | 'empty' | 'error' };

function annualReport(mode: ReportMode, state: ReportScenario['state'] = 'populated') {
  return (): ReportScenario => ({ mode, state, year: '2026' });
}

export const scenarioFactories = {
  'annual-report.spending': annualReport('Spending'),
  'annual-report.categories': annualReport('Categories'),
  'annual-report.forecast': annualReport('Forecast'),
  'annual-report.loading': annualReport('Spending', 'loading'),
  'annual-report.empty': annualReport('Spending', 'empty'),
  'annual-report.error': annualReport('Spending', 'error'),
};

export type ScenarioId = keyof typeof scenarioFactories;
