import { useState } from 'react';

import { ChoiceSheet } from '@/components/choice-sheet';
import { Screen, SupportingText } from '@/components/screen';
import { AnnualReportStatus } from '@/features/reports/annual-report-status';
import { AnnualReportView, type ReportMonth } from '@/features/reports/annual-report-view';

import { fictionalAnnualReport } from './annual-report-data';
import { scenarioFactories, type ScenarioId } from './scenarios';

export function FixtureReport({ scenario }: { scenario: ScenarioId }) {
  const [initial] = useState(scenarioFactories[scenario]);
  const [year, setYear] = useState(initial.year);
  const [mode, setMode] = useState(initial.mode);
  const [state, setState] = useState(initial.state);
  const [categoryId, setCategoryId] = useState<string>();
  const [month, setMonth] = useState<ReportMonth>();
  const report = state === 'loading' || state === 'error' ? undefined : fictionalAnnualReport(year, state === 'empty');

  return <Screen title="Annual report">
    <AnnualReportView mode={mode} onMode={setMode} year={report ? year : undefined} report={report}
      onYear={setYear} categoryId={categoryId} onCategory={setCategoryId}
      onCategoryRow={id => { setCategoryId(id); setMode('Spending'); }}
      onMonth={selected => setMonth(selected)} />
    {!report && <AnnualReportStatus failed={state === 'error'} onRetry={() => setState('populated')} />}
    {month && <ChoiceSheet title={month.month} visible showClose onDismiss={() => setMonth(undefined)}>
      <SupportingText>Fictional report month</SupportingText>
    </ChoiceSheet>}
  </Screen>;
}
