import { useRef, useState } from 'react';
import { PrimaryButton, SecondaryButton } from '@/components/buttons';
import { ChoiceSheet } from '@/components/choice-sheet';
import type { ReviewInvestigation } from '@/api/monthly-review-api-client';
import { peso, ReviewCard, ReviewLink, ReviewText } from './monthly-review-ui';
import { requestFailureMessage } from '@/api/request-failure';

type Purchase = ReviewInvestigation['expenses'][number];

export function InvestigationPurchaseSheet({ purchase, onDismiss, onExpense, onExceptional }: {
  purchase: Purchase; onDismiss(): void; onExpense(): void; onExceptional?(exceptional: boolean): Promise<void>;
}) {
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function change() {
    if (!onExceptional || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await onExceptional(!purchase.exceptional);
      onDismiss();
    } catch (cause) {
      setError(requestFailureMessage(cause));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return <ChoiceSheet visible title={purchase.description || 'Purchase'} showClose dismissOnBackdrop={!busy}
    onDismiss={() => { if (!inFlight.current) onDismiss(); }}>
    <ReviewText numeric>{peso(purchase.amount)}{purchase.exceptional ? ' · Exceptional' : ''}</ReviewText>
    {onExceptional ? <>
      <ReviewText kind="support">{purchase.exceptional
        ? 'Include this purchase in spending patterns again.'
        : 'Keep this purchase in totals and leave it out of spending patterns.'}</ReviewText>
      <PrimaryButton label={purchase.exceptional ? 'Remove exceptional mark' : 'Mark exceptional'} disabled={busy} onPress={() => void change()} />
    </> : null}
    {error ? <ReviewText tone="negative">{error}</ReviewText> : null}
    <SecondaryButton label="View expense" disabled={busy} onPress={onExpense} />
  </ChoiceSheet>;
}

export function InvestigationActions({ categoryName, habit, progress, onCommit, onBudget }: {
  categoryName: string; habit?: () => void; progress?: string; onCommit?: () => void; onBudget(): void;
}) {
  return <>
    {habit ? <>
      <ReviewText kind="title">Ongoing habit</ReviewText>
      <ReviewCard>
        <ReviewLink label={'Reduce ' + categoryName + ' spending'} onPress={habit} />
        {progress ? <ReviewText kind="support">{progress}</ReviewText> : null}
      </ReviewCard>
    </> : onCommit ? <PrimaryButton label="Start a commitment" onPress={onCommit} /> : null}
    <SecondaryButton label="Review Budget" onPress={onBudget} />
  </>;
}
