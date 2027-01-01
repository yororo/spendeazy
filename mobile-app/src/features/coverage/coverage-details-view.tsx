import { space } from '@/constants/theme';
import { useState } from 'react';
import { View } from 'react-native';
import { coverageReasons, financialAccountLabel, type CoverageConfirmation, type CoverageRange, type CoverageReason, type FinancialAccount } from '@/api/financial-accounts-api-client';
import type { MonthlyReview } from '@/api/monthly-review-api-client';
import { CompactAction, PrimaryButton, SecondaryButton } from '@/components/buttons';
import { ChoiceSheet } from '@/components/choice-sheet';
import { DesignSurface } from '@/components/design-surface';
import { BodyText, SupportingText } from '@/components/screen';
import { CoverageMark, coverageLabels } from './month-picker-sheet';

export function coverageDates({ fromDate, toDate }: CoverageRange) {
  const format = (value: string) => new Date(value + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  if (fromDate === toDate) return format(fromDate);
  return format(fromDate) + '–' + (fromDate.slice(0, 7) === toDate.slice(0, 7) ? Number(toDate.slice(-2)) : format(toDate));
}

export function CoverageDetailsView({ coverage, accounts, confirmations, onImport, onConfirm, onRevoke, initialGap }: {
  coverage: MonthlyReview['report']['coverage'];
  accounts: FinancialAccount[];
  confirmations: CoverageConfirmation[];
  onImport?: () => void;
  onConfirm?: (accountId: string, gap: CoverageRange, reason: CoverageReason) => Promise<void>;
  onRevoke?: (item: CoverageConfirmation) => Promise<void>;
  initialGap?: { accountId: string; gap: CoverageRange };
}) {
  const [target, setTarget] = useState(initialGap ?? null);
  const [reason, setReason] = useState<CoverageReason | null>(null);
  const [revoking, setRevoking] = useState<CoverageConfirmation | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const isUnconfirmed = coverage.status === 'unconfirmed';
  const completeCount = coverage.accounts.filter(account => account.gaps.length === 0).length;
  function accountName(id: string) {
    const account = accounts.find(item => item.id === id);
    return account ? financialAccountLabel(account) : 'Financial Account';
  }
  async function mutate(operation: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      await operation();
      setTarget(null);
      setRevoking(null);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return <>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.inline }}>
      <CoverageMark status={coverage.status} /><BodyText>{coverageLabels[coverage.status]}</BodyText>
    </View>
    <DesignSurface style={{ padding: space.cardInset, gap: space.cardInset }}>
      <BodyText>{isUnconfirmed ? 'Coverage unconfirmed' : coverage.status === 'in_progress' ? 'Coverage so far'
        : completeCount + ' of ' + coverage.accounts.length + (coverage.accounts.length === 1 ? ' account complete' : ' accounts complete')}</BodyText>
      {isUnconfirmed ? <SupportingText>Import a statement to identify the accounts used this month.</SupportingText> : null}
      {coverage.accounts.map(account => <View key={account.accountId} style={{ flexDirection: 'row', gap: space.contentGap }}>
        <CoverageMark status={account.gaps.length ? 'incomplete' : coverage.status === 'in_progress' ? 'in_progress' : 'complete'} />
        <View style={{ flex: 1, gap: space.fieldLabelGap }}>
          <BodyText>{accountName(account.accountId)}</BodyText>
          {account.statements.map(range => <SupportingText key={range.fromDate}>{coverageDates(range) + ' · Statement records'}</SupportingText>)}
          {account.hasUndatedStatement ? <SupportingText>Statement dates unavailable</SupportingText> : null}
          {account.confirmations.map(range => <SupportingText key={range.fromDate}>{'Manually confirmed · ' + coverageDates(range)}</SupportingText>)}
          {confirmations.filter(item => item.accountId === account.accountId).map(item => <View key={item.id} style={{ gap: space.rowGap }}>
            <SupportingText>{coverageDates(item) + ' · ' + coverageReasons[item.reason]}</SupportingText>
            {onRevoke ? <CompactAction variant="quiet" label="Revoke confirmation" accessibilityLabel={'Revoke confirmation for ' + coverageDates(item)}
              onPress={() => { setError(false); setRevoking(item); }} /> : null}
          </View>)}
          {account.gaps.map(gap => <View key={gap.fromDate} style={{ gap: space.rowGap }}>
            <SupportingText>{'Missing ' + coverageDates(gap)}</SupportingText>
            {onConfirm ? <CompactAction variant="quiet" label="Confirm gap" accessibilityLabel={'Confirm gap for ' + accountName(account.accountId) + ', ' + coverageDates(gap)}
              onPress={() => { setReason(null); setError(false); setTarget({ accountId: account.accountId, gap }); }} /> : null}
          </View>)}
        </View>
      </View>)}
    </DesignSurface>
    <SupportingText>Cash expenses count toward spending. They do not require a statement.</SupportingText>
    {onImport ? <PrimaryButton label={isUnconfirmed ? 'Start first import' : 'Import statement'} onPress={onImport} /> : null}
    <ChoiceSheet title="Confirm coverage" visible={!!target} onDismiss={() => { if (!busy) setTarget(null); }}>
      {target ? <><BodyText>{accountName(target.accountId)}</BodyText><SupportingText>{'Missing ' + coverageDates(target.gap)}</SupportingText></> : null}
      <SupportingText>Confirm only if no expenses are missing from this period.</SupportingText>
      {(Object.entries(coverageReasons) as [CoverageReason, string][]).map(([key, label]) =>
        <CompactAction key={key} label={label} variant="segmented" wrapLabel selected={reason === key} disabled={busy} onPress={() => setReason(key)} />)}
      <SupportingText>This gap will be marked as manually confirmed for both members.</SupportingText>
      {error ? <BodyText>Coverage could not be confirmed. Try again.</BodyText> : null}
      <PrimaryButton label={target ? 'Confirm ' + coverageDates(target.gap) : 'Confirm'} disabled={!reason || busy} busy={busy}
        onPress={() => { if (target && reason && onConfirm) void mutate(() => onConfirm(target.accountId, target.gap, reason)); }} />
      <SecondaryButton label="Cancel" disabled={busy} onPress={() => setTarget(null)} />
    </ChoiceSheet>
    <ChoiceSheet title="Revoke confirmation?" visible={!!revoking} onDismiss={() => { if (!busy) setRevoking(null); }}>
      {revoking ? <SupportingText>{accountName(revoking.accountId) + ' · ' + coverageDates(revoking)}</SupportingText> : null}
      <SupportingText>The gap will reopen if statement records do not cover these dates.</SupportingText>
      {error ? <BodyText>Confirmation could not be revoked. Try again.</BodyText> : null}
      <PrimaryButton label="Revoke confirmation" tone="destructive" busy={busy} onPress={() => { if (revoking && onRevoke) void mutate(() => onRevoke(revoking)); }} />
      <SecondaryButton label="Cancel" disabled={busy} onPress={() => setRevoking(null)} />
    </ChoiceSheet>
  </>;
}
