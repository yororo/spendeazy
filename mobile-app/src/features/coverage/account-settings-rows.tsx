import { Pencil } from 'lucide-react-native';
import { View } from 'react-native';
import { space, typeScale } from '@/constants/theme';
import { useAppTheme } from '@/navigation/app-theme';
import { Divider, ReviewLink, ReviewText, reviewSplit } from '@/features/home/monthly-review-ui';
import { useState } from 'react';
import { financialAccountLabel, financialAccountMonth, type FinancialAccount, type loadCoverageSettings } from '@/api/financial-accounts-api-client';
import { CompactAction, PrimaryButton, SecondaryButton } from '@/components/buttons';
import { ChoiceSheet } from '@/components/choice-sheet';
import { DesignSurface } from '@/components/design-surface';
import { BodyText, SupportingText } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { coverageDates } from './coverage-details-view';
import { monthTitle } from './month-picker-sheet';

export function AccountSettingsRows({ data, onCoverage, onEdit, onImport }: {
  data: Awaited<ReturnType<typeof loadCoverageSettings>>;
  onCoverage?: () => void;
  onEdit?: (account: FinancialAccount) => void;
  onImport(importId: string): void;
}) {
  const { palette } = useAppTheme();
  return <>
    {data.accounts.length === 0 ? <SupportingText>Import a statement to add your first Financial Account.</SupportingText> : null}
    {onCoverage ? <SecondaryButton label="Statement coverage" onPress={() => onCoverage?.()} /> : null}
    {data.accounts.map(account => {
      const imports = data.imports.filter(item => item.accountId === account.id).reverse();
      return <DesignSurface key={account.id} style={{ padding: space.cardInset, gap: space.fieldLabelGap }}>
        <View style={reviewSplit}>
          <ReviewText kind="title" grow>{financialAccountLabel(account)}</ReviewText>
          {onEdit ? <CompactAction label={'Edit ' + financialAccountLabel(account)} variant="icon"
            icon={<Pencil size={typeScale.sectionTitle} color={palette.brandPrimary} />} onPress={() => onEdit(account)} /> : null}
        </View>
        <SupportingText>{'Coverage starts ' + monthTitle(account.startMonth)}</SupportingText>
        {account.endMonth ? <SupportingText>{'Coverage ends ' + monthTitle(account.endMonth)}</SupportingText> : null}
        {imports.length ? <><Divider /><ReviewText kind="emphasis">Linked imports</ReviewText></> : null}
        {imports.map(item => <ReviewLink key={item.importId}
          label={item.fromDate && item.toDate ? coverageDates({ fromDate: item.fromDate, toDate: item.toDate }) + ', ' + item.fromDate.slice(0, 4) : 'Statement dates unavailable'}
          onPress={() => onImport(item.importId)} />)}
      </DesignSurface>;
    })}
  </>;
}

export function AccountEditor({ account, onDismiss, onSave }: {
  account: FinancialAccount;
  onDismiss(): void;
  onSave(body: { nickname: string | null; startMonth: string; endMonth: string | null }): Promise<void>;
}) {
  const [nickname, setNickname] = useState(account.nickname ?? '');
  const [startMonth, setStart] = useState(account.startMonth);
  const [end, setEnd] = useState(account.endMonth ?? '');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const endMonth = end.trim() || null;
  const start = startMonth.trim();
  const valid = financialAccountMonth.test(start) && (!endMonth || (financialAccountMonth.test(endMonth) && start <= endMonth)) && nickname.trim().length <= 100;
  async function save() {
    if (saving || !valid) return;
    setSaving(true);
    setFailed(false);
    try { await onSave({ nickname: nickname.trim() || null, startMonth: start, endMonth }); onDismiss(); }
    catch { setFailed(true); }
    finally { setSaving(false); }
  }
  return <ChoiceSheet title="Edit Financial Account" visible onDismiss={() => { if (!saving) onDismiss(); }}>
    <TextField label="Nickname" value={nickname} editable={!saving} onChangeText={setNickname} />
    <TextField label="Coverage start" placeholder="YYYY-MM" value={startMonth} editable={!saving} onChangeText={setStart} />
    <TextField label="Retirement month" placeholder="YYYY-MM (optional)" value={end} editable={!saving} onChangeText={setEnd} />
    <SupportingText>Use YYYY-MM. The retirement month is the last month that requires coverage.</SupportingText>
    {failed ? <BodyText>Account changes could not be saved.</BodyText> : null}
    <PrimaryButton label="Save account" busy={saving} disabled={!valid} onPress={() => void save()} />
    <SecondaryButton label="Cancel" disabled={saving} onPress={onDismiss} />
  </ChoiceSheet>;
}
