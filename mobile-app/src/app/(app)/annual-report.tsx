import { useLocalSearchParams, useRouter } from 'expo-router';

import { useSpaces } from '@/application/spaces/provider';
import { SpaceStatus } from '@/components/space-status';
import { AnnualReportEntry } from '@/features/reports/annual-report-entry';

export default function AnnualReportScreen() {
  const router = useRouter();
  const { sourceSpaceId, categoryId, year } = useLocalSearchParams<{ sourceSpaceId?: string; categoryId?: string; year?: string }>();
  const { active, loading } = useSpaces();

  return (
    <AnnualReportEntry
      key={[active?.id, year, categoryId].join(':')}
      mode={categoryId ? 'Spending' : 'Forecast'}
      initialCategoryId={categoryId}
      initialYear={year && /^(?!0000)[0-9]{4}$/u.test(year) ? year : undefined}
      onBack={router.back}
      headerAccessory={<SpaceStatus readOnly />}
      accessMessage={loading ? 'Loading Space…' : active && active.id === sourceSpaceId ? undefined : 'This report belongs to another Space.'}
    />
  );
}

