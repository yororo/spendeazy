import { useCallback, useState, type ReactNode } from 'react';
import { useRouter } from 'expo-router';

import { loadAnnualReport } from '@/api/monthly-review-api-client';
import { useAuthorizedClient } from '@/application/authorized-client';
import { useSpaces } from '@/application/spaces/provider';
import { SecondaryButton } from '@/components/buttons';
import { Screen, SupportingText } from '@/components/screen';
import { useFocusedReviewData } from '@/features/home/use-focused-review-data';

import { type ReportMode } from './annual-report-model';
import { AnnualReportView } from './annual-report-view';

type EntryProps = {
  mode: ReportMode;
  headerAccessory?: ReactNode;
  onBack?: () => void;
  accessMessage?: string;
  initialYear?: string;
  initialCategoryId?: string;
};

export function AnnualReportEntry(props: EntryProps) {
  const { active, loading } = useSpaces();
  const options = useAuthorizedClient();
  const accessMessage = props.accessMessage ?? (loading ? 'Loading Space…' : 'Select a Space to view reports.');
  if (!active || options.scope.spaceId !== active.id || props.accessMessage) {
    return <Screen title="Annual report" headerAccessory={props.headerAccessory} onBack={props.onBack}>
      <SupportingText>{accessMessage}</SupportingText>
    </Screen>;
  }
  return <ScopedAnnualReport key={options.scope.generation + ':' + active.id} {...props} spaceId={active.id} />;
}

function ScopedAnnualReport({ mode: entryMode, initialYear, initialCategoryId, headerAccessory, onBack, spaceId }: EntryProps & { spaceId: string }) {
  const options = useAuthorizedClient();
  const router = useRouter();
  const [mode, setMode] = useState(entryMode);
  const [year, setYear] = useState(initialYear);
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const load = useCallback(() => loadAnnualReport(options, spaceId, year), [options, spaceId, year]);
  const data = useFocusedReviewData(load, options.isCurrent);
  const report = data.value?.year === (year ?? data.value?.year) ? data.value : undefined;
  const visibleYear = year ?? report?.year;

  return <Screen title="Annual report" headerAccessory={headerAccessory} onBack={onBack}
    onRefresh={data.refresh} refreshing={data.refreshing}>
    <AnnualReportView mode={mode} onMode={setMode} year={visibleYear} report={report} onYear={setYear}
      categoryId={categoryId} onCategory={setCategoryId}
      onCategoryRow={selected => router.push({ pathname: '/annual-report', params: {
        sourceSpaceId: spaceId, year: visibleYear, categoryId: selected,
      } })}
      onMonth={(month, selectedCategoryId = categoryId) => {
        const params = { spaceId, month: month.month };
        if (!month.comparison) router.push({ pathname: '/statement-coverage', params });
        else if (report?.categories.some(row => row.categoryId === selectedCategoryId)) {
          router.push({ pathname: '/category-investigation', params: { ...params, categoryId: selectedCategoryId } });
        } else router.push({ pathname: '/review-findings', params: { ...params, mode: 'report' } });
      }} />
    {!report ? data.failed && !data.refreshing ? <>
      <SupportingText>Annual report could not be loaded.</SupportingText>
      <SecondaryButton label="Retry" onPress={data.refresh} />
    </> : <SupportingText>Loading annual report…</SupportingText> : null}
  </Screen>;
}
