import { contentColumn, controlSize, iconSize, space, typeScale } from '@/constants/theme';
import { InlineAlert } from '@/components/inline-alert';
import { useEffect, useState } from 'react';
import { List, TriangleAlert } from 'lucide-react-native';
import { BackHandler, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CompactAction, PrimaryButton, SecondaryButton } from '@/components/buttons';
import { CenteredDialog } from '@/components/choice-sheet';
import { CategoryIconMark } from '@/components/category-mark';
import { CanvasBackground, DesignSurface } from '@/components/design-surface';
import { BodyText, SupportingText } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { SpaceStatus } from '@/components/space-status';
import { CATEGORY_COLOR_VALUES } from '@/features/categories/category-catalog';
import { useAppTheme } from '@/navigation/app-theme';
import { decimalAmount } from './values';
import type { useImportConfirmation } from './use-import-confirmation';
import { ProviderIdentity } from './provider-identity';
import { confirmationWarnings } from './confirmation-warnings';

function withThousandsSeparators(value: string | number) {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function readableDate(value: string) {
  const [year, month, day] = value.split('-');
  const months = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'Jun.', 'Jul.', 'Aug.', 'Sep.', 'Oct.', 'Nov.', 'Dec.'];
  return `${months[Number(month) - 1]} ${Number(day)}, ${year}`;
}

export function ImportConfirmationView({ controller: c, readOnly, onDiscard }: {
  controller: ReturnType<typeof useImportConfirmation>; destination: string; readOnly: boolean; onDiscard(): void;
}) {
  const { palette, fonts } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const [closing, setClosing] = useState(false);
  const [showMatches, setShowMatches] = useState(false);
  useEffect(() => {
    const handler = BackHandler.addEventListener('hardwareBackPress', () => { if (!c.locked) c.back(); return true; });
    return () => handler.remove();
  }, [c]);
  const h = c.handoff; const summary = c.summary;
  if (!h || !summary) return null;
  const statement = h.original;
  const statementDate = statement.dates.statementDate ? readableDate(statement.dates.statementDate)
    : statement.dates.historyPeriod ? `${readableDate(statement.dates.historyPeriod.from)} to ${readableDate(statement.dates.historyPeriod.to)}` : null;
  const segments = summary.categories.map((item, index) => {
    const fraction = summary.total === 0n ? 0 : Number(item.total * 1000000n / summary.total) / 1000000;
    const preceding = summary.categories.slice(0, index).reduce((sum, category) => sum + category.total, 0n);
    const start = summary.total === 0n ? 0 : Number(preceding * 1000000n / summary.total) / 1000000;
    return { ...item, fraction, start };
  });
  const warning = !!c.preview?.warnings.length;
  const formatAmount = (value: bigint) => withThousandsSeparators(decimalAmount(value));
  const total = formatAmount(summary.total);
  const centerTotal = fontScale <= 1.2 && total.length <= 11;
  return <View style={{ flex: 1, backgroundColor: palette.canvas }}>
    <CanvasBackground />
    <ScrollView contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false} contentContainerStyle={{ ...contentColumn, paddingTop: insets.top + space.cardGap, paddingBottom: insets.bottom + space.dialogInset, paddingHorizontal: space.section, gap: space.section }}>
      <ScreenHeader title="Import statement" />
      <View accessibilityLabel="Step 3 of 3, Confirm" style={{ flexDirection: 'row', gap: space.inline }}>
        {['Select file', 'Update', 'Confirm'].map((label, index) => <View key={label} style={{ flex: 1, gap: space.compactInset }}>
          <View style={{ height: controlSize.stepHeight, backgroundColor: index === 2 ? palette.brandPrimary : palette.divider }} />
          <Text style={{ fontSize: typeScale.metadata, fontFamily: fonts.medium, color: index === 2 ? palette.brandPrimary : palette.textSecondary }}>{label}</Text>
        </View>)}
      </View>
      <DesignSurface style={{ padding: space.section, gap: space.section }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.group }}>
          <View accessible accessibilityLabel={`${statement.account.provider.toUpperCase()}, ${statement.account.format}${statementDate ? `. Statement date: ${statementDate}` : ''}`} style={{ flex: 1, gap: space.rowGap }}>
            <ProviderIdentity account={statement.account} showName={false} />
            {statementDate ? <Text style={{ color: palette.textSecondary, fontFamily: fonts.regular, fontSize: typeScale.metadata }}>{statementDate}</Text> : null}
          </View>
          <SpaceStatus readOnly />
        </View>
        <View style={{ flexDirection: 'row', gap: space.group }}>
          {[['Found', summary.found], ['Import', summary.included], ['Excluded', summary.excluded]].map(([label, count]) => <View key={label} accessible accessibilityLabel={`${label}: ${withThousandsSeparators(count)}`} style={{ flex: 1, alignItems: 'center', gap: space.rowGap }}>
            <Text style={{ color: palette.textPrimary, fontFamily: fonts.semibold, fontSize: typeScale.sectionTitle }}>{withThousandsSeparators(count)}</Text>
            <Text style={{ color: palette.textSecondary, fontFamily: fonts.regular, fontSize: typeScale.metadata }}>{String(label)}</Text>
          </View>)}
        </View>
      </DesignSurface>
      <View style={{ alignItems: 'center', gap: space.cardGap }}>
        <View style={{ width: 224, height: 224 }}>
          <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Svg width={224} height={224} viewBox="0 0 224 224">
            <Circle cx={112} cy={112} r={96} stroke={palette.divider} strokeWidth={14} fill="none" />
            {segments.map(s => <Circle key={s.category.id} cx={112} cy={112} r={96} fill="none" stroke={CATEGORY_COLOR_VALUES[s.category.colorKey]} strokeWidth={14}
              strokeDasharray={`${s.fraction * 603.186} 603.186`} strokeDashoffset={-s.start * 603.186} rotation={-90} origin="112,112" />)}
          </Svg>
          </View>
          {centerTotal ? <View style={{ position: 'absolute', top: 0, left: 22, right: 22, bottom: 0, justifyContent: 'center', alignItems: 'center', gap: space.fieldLabelGap }}>
            <SupportingText>₱</SupportingText>
            <Text accessibilityLabel={`Reviewed import total, ₱${total}`} style={{ color: palette.textPrimary, fontFamily: fonts.semibold, fontSize: typeScale.pageTitle }}>{total}</Text>
            <SupportingText>to import</SupportingText>
          </View> : null}
        </View>
        {!centerTotal ? <View style={{ alignItems: 'center', gap: space.fieldLabelGap }}>
          <Text accessibilityRole="header" style={{ color: palette.textPrimary, fontFamily: fonts.semibold, fontSize: typeScale.budgetAmount }}>{`₱${total}`}</Text>
          <SupportingText>Reviewed import total</SupportingText>
        </View> : null}
      </View>
      <View style={{ gap: space.cardInset }}>
        {summary.categories.map(({ category, total }) => <View key={category.id} accessible accessibilityLabel={`${category.name}, ₱${formatAmount(total)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.group }}>
          <CategoryIconMark iconKey={category.iconKey} colorKey={category.colorKey} />
          <View style={{ flex: 1 }}><BodyText>{category.name}</BodyText></View><BodyText>{`₱${formatAmount(total)}`}</BodyText>
        </View>)}
      </View>
      <View accessibilityLiveRegion="polite" style={{ gap: space.group }}>
        {confirmationWarnings(c.preview?.warnings ?? []).map(w => <View key={w.id} style={{ gap: space.rowGap }}>
          <InlineAlert tone="warning" title={w.type === 'probable_duplicate' ? 'Possible duplicates' : 'Check statement'} message={w.message} />
          {w.type === 'probable_duplicate' && w.sourceRowIds.length > 0 ? <>
            <CompactAction label={showMatches ? 'Hide matches' : 'View matches'} variant="quiet"
              icon={<List color={palette.stateWarning} size={typeScale.body} />} onPress={() => setShowMatches(value => !value)} />
            {showMatches ? h.rows.filter(row => w.sourceRowIds.includes(row.sourceRowId)).map(row => <View key={row.sourceRowId} style={{ gap: space.rowGap }}>
              <BodyText>{row.values.description}</BodyText>
              <SupportingText>{`${readableDate(row.values.expenseDate)} · ₱${withThousandsSeparators(row.values.amount)}`}</SupportingText>
            </View>) : null}
          </> : null}
        </View>)}
        {c.message ? <View accessibilityRole="alert" accessibilityLiveRegion="assertive" style={{ gap: space.inline }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.inline }}>
            <TriangleAlert size={iconSize.action} color={palette.stateNegative} accessible={false} />
            <Text style={{ color: palette.stateNegative, fontFamily: fonts.semibold, fontSize: typeScale.button }}>Import blocked</Text>
          </View>
          <Text style={{ color: palette.stateNegative, fontFamily: fonts.regular, fontSize: typeScale.button }}>{c.message}</Text>
        </View> : null}
        {readOnly ? <SupportingText>This destination is read-only. Your review remains available to inspect.</SupportingText> : null}
        {!c.canSend ? <SupportingText>Saving is unavailable.</SupportingText> : null}
      </View>
      {c.phase === 'failed' ? <SecondaryButton label="Retry final check" onPress={c.retryPreview} /> : null}
      <SecondaryButton label="Back to review" disabled={c.locked} onPress={c.back} />
      <SecondaryButton label="Close" disabled={c.locked} onPress={() => setClosing(true)} />
      <PrimaryButton label={c.phase === 'previewing' ? 'Validating statement' : c.phase === 'uncertain' ? 'Retry same import' : warning ? 'Import anyway' : `Import`} busy={c.phase === 'saving' || c.phase === 'previewing'} showSpinner={c.phase === 'previewing'}
        disabled={!c.canSend || readOnly || !['ready', 'uncertain'].includes(c.phase)} onPress={() => c.submit(warning)} />
    </ScrollView>
    <CenteredDialog visible={closing} title="Discard Statement Import?" onDismiss={() => setClosing(false)}>
      <SupportingText>This clears the living review and all staged Rules.</SupportingText>
      <SecondaryButton label="Keep editing" onPress={() => setClosing(false)} />
      <PrimaryButton label="Discard" tone="destructive" onPress={() => { setClosing(false); onDiscard(); }} />
    </CenteredDialog>
  </View>;
}
