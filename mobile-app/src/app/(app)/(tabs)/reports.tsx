import { useSpaces } from '@/application/spaces/provider';
import { ReviewHeader } from '@/components/review-header';
import { AnnualReportEntry } from '@/features/reports/annual-report-entry';

export default function ReportsScreen() {
  const { active } = useSpaces();

  return <AnnualReportEntry key={active?.id} mode="Spending" headerAccessory={<ReviewHeader compact />} />;
}
