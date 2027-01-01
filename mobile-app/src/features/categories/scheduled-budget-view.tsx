import { controlSize, iconSize, numericText, space, stroke, typeScale } from '@/constants/theme';
import { Pressable } from '@/components/pressable';
import { InlineAlert, LoadError } from '@/components/inline-alert';
import { useState, type ReactNode } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Plus } from 'lucide-react-native';
import { Switch, Text, View } from 'react-native';
import type { BudgetPlanCategory, BudgetPreview, BudgetRevision, BudgetSchedule } from '@/api/categories-api-client';
import { CompactAction, PrimaryButton, SecondaryButton } from '@/components/buttons';
import { CategoryIconMark } from '@/components/category-mark';
import { ChoiceSheet } from '@/components/choice-sheet';
import { DesignSurface } from '@/components/design-surface';
import { Screen } from '@/components/screen';
import { ListSkeleton } from '@/components/skeleton';
import { TextField } from '@/components/text-field';
import { useAppTheme } from '@/navigation/app-theme';

const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const rowStyle = { flexDirection: 'row', alignItems: 'center', gap: space.fieldLabelGap } as const;
const cardStyle = { paddingHorizontal: space.screenHorizontal, paddingVertical: space.sheetPaddingTop, gap: space.fieldLabelGap };
const schedules = { monthly: 'Every month', annual: 'Once a year', selected: 'Selected months' } as const;

export const validBudgetMonth = (value: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
export function currentBudgetMonth() {
  const date = new Date();
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0');
}
export function shiftBudgetMonth(month: string, offset: number) {
  const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5)) - 1 + offset;
  if (index < 0 || index >= 120000) return month;
  return String(Math.floor(index / 12)).padStart(4, '0') + '-' + String(index % 12 + 1).padStart(2, '0');
}
export const budgetMonthLabel = (month: string) => monthNames[Number(month.slice(-2)) - 1] + ' ' + month.slice(0, 4);
const cents = (amount: string) => BigInt(amount.replace('.', ''));
const decimal = (amount: bigint) => (amount / 100n).toString() + '.' + (amount % 100n).toString().padStart(2, '0');
const pesos = (amount: string) => '₱' + amount.replace(/\.00$/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const scheduleLabel = (version: BudgetSchedule | null) => version?.frequency === 'monthly' ? schedules.monthly : version?.months.map(m => monthNames[m - 1]).join(', ') ?? 'Outside schedule';

export function BudgetText({ children, kind = 'body' }: { children: ReactNode; kind?: 'body' | 'title' | 'muted' | 'amount' | 'total' | 'error' }) {
  const { palette, fonts } = useAppTheme();
  return <Text accessibilityRole={kind === 'title' ? 'header' : undefined}
    accessibilityLiveRegion={kind === 'error' ? 'polite' : undefined}
    style={{ flexShrink: 1,
      color: kind === 'muted' ? palette.textSecondary : kind === 'error' ? palette.stateNegative : palette.textPrimary,
      fontFamily: ['title', 'total', 'amount'].includes(kind) ? fonts.semibold : fonts.medium,
      fontSize: kind === 'total' ? typeScale.pageTitle : kind === 'title' ? typeScale.sectionTitle : kind === 'muted' ? typeScale.supporting : kind === 'amount' ? typeScale.sectionTitle : typeScale.body,
      ...(['amount', 'total'].includes(kind) ? numericText : {}),
    }}>{children}</Text>;
}

function SelectField<T extends string>({ label, value, choices, onChange, disabled }: {
  label: string; value: T; choices: readonly { value: T; label: string }[]; onChange: (value: T) => void; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return <View style={{ gap: space.rowGap }}>
    <BudgetText kind="muted">{label}</BudgetText>
    <SecondaryButton label={choices.find(choice => choice.value === value)?.label ?? label}
      icon={ChevronDown} disabled={disabled} onPress={() => setOpen(true)} />
    <ChoiceSheet title={label} visible={open} onDismiss={() => setOpen(false)} showClose>
      {choices.map(choice => <CompactAction key={choice.value} label={choice.label} selected={value === choice.value}
        onPress={() => { onChange(choice.value); setOpen(false); }} />)}
    </ChoiceSheet>
  </View>;
}

function MonthControl({ label, value, onChange, disabled }: { label: string; value: string; onChange: (month: string) => void; disabled?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const { palette } = useAppTheme();
  return <>
    <View style={rowStyle}>
      <CompactAction variant="icon" label={'Previous ' + label.toLowerCase()} icon={<ChevronLeft size={iconSize.standard} color={palette.textPrimary} />}
        disabled={disabled} onPress={() => onChange(shiftBudgetMonth(value, -1))} />
      <View style={{ flex: 1 }}>
        <SecondaryButton label={budgetMonthLabel(value)} disabled={disabled} onPress={() => setDraft(value)} />
      </View>
      <CompactAction variant="icon" label={'Next ' + label.toLowerCase()} icon={<ChevronRight size={iconSize.standard} color={palette.textPrimary} />}
        disabled={disabled} onPress={() => onChange(shiftBudgetMonth(value, 1))} />
    </View>
    <ChoiceSheet title={label} visible={draft !== null} onDismiss={() => setDraft(null)} showClose>
      <TextField label="Month (YYYY-MM)" value={draft ?? ''} onChangeText={value => setDraft(value.slice(0, 7))} placeholder="YYYY-MM" />
      <PrimaryButton label="Select month" disabled={!validBudgetMonth(draft ?? '')} onPress={() => { if (draft) onChange(draft); setDraft(null); }} />
    </ChoiceSheet>
  </>;
}

function paymentDetails(item: BudgetPlanCategory, month: string) {
  const parts: string[] = [];
  if (item.payments.length > 1) parts.push(item.payments.length + ' payments');
  for (const payment of item.payments) {
    if (payment.originalMonth !== month) parts.push('Moved from ' + budgetMonthLabel(payment.originalMonth));
    if (item.exceptions.some(exception => exception.originalMonth === payment.originalMonth && exception.amountOverride !== null)) {
      parts.push('This occurrence only · Normally ' + pesos(payment.ordinaryAmount));
    }
  }
  const exception = item.exceptions.find(ex => ex.originalMonth === month);
  if (exception?.skipped) parts.push('Skipped');
  if (exception?.targetMonth && exception.targetMonth !== month) parts.push('Moved to ' + budgetMonthLabel(exception.targetMonth));
  return parts.join(' · ');
}

export function BudgetPlanView({ rows, month, onMonth, loading, error, onRetry, spaceStatus, onOpen, onCreate, onForecast, refreshing, notice }: {
  rows: BudgetPlanCategory[] | null; month: string; onMonth: (month: string) => void; loading?: boolean; error?: string | null;
  onRetry?: () => void; spaceStatus?: ReactNode; onOpen: (id: string, month: string) => void;
  onCreate?: () => void; onForecast?: () => void; refreshing?: boolean; notice?: string;
}) {
  const [all, setAll] = useState(false);
  const [upcomingOpen, setUpcomingOpen] = useState(false);
  const { palette } = useAppTheme();
  const active = rows?.filter(item => item.category.isActive) ?? [];
  const funded = active.filter(item => item.payments.length).sort((a, b) => {
    const difference = cents(b.total) - cents(a.total);
    return difference > 0n ? 1 : difference < 0n ? -1 : a.category.name.localeCompare(b.category.name);
  });
  const monthly = funded.filter(item => item.version?.frequency === 'monthly');
  const scheduled = funded.filter(item => item.version?.frequency !== 'monthly');
  const exceptions = active.filter(item => !item.payments.length && item.exceptions.length);
  const upcoming = active.filter(item => !item.payments.length && item.upcoming && !item.exceptions.length)
    .sort((a, b) => a.upcoming!.month.localeCompare(b.upcoming!.month) || a.category.name.localeCompare(b.category.name));
  const other = rows?.filter(item => !item.category.isActive || (!item.payments.length && !item.exceptions.length && !item.upcoming)) ?? [];
  const monthlyTotal = monthly.reduce((total, item) => total + cents(item.total), 0n);
  const scheduledTotal = scheduled.reduce((total, item) => total + cents(item.total), 0n);

  function category(item: BudgetPlanCategory, next?: { month: string; amount: string }) {
    const detail = next ? budgetMonthLabel(next.month) : paymentDetails(item, month)
      || (!item.category.isActive ? 'Inactive' : item.version?.frequency === 'monthly' ? '' : scheduleLabel(item.version));
    const amount = next?.amount ?? item.total;
    return <Pressable accessibilityRole="button" key={item.category.id}
      onPress={() => onOpen(item.category.id, next?.month ?? month)}
      style={{ ...rowStyle, minHeight: controlSize.minimumTarget, paddingVertical: space.inline, borderTopWidth: stroke.thin, borderColor: palette.divider }}>
      <CategoryIconMark iconKey={item.category.iconKey} colorKey={item.category.colorKey} size={iconSize.large} />
      <View style={{ flex: 1 }}>
        <BudgetText>{item.category.name}</BudgetText>
        {detail ? <BudgetText kind="muted">{detail}</BudgetText> : null}
      </View>
      <BudgetText>{amount === '0.00' ? '—' : pesos(amount)}</BudgetText>
      <ChevronRight size={iconSize.inline} color={palette.textSecondary} accessible={false} />
    </Pressable>;
  }
  const section = (title: string, items: BudgetPlanCategory[]) => items.length ? <DesignSurface style={cardStyle}>
    <BudgetText kind="title">{title}</BudgetText>
    {items.map(item => category(item))}
  </DesignSurface> : null;

  return <Screen title="Budget" headerAccessory={spaceStatus} onRefresh={onRetry} refreshing={refreshing}>
    <MonthControl label="Plan month" value={month} onChange={onMonth} />
    {notice ? <DesignSurface style={cardStyle}><BudgetText>{notice}</BudgetText></DesignSurface> : null}
    {error ? <LoadError title="Budget error" message={error} onRetry={onRetry} /> : null}
    {loading && !rows ? <ListSkeleton label="Loading Budget" total /> : null}
    {rows ? <>
      <DesignSurface style={{ ...cardStyle, backgroundColor: palette.selectedSpace, borderColor: palette.selectedSpaceBorder }}>
        <BudgetText kind="muted">Monthly allocation</BudgetText>
        <BudgetText kind="total">{pesos(decimal(monthlyTotal + scheduledTotal))}</BudgetText>
        <View style={{ ...rowStyle, justifyContent: 'space-between' }}><BudgetText>Monthly</BudgetText><BudgetText>{pesos(decimal(monthlyTotal))}</BudgetText></View>
        <View style={{ ...rowStyle, justifyContent: 'space-between' }}><BudgetText>Scheduled</BudgetText><BudgetText>{pesos(decimal(scheduledTotal))}</BudgetText></View>
        {onForecast ? <CompactAction variant="quiet" label="Annual forecast" icon={<ChevronRight size={iconSize.inline} color={palette.brandPrimary} />} onPress={onForecast} /> : null}
      </DesignSurface>
      <View style={{ ...rowStyle, flexWrap: 'wrap' }}>
        <CompactAction label="This month" selected={!all} onPress={() => { setAll(false); setUpcomingOpen(false); }} />
        <CompactAction label="All categories" selected={all} onPress={() => { setAll(true); setUpcomingOpen(true); }} />
      </View>
      {section('Monthly', monthly)}
      {section('Scheduled this month', scheduled)}
      {section('Moved or skipped', exceptions)}
      {upcoming.length > 0 ? <DesignSurface style={cardStyle}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: upcomingOpen }} onPress={() => setUpcomingOpen(!upcomingOpen)}
          style={{ ...rowStyle, minHeight: controlSize.minimumTarget }}>
          {upcomingOpen ? <ChevronDown size={iconSize.button} color={palette.textSecondary} /> : <ChevronRight size={iconSize.button} color={palette.textSecondary} />}
          <BudgetText kind="title">{'Upcoming · ' + upcoming.length}</BudgetText>
        </Pressable>
        {upcomingOpen ? <>
          <BudgetText kind="muted">Excluded from this month’s total</BudgetText>
          {upcoming.map(item => category(item, item.upcoming!))}
        </> : null}
      </DesignSurface> : null}
      {all ? section('Other categories', other) : null}
      {onCreate ? <PrimaryButton label="Add category" icon={Plus} onPress={onCreate} /> : null}
    </> : null}
  </Screen>;
}

export function ScheduleFields({ schedule, onChange, disabled }: {
  schedule: Omit<BudgetSchedule, 'amount' | 'currency'>; onChange: (value: Omit<BudgetSchedule, 'amount' | 'currency'>) => void; disabled?: boolean;
}) {
  const [advanced, setAdvanced] = useState(false);
  const { palette } = useAppTheme();
  const setFrequency = (frequency: BudgetSchedule['frequency']) => {
    if (frequency === schedule.frequency) return;
    onChange({ ...schedule, frequency, months: frequency === 'annual' ? [Number(schedule.effectiveMonth.slice(-2))] : [], underuseEnabled: undefined });
  };
  const warning = schedule.nearLimitEnabled ?? true;
  return <>
    <SelectField label="Schedule" value={schedule.frequency} disabled={disabled}
      choices={Object.entries(schedules).map(([value, label]) => ({ value: value as BudgetSchedule['frequency'], label }))} onChange={setFrequency} />
    {schedule.frequency === 'annual' ? <SelectField label="Payment month" value={String(schedule.months[0] ?? '')}
      choices={monthNames.map((label, index) => ({ value: String(index + 1), label }))} disabled={disabled}
      onChange={(value) => onChange({ ...schedule, months: [Number(value)] })} /> : null}
    {schedule.frequency === 'selected' ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.rowGap }}>
      {monthNames.map((label, index) => {
        const selected = schedule.months.includes(index + 1);
        return <CompactAction key={label} label={label.slice(0, 3)} accessibilityLabel={label} selected={selected} disabled={disabled}
          onPress={() => onChange({ ...schedule, months: selected ? schedule.months.filter(month => month !== index + 1) : [...schedule.months, index + 1].sort((a, b) => a - b) })} />;
      })}
    </View> : null}
    <BudgetText kind="muted">Effective from</BudgetText>
    <MonthControl label="Effective month" value={schedule.effectiveMonth} disabled={disabled}
      onChange={(effectiveMonth) => onChange({ ...schedule, effectiveMonth })} />
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: advanced }} onPress={() => setAdvanced(!advanced)}
      style={{ ...rowStyle, minHeight: controlSize.minimumTarget, borderTopWidth: stroke.thin, borderColor: palette.divider }}>
      {advanced ? <ChevronDown size={iconSize.button} color={palette.textSecondary} /> : <ChevronRight size={iconSize.button} color={palette.textSecondary} />}
      <BudgetText>Advanced settings</BudgetText>
    </Pressable>
    {advanced ? <>
      <View style={{ ...rowStyle, justifyContent: 'space-between' }}>
        <BudgetText>Near-limit warning</BudgetText>
        <Switch accessibilityLabel="Near-limit warning" value={warning} disabled={disabled}
          style={{ minHeight: controlSize.minimumTarget }} onValueChange={nearLimitEnabled => onChange({ ...schedule, nearLimitEnabled })} />
      </View>
      <TextField label="Threshold (%)" value={schedule.warningPercent === 0 ? '' : String(schedule.warningPercent ?? 90)} editable={!disabled && warning} keyboardType="decimal-pad"
        onChangeText={value => {
          const digits = value.replace(/\D/g, '').slice(0, 2);
          onChange({ ...schedule, warningPercent: Number(digits) });
        }} />
      <View style={{ ...rowStyle, justifyContent: 'space-between' }}>
        <BudgetText>Detect persistent underuse</BudgetText>
        <Switch accessibilityLabel="Detect persistent underuse" value={schedule.underuseEnabled ?? schedule.frequency === 'monthly'} disabled={disabled}
          style={{ minHeight: controlSize.minimumTarget }} onValueChange={underuseEnabled => onChange({ ...schedule, underuseEnabled })} />
      </View>
      <BudgetText kind="muted">Overrun warnings are always enabled.</BudgetText>
    </> : null}
  </>;
}

export function BudgetReviewView({ name, description, preview, historical, spaceStatus, onBack, onCancel, onConfirm, busy, error, confirmLabel }: {
  name: string; description: string; preview: Pick<BudgetPreview, 'affectedMonths' | 'requiresCombinedConfirmation'>;
  historical?: boolean; spaceStatus?: ReactNode; onBack: () => void; onCancel: () => void; onConfirm: () => void;
  busy?: boolean; error?: string | null; confirmLabel?: string;
}) {
  function result(row: BudgetPreview['affectedMonths'][number]['before']) {
    if (row.total === '0.00') return 'Unscheduled';
    const difference = cents(row.remaining);
    return difference === 0n ? 'At limit' : pesos(decimal(difference < 0n ? -difference : difference)) + (difference < 0n ? ' over' : ' under');
  }
  return <Screen key="review-budget" title="Review changes" onBack={onBack} headerAccessory={spaceStatus}>
    <BudgetText>{name + ' · ' + description}</BudgetText>
    {preview.affectedMonths.map(row => <DesignSurface key={row.month} style={{ ...cardStyle, gap: space.inline }}>
      <BudgetText kind="title">{budgetMonthLabel(row.month)}</BudgetText>
      <BudgetText kind="muted">Category allocation</BudgetText>
      <BudgetText kind="total">{pesos(row.before.total) + ' → ' + pesos(row.after.total)}</BudgetText>
      <BudgetText kind="muted">Monthly plan</BudgetText>
      <BudgetText>{pesos(row.planBefore) + ' → ' + pesos(row.planAfter)}</BudgetText>
      {row.actual !== '0.00' ? <>
        <BudgetText kind="muted">{'Result · ' + pesos(row.actual) + ' spent'}</BudgetText>
        <BudgetText>{result(row.before) + ' → ' + result(row.after)}</BudgetText>
      </> : null}
      {row.after.payments.length > 1 ? <BudgetText>{row.after.payments.length + ' payments · ' + pesos(row.after.total)}</BudgetText> : null}
    </DesignSurface>)}
    {preview.requiresCombinedConfirmation ? <InlineAlert tone="warning" title="Combined payments"
      message="Confirm the combined payments shown above." /> : null}
    {historical ? <InlineAlert tone="warning" title="Past results will change"
      message="Affected reviews will be marked Updated. Habit progress may change." />
      : spaceStatus ? <DesignSurface style={cardStyle}><BudgetText>Applies to this Space.</BudgetText></DesignSurface> : null}
    {error ? <BudgetText kind="error">{error}</BudgetText> : null}
    <PrimaryButton label={confirmLabel ?? 'Confirm change'} onPress={onConfirm} busy={busy} />
    <SecondaryButton label="Cancel" onPress={onCancel} disabled={busy} />
  </Screen>;
}

type Action = BudgetRevision['action'];
const actionLabels: Record<Action, string> = {
  adjust: 'This occurrence only', move: 'Move this occurrence', skip: 'Skip this occurrence',
  restore: 'Restore original schedule', recurring: 'Recurring schedule',
};

export function BudgetEditorView({ item, month, spaceStatus, editable, onBack, onCategorySettings, onPreview, onConfirm, preview, busy, error, onClearPreview }: {
  item: BudgetPlanCategory; month: string; spaceStatus?: ReactNode; editable: boolean; onBack: () => void;
  onCategorySettings?: () => void; onPreview: (revision: BudgetRevision, description: string) => void;
  onConfirm: () => void; preview?: { result: BudgetPreview; revision: BudgetRevision; description: string } | null;
  busy?: boolean; error?: string | null; onClearPreview: () => void;
}) {
  const payments = item.payments.map(payment => ({ ...payment, payable: true }));
  const localException = item.exceptions.find(ex => ex.originalMonth === month);
  if (localException && !payments.some(payment => payment.originalMonth === month)) {
    payments.push({ originalMonth: month, ordinaryAmount: item.version?.amount ?? '0.00', amount: '0.00', payable: false });
  }
  const [originalMonth, setOriginalMonth] = useState(payments[0]?.originalMonth ?? month);
  const occurrence = payments.find(payment => payment.originalMonth === originalMonth);
  const exception = item.exceptions.find(ex => ex.originalMonth === originalMonth);
  const [action, setAction] = useState<Action>(occurrence?.payable ? 'adjust' : exception ? 'restore' : 'recurring');
  const [occurrenceAmount, setOccurrenceAmount] = useState(occurrence?.amount ?? '');
  const [budget, setBudget] = useState<BudgetSchedule>(() => ({
    ...(item.version ?? { amount: '', currency: 'PHP', frequency: 'monthly', months: [] }), effectiveMonth: month,
  }));
  const [targetMonth, setTargetMonth] = useState(shiftBudgetMonth(month, 1));
  const [issue, setIssue] = useState<string | null>(null);
  const details = paymentDetails(item, month);
  const allowedActions = (payment: typeof occurrence, origin: string): Action[] => [
    ...(payment?.payable ? ['adjust', 'move', 'skip'] as const : []),
    ...(item.exceptions.some(ex => ex.originalMonth === origin) ? ['restore'] as const : []),
    'recurring',
  ];
  function review() {
    setIssue(null);
    const source = action === 'recurring' ? budget.amount : occurrenceAmount;
    const amount = normalizeBudgetAmount(source);
    if ((action === 'recurring' || action === 'adjust') && !amount) return setIssue('Enter a positive peso amount with up to two decimal places.');
    if (action === 'recurring') {
      if (budget.frequency === 'selected' && budget.months.length < 2) return setIssue('Select at least two months or choose Once a year.');
      if (budget.nearLimitEnabled !== false && budget.warningPercent !== undefined && (budget.warningPercent < 1 || budget.warningPercent > 99)) return setIssue('Enter a threshold from 1 to 99.');
      const schedule = { ...budget, amount: amount!, warningPercent: budget.warningPercent && budget.warningPercent < 100 ? budget.warningPercent : undefined };
      onPreview({ action, budget: schedule }, pesos(amount!) + ' · ' + scheduleLabel(schedule) + ' from ' + budgetMonthLabel(schedule.effectiveMonth));
    } else if (action === 'move') {
      if (targetMonth === month || targetMonth === originalMonth) return setIssue('Choose a different month or restore the original schedule.');
      onPreview({ action, originalMonth, targetMonth }, 'Move one payment · ' + budgetMonthLabel(originalMonth) + ' → ' + budgetMonthLabel(targetMonth));
    } else if (action === 'adjust') {
      onPreview({ action, originalMonth, amount: amount! }, 'One-time amount · ' + budgetMonthLabel(originalMonth));
    } else {
      onPreview({ action, originalMonth }, actionLabels[action] + ' · ' + budgetMonthLabel(originalMonth));
    }
  }

  if (preview) return <BudgetReviewView name={item.category.name} description={preview.description} preview={preview.result}
    historical={preview.result.affectedMonths.some(row => row.month < currentBudgetMonth()) ||
      (preview.revision.action === 'recurring' && preview.revision.budget.effectiveMonth < currentBudgetMonth())}
    spaceStatus={spaceStatus} onBack={onClearPreview} onCancel={onBack} onConfirm={onConfirm} busy={busy} error={error} />;

  return <Screen title={item.category.name} onBack={onBack} headerAccessory={spaceStatus}>
    <DesignSurface style={{ ...cardStyle, gap: space.group }}>
      <BudgetText kind="muted">{budgetMonthLabel(month) + ' · ' + scheduleLabel(item.version)}</BudgetText>
      <BudgetText kind="total">{pesos(item.total)}</BudgetText>
      {details ? <BudgetText kind="muted">{details}</BudgetText> : null}
      {payments.length > 1 ? <SelectField label="Payment to edit" value={originalMonth} disabled={!editable || busy}
        choices={payments.map(payment => ({
          value: payment.originalMonth,
          label: budgetMonthLabel(payment.originalMonth) + ' · ' + pesos(payment.amount),
        }))} onChange={origin => {
          const payment = payments.find(part => part.originalMonth === origin);
          setOriginalMonth(origin);
          setOccurrenceAmount(payment?.amount ?? '');
          setAction(allowedActions(payment, origin)[0]!);
        }} /> : null}
      {exception ? <BudgetText kind="muted">{'Originally scheduled for ' + budgetMonthLabel(originalMonth)}</BudgetText> : null}
      {editable ? <>
        <SelectField label="Apply change to" value={action} disabled={busy}
          choices={allowedActions(occurrence, originalMonth).map(value => ({ value, label: actionLabels[value] }))} onChange={setAction} />
        {action === 'adjust' || action === 'recurring' ? <TextField label="Amount per occurrence (₱)" keyboardType="decimal-pad" editable={!busy}
          value={action === 'adjust' ? occurrenceAmount : budget.amount}
          onChangeText={amount => action === 'adjust' ? setOccurrenceAmount(amount) : setBudget({ ...budget, amount })} /> : null}
        {action === 'move' ? <>
          <BudgetText kind="muted">Move to</BudgetText>
          <MonthControl label="Destination month" value={targetMonth} onChange={setTargetMonth} disabled={busy} />
          <BudgetText kind="muted">Move a single payment. Future payments follow the recurring schedule.</BudgetText>
        </> : null}
        {action === 'skip' ? <BudgetText>A skipped payment contributes no allocation. Spending without any allocation appears as Unscheduled Spending.</BudgetText> : null}
        {action === 'recurring' ? <ScheduleFields schedule={budget} onChange={value => setBudget({ ...budget, ...value })} disabled={busy} /> : null}
      </> : null}
    </DesignSurface>
    {issue || error ? <BudgetText kind="error">{issue ?? error}</BudgetText> : null}
    {editable ? <PrimaryButton label="Review changes" onPress={review} busy={busy} /> : null}
    {onCategorySettings ? <CompactAction variant="quiet" label="Category settings" onPress={onCategorySettings} disabled={busy} /> : null}
  </Screen>;
}

export function normalizeBudgetAmount(value: string) {
  const trimmed = value.trim();
  if (!/^(?:0|[1-9]\d{0,12})(?:\.\d{0,2})?$/.test(trimmed) || Number(trimmed) <= 0) return null;
  const [whole, fraction = ''] = trimmed.split('.');
  return whole + '.' + fraction.padEnd(2, '0');
}

export async function previewNewCategory(
  budget: BudgetSchedule,
  loadPlan: (month: string) => Promise<BudgetPlanCategory[]>,
): Promise<Pick<BudgetPreview, 'affectedMonths' | 'requiresCombinedConfirmation'>> {
  const months = [budget.effectiveMonth];
  const due = (month: string) => budget.frequency === 'monthly' || budget.months.includes(Number(month.slice(-2)));
  if (!due(budget.effectiveMonth)) {
    const firstDue = Array.from({ length: 12 }, (_, index) => shiftBudgetMonth(budget.effectiveMonth, index + 1)).find(due);
    if (firstDue && firstDue !== budget.effectiveMonth) months.push(firstDue);
  }
  const affectedMonths = await Promise.all(months.map(async month => {
    const plan = await loadPlan(month);
    const planBefore = plan.filter(item => item.category.isActive).reduce((total, item) => total + cents(item.total), 0n);
    const total = due(month) ? budget.amount : '0.00';
    return {
      month, actual: '0.00', planBefore: decimal(planBefore), planAfter: decimal(planBefore + cents(total)),
      before: { total: '0.00', remaining: '0.00', payments: [] },
      after: { total, remaining: total, payments: due(month) ? [{ originalMonth: month, amount: total, ordinaryAmount: total }] : [] },
    };
  }));
  return { affectedMonths, requiresCombinedConfirmation: false };
}
