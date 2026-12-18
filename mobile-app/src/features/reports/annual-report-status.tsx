import { SecondaryButton } from '@/components/buttons';
import { SupportingText } from '@/components/screen';

export function AnnualReportStatus({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  return failed ? <>
    <SupportingText>Annual report could not be loaded.</SupportingText>
    <SecondaryButton label="Retry" onPress={onRetry} />
  </> : <SupportingText>Loading annual report…</SupportingText>;
}
