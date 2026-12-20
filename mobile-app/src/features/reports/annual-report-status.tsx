import { LoadError } from '@/components/inline-alert';
import { SupportingText } from '@/components/screen';

export function AnnualReportStatus({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  return failed ? <LoadError title="Report unavailable" message="We couldn’t load your report." onRetry={onRetry} />
    : <SupportingText>Loading annual report…</SupportingText>;
}
