import { controlSize, radius, space, stroke, typeScale } from '@/constants/theme';
import { Pressable } from '@/components/pressable';
import { LoadError } from '@/components/inline-alert';
import { useState, type ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react-native';
import { Text, View } from 'react-native';
import { CompactAction, PrimaryButton, SecondaryButton } from '@/components/buttons';
import { ChoiceSheet } from '@/components/choice-sheet';
import { DesignSurface } from '@/components/design-surface';
import { Screen, SupportingText } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { useAppTheme } from '@/navigation/app-theme';
import { defaultCoverageMonth, matchingAccounts, resolveImportCoverage, type AccountChoice } from './account-matching';
import { ProviderIdentity } from './provider-identity';
import type { ReviewState } from './review-model';

const newAccount = 'new';

export function StatementAccountMatchView({ review, readOnly, onContinue, onCancel, onRetry }: {
  review: ReviewState;
  readOnly: boolean;
  onContinue(choice: AccountChoice): void;
  onCancel(): void;
  onRetry(): void;
}) {
  const { palette, fonts } = useAppTheme();
  const accounts = review.catalog.snapshot?.accounts ?? [];
  const matches = matchingAccounts(review.original, accounts);
  const [accountId, setAccountId] = useState(review.accountChoice ? review.accountChoice.accountId ?? newAccount : null);
  const [nickname, setNickname] = useState(review.accountChoice?.accountId === null ? review.accountChoice.nickname : '');
  const [lastFour, setLastFour] = useState(review.accountChoice?.accountId === null ? review.accountChoice.lastFour : '');
  const [startMonth, setStartMonth] = useState(review.accountChoice?.accountId === null ? review.accountChoice.startMonth : defaultCoverageMonth(review.original));
  const [sheet, setSheet] = useState(false);
  const wallet = review.original.account.statementType === 'e-wallet';
  const addLabel = wallet ? 'Add a wallet' : 'Add a card';
  const options = [...matches.map(account => ({
    id: account.id,
    label: [account.nickname, account.lastFour ? '••' + account.lastFour : null].filter(Boolean).join(' ') ||
      'Account ' + account.id,
    period: account.endMonth ? account.startMonth + ' – ' + account.endMonth : 'Since ' + account.startMonth,
  })), { id: newAccount, label: addLabel, period: null }];
  const selected = options.find(option => option.id === accountId);
  const choice: AccountChoice | null = accountId === newAccount ? { accountId: null, nickname, lastFour, startMonth }
    : accountId ? { accountId } : null;
  const coverage = resolveImportCoverage(review.original, accounts, choice, new Date());
  const ready = review.catalog.status === 'ready';
  const disabled = readOnly || !ready;
  const dates = review.original.dates;
  return <Screen title="Match a statement" onBack={onCancel}>
    <MatchCard>
      <ProviderIdentity account={review.original.account} />
      <SupportingText>{dates.historyPeriod ? dates.historyPeriod.from + ' – ' + dates.historyPeriod.to :
        dates.statementDate ?? 'Statement date unavailable'}</SupportingText>
      {matches.length > 1 ? <SupportingText>{wallet ? 'Multiple wallets use this format. Check the wallet before continuing.' :
        'Multiple cards use this format. Check the card before continuing.'}</SupportingText> : null}
    </MatchCard>
    <MatchCard>
      <Text accessibilityRole="header" style={{ color: palette.textPrimary, fontFamily: fonts.semibold, fontSize: typeScale.sectionTitle }}>Financial Account</Text>
      {review.catalog.status === 'failed' ? <LoadError title="Import setup unavailable" message="Couldn’t load accounts, Categories and Rules." onRetry={onRetry} /> : !ready ? <SupportingText>Loading accounts…</SupportingText> : <>
        <Pressable accessibilityRole="button" accessibilityLabel={'Financial Account, ' + (selected?.label ?? 'Choose account')}
          accessibilityState={{ disabled, expanded: sheet }} disabled={disabled} onPress={() => setSheet(true)}
          style={{ minHeight: controlSize.field, flexDirection: 'row', alignItems: 'center', gap: space.rowGap, paddingHorizontal: space.cardGap,
            borderColor: palette.fieldBorder, borderWidth: stroke.thin, borderRadius: radius.control }}>
          <Text style={{ flex: 1, color: palette.textPrimary, fontFamily: fonts.medium, fontSize: typeScale.body }}>{selected?.label ?? 'Choose account'}</Text>
          <ChevronDown size={typeScale.sectionTitle} color={palette.textSecondary} />
        </Pressable>
        {accountId === newAccount ? <>
          <TextField label="Nickname" value={nickname} editable={!disabled} onChangeText={setNickname} />
          {wallet ? null : <TextField label="Last four digits" keyboardType="decimal-pad" value={lastFour} editable={!disabled}
            onChangeText={value => setLastFour(value.replace(/\D/gu, '').slice(0, 4))} />}
          <TextField label="Coverage starts" placeholder="YYYY-MM" value={startMonth} editable={!disabled} onChangeText={setStartMonth} />
          <SupportingText>Earlier months stay outside this account’s coverage.</SupportingText>
        </> : null}
        {choice && coverage && !coverage.fromDate ? <SupportingText>Coverage dates are unconfirmed for this statement.</SupportingText> : null}
      </>}
    </MatchCard>
    <PrimaryButton label="Review transactions" disabled={disabled || !coverage} onPress={() => { if (ready && coverage && choice) onContinue(choice); }} />
    <SecondaryButton label="Cancel" onPress={onCancel} />
    <ChoiceSheet title="Financial Account" visible={sheet} showClose onDismiss={() => setSheet(false)}>
      {options.map(option => <CompactAction key={option.id}
        label={option.period ? option.label + ' · ' + option.period : option.label} wrapLabel
        variant="quiet" selected={option.id === accountId}
        icon={option.id === accountId ? <Check size={typeScale.sectionTitle} color={palette.brandPrimary} /> : undefined}
        onPress={() => { setAccountId(option.id); setSheet(false); }} />)}
    </ChoiceSheet>
  </Screen>;
}

function MatchCard({ children }: { children: ReactNode }) {
  return <DesignSurface><View style={{ padding: space.cardGap, gap: space.rowGap }}>{children}</View></DesignSurface>;
}
