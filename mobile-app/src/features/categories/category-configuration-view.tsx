import { controlSize, iconSize, interaction, radius, space, stroke, typeScale } from '@/constants/theme';
import { Pressable } from '@/components/pressable';
import { LoadError } from '@/components/inline-alert';
import { useRef, useState, type ElementRef, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { Check, ChevronDown, Info, Plus, Trash2 } from 'lucide-react-native';
import { CompactAction, PrimaryButton, SecondaryButton } from '@/components/buttons';
import { Popover } from '@/components/popover';
import { ChoiceSheet } from '@/components/choice-sheet';
import { BodyText, Screen, SupportingText } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { CATEGORY_COLOR_KEYS, CATEGORY_ICON_KEYS, type CategoryConfiguration, type CategoryConfigurationDraft, type CategoryRule, type CategoryRuleCollection, type BudgetPlanCategory, type BudgetPreview } from '@/api/categories-api-client';
import { DesignSurface } from '@/components/design-surface';
import { BudgetReviewView, ScheduleFields, budgetMonthLabel, currentBudgetMonth, previewNewCategory } from './scheduled-budget-view';
import { prepareCategoryConfiguration } from './category-configuration-draft';
import { requestFailureMessage } from '@/api/request-failure';
import { CategoryIconMark } from '@/components/category-mark';
import { useAppTheme } from '@/navigation/app-theme';
import { CATEGORY_COLOR_VALUES, CATEGORY_ICON_COMPONENTS } from './category-catalog';
import {
  defaultCategoryBudget,
  SUGGESTED_CATEGORIES,
  type CategoryConfigurationField,
} from './category-configuration-draft';

const ZERO_BUDGET = defaultCategoryBudget();

export type CategoryConfigurationFormState = {
  availability: 'missing-space' | 'space-changed' | 'read-only' | 'archived' | 'editable';
  isNew: boolean;
  phase: 'loading' | 'ready' | 'error';
  draft: CategoryConfigurationDraft | null;
  saving: boolean;
  canSave: boolean;
  conflict: 'category' | 'space-rules' | null;
  latestConfiguration: CategoryConfiguration | null;
  latestRules: CategoryRuleCollection | null;
  checkingLatest: boolean;
  error: string | null;
  issues: Partial<Record<CategoryConfigurationField, string>>;
};

export function CategoryConfigurationView({
  state,
  spaceStatus,
  loadPlan,
  onChange,
  onAddRule,
  onRemoveRule,
  onSave,
  onRetry,
  onContinueWithDraft,
  onUseLatestConfiguration,
  onBack,
}: {
  state: CategoryConfigurationFormState;
  onChange: (patch: Partial<NonNullable<CategoryConfigurationFormState['draft']>>) => void;
  onAddRule: (pattern: string, matchType: CategoryRule['matchType']) => void;
  onRemoveRule: (index: number) => void;
  onSave: () => Promise<boolean> | void;
  loadPlan?: (month: string) => Promise<BudgetPlanCategory[]>;
  spaceStatus?: ReactNode;
  onRetry: () => void;
  onContinueWithDraft: () => void;
  onUseLatestConfiguration: () => void;
  onBack: () => void;
}) {
  const { palette, fonts } = useAppTheme();
  const [identity, setIdentity] = useState<'icon' | 'color' | null>(null);
  const [rulesExpanded, setRulesExpanded] = useState(false);
  const [suggestionsVisible, setSuggestionsVisible] = useState(false);
  const [preview, setPreview] = useState<Pick<BudgetPreview, 'affectedMonths' | 'requiresCombinedConfirmation'> | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const previewInFlight = useRef(false);
  const [matchTypeVisible, setMatchTypeVisible] = useState(false);
  const matchTypeRef = useRef<ElementRef<typeof View>>(null);
  const [rulePattern, setRulePattern] = useState('');
  const [ruleMatchType, setRuleMatchType] = useState<CategoryRule['matchType']>('exact');
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [confirmUseLatest, setConfirmUseLatest] = useState(false);
  const [info, setInfo] = useState<'rules' | 'status' | null>(null);
  const rulesRef = useRef<ElementRef<typeof View>>(null);
  const statusRef = useRef<ElementRef<typeof View>>(null);
  const infoButton = (kind: 'rules' | 'status') => <Pressable ref={kind === 'rules' ? rulesRef : statusRef} accessibilityRole="button" accessibilityLabel={kind === 'rules' ? 'About matching rules' : 'About Category status'} accessibilityState={{ expanded: info === kind }} onPress={() => setInfo(kind)} style={{ minHeight: controlSize.minimumTarget, minWidth: controlSize.minimumTarget, alignItems: 'center', justifyContent: 'center' }}><Info size={iconSize.button} color={palette.textSecondary} accessible={false} /></Pressable>;
  const draft = state.draft;
  const budget = draft?.budget ?? ZERO_BUDGET;
  const latestConfigurationBudget = state.latestConfiguration?.budget ?? ZERO_BUDGET;
  const editable = state.availability === 'editable' && !state.saving && !previewing && state.phase === 'ready' && state.conflict === null;

  const sectionHeading = (label: string) => (
    <Text accessibilityRole="header" style={{ color: palette.textPrimary, fontFamily: fonts.semibold, fontSize: typeScale.sectionTitle }}>
      {label}
    </Text>
  );
  const sectionLabel = (label: string) => (
    <Text style={{ color: palette.textSecondary, fontFamily: fonts.medium, fontSize: typeScale.metadata, letterSpacing: typeScale.labelTracking }}>
      {label}
    </Text>
  );
  const issueText = (message: string) => (
    <Text accessibilityLiveRegion="polite" style={{ color: palette.stateNegative, fontFamily: fonts.regular, fontSize: typeScale.body }}>
      {message}
    </Text>
  );

  if (state.availability === 'missing-space') {
    return <Screen title="Category"><BodyText>Choose a Space before managing Categories.</BodyText></Screen>;
  }
  if (state.availability === 'space-changed') {
    return (
      <Screen title="Category" onBack={onBack}>
        <BodyText>The active Space changed. Return and open the Category editor again to continue.</BodyText>
      </Screen>
    );
  }
  if ((state.availability === 'archived' || state.availability === 'read-only') && state.isNew) {
    const title = state.isNew ? 'New Category' : 'Category';
    return (
      <Screen title={title} onBack={onBack}>
        <BodyText>
          {state.availability === 'archived'
            ? 'This Shared Space is archived. Category configuration is read-only.'
            : 'This Space is read-only. Category configuration cannot be changed.'}
        </BodyText>
      </Screen>
    );
  }

  if (state.phase === 'error') {
    return (
      <Screen title={state.isNew ? 'New Category' : 'Edit Category'} onBack={onBack}>
        <LoadError title="Category unavailable" message={state.error ?? undefined} onRetry={onRetry} />
      </Screen>
    );
  }
  if (state.phase === 'loading' || !draft) {
    return <Screen title={state.isNew ? 'New Category' : 'Edit Category'}><BodyText>Loading Category configuration.</BodyText></Screen>;
  }

  async function reviewCreation() {
    if (!draft || !loadPlan || previewInFlight.current) return;
    setPreviewError(null);
    const prepared = prepareCategoryConfiguration(draft, true);
    if (!prepared.ok) {
      setPreviewError(prepared.issues[0]?.message ?? 'Check the Category details.');
      return;
    }
    const funded = prepared.draft.budget;
    if (!funded?.schedule) return;
    previewInFlight.current = true;
    setPreviewing(true);
    try {
      setPreview(await previewNewCategory({ ...funded.schedule, amount: funded.amount, currency: funded.currency }, loadPlan));
    } catch (cause) {
      setPreviewError(requestFailureMessage(cause));
    } finally {
      previewInFlight.current = false;
      setPreviewing(false);
    }
  }

  if (preview && state.availability === 'editable' && !state.conflict) {
    return <BudgetReviewView name={draft.name.trim()} description={'New Category · Effective ' + budgetMonthLabel(budget.schedule!.effectiveMonth)}
      preview={preview} historical={preview.affectedMonths.some(row => row.month < currentBudgetMonth())}
      spaceStatus={spaceStatus} onBack={() => setPreview(null)} onCancel={onBack}
      onConfirm={() => void Promise.resolve(onSave()).then(saved => { if (saved === false) setPreview(null); })}
      confirmLabel="Create Category" busy={state.saving} error={state.error} />;
  }

  const CategoryIcon = CATEGORY_ICON_COMPONENTS[draft.iconKey];
  const schedule = state.isNew ? budget.schedule : null;

  return (
    <Screen title={state.isNew ? 'New Category' : 'Edit Category'} onBack={onBack} headerAccessory={spaceStatus}>
      <View style={{ flexGrow: 1, gap: space.sheetGap }}>
        {state.availability === 'archived' ? <BodyText>This Shared Space is archived. Configuration is read-only.</BodyText> : null}
        {state.availability === 'read-only' ? <BodyText>This Space is read-only. Configuration cannot be changed.</BodyText> : null}
        {state.conflict !== null ? (
          <View style={{ gap: space.fieldLabelGap }}>
            <BodyText>
              {state.conflict === 'category'
                ? 'Your draft is safe. This Category changed elsewhere, so review the latest saved configuration before continuing.'
                : 'Your draft is safe. Space Category Rules changed elsewhere, so review the latest Rule set before continuing.'}
            </BodyText>
            {state.conflict === 'category' && state.latestConfiguration ? (
              <View style={{ gap: space.fieldLabelGap, borderWidth: stroke.thin, borderColor: palette.fieldBorder, borderRadius: radius.control, backgroundColor: palette.surfaceModal, padding: space.group }}>
                {sectionLabel('Latest saved configuration')}
                <SupportingText>{`${state.latestConfiguration.category.name} · ${state.latestConfiguration.category.isActive ? 'Active' : 'Inactive'}`}</SupportingText>
                <SupportingText>{`Icon: ${state.latestConfiguration.category.iconKey} · Color: ${state.latestConfiguration.category.colorKey}`}</SupportingText>
                <SupportingText>
                  {`Budget: ₱${latestConfigurationBudget.amount} · ${latestConfigurationBudget.recurrence}`}
                </SupportingText>
                <SupportingText>
                  {`Rules: ${state.latestConfiguration.rules.length
                    ? state.latestConfiguration.rules.map((rule) => `${rule.matchType}: ${rule.pattern}`).join(' · ')
                    : 'none'}`}
                </SupportingText>
                <PrimaryButton label="Keep draft" disabled={state.checkingLatest} onPress={onContinueWithDraft} />
                <SecondaryButton label="Use latest" disabled={state.checkingLatest} onPress={() => setConfirmUseLatest(true)} />
              </View>
            ) : state.conflict === 'space-rules' && state.latestRules ? (
              <View style={{ gap: space.fieldLabelGap, borderWidth: stroke.thin, borderColor: palette.fieldBorder, borderRadius: radius.control, backgroundColor: palette.surfaceModal, padding: space.group }}>
                {sectionLabel('Latest Space Category Rules')}
                <SupportingText>{`Revision ${state.latestRules.revision}`}</SupportingText>
                {state.latestRules.rules.length ? state.latestRules.rules.map((rule, index) => (
                  <SupportingText key={`${rule.id ?? 'rule'}-${index}`}>
                    {`Category ${rule.categoryId ?? 'unknown'} · ${rule.matchType}: ${rule.pattern}`}
                  </SupportingText>
                )) : <SupportingText>No Category Rules are set.</SupportingText>}
                <PrimaryButton label="Keep draft" disabled={state.checkingLatest} onPress={onContinueWithDraft} />
              </View>
            ) : (
              <>
                {state.error ? <BodyText>{state.error}</BodyText> : null}
                <SecondaryButton label={state.checkingLatest ? 'Loading latest' : 'Reload latest'} disabled={state.checkingLatest} onPress={onRetry} />
              </>
            )}
          </View>
        ) : state.error ? <BodyText>{state.error}</BodyText> : null}
        <DesignSurface style={{ paddingHorizontal: space.screenHorizontal, paddingVertical: space.group, gap: space.contentGap }}>
          <TextField label="Category name" value={draft.name} onChangeText={(name) => onChange({ name })}
            error={state.issues.name} placeholder="Car maintenance" autoCapitalize="words" editable={editable} />
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.inline, flexWrap: 'wrap' }}>
            <View style={{ flex: 1, minWidth: 106, gap: space.rowGap }}>
              {sectionLabel('Icon')}
              <CompactAction label={draft.iconKey === 'shapes' ? 'Shapes' : draft.iconKey.replaceAll('-', ' ')}
                accessibilityLabel="Choose Category icon" disabled={!editable}
                icon={<CategoryIcon size={iconSize.button} color={palette.textPrimary} accessible={false} />}
                onPress={() => setIdentity('icon')} wrapLabel />
            </View>
            <View style={{ flex: 1, minWidth: 106, gap: space.rowGap }}>
              {sectionLabel('Color')}
              <CompactAction label={draft.colorKey[0]!.toUpperCase() + draft.colorKey.slice(1)}
                accessibilityLabel="Choose Category color" disabled={!editable}
                icon={<View style={{ width: iconSize.inline, height: iconSize.inline, borderRadius: radius.badge, backgroundColor: CATEGORY_COLOR_VALUES[draft.colorKey] }} />}
                onPress={() => setIdentity('color')} wrapLabel />
            </View>
          </View>
          {schedule ? <>
            <TextField label="Amount per occurrence (₱)" value={budget.amount} keyboardType="decimal-pad"
              onChangeText={(amount) => onChange({ budget: { ...budget, amount } })} error={state.issues.budget} editable={editable} />
            <ScheduleFields schedule={schedule} disabled={!editable} onChange={(updated) => onChange({
              budget: { ...budget, schedule: updated, recurrence: updated.frequency === 'monthly' ? 'monthly' : 'yearly' },
            })} />
          </> : null}
        </DesignSurface>
        {state.isNew ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.fieldLabelGap }}>
          <CompactAction label="Suggestions" disabled={!editable} onPress={() => setSuggestionsVisible(true)} />
          <CompactAction label="Matching rules" selected={rulesExpanded}
            onPress={() => setRulesExpanded(!rulesExpanded)} />
        </View> : null}
        {(!state.isNew || rulesExpanded) ? <View style={{ gap: space.fieldLabelGap }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.inline }}>
            <View style={{ flex: 1 }}>{sectionHeading('Matching rules')}</View>
            {infoButton('rules')}
          </View>
          <TextField label="Rule text" showLabel={false} value={rulePattern} onChangeText={setRulePattern} placeholder="Match a description…" autoCapitalize="none" editable={editable} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.fieldLabelGap }}>
            <Pressable ref={matchTypeRef} accessibilityRole="button" accessibilityLabel={`Match type: ${ruleMatchType}. Change match type`} accessibilityState={{ expanded: matchTypeVisible }} onPress={() => setMatchTypeVisible(true)} style={{ minHeight: controlSize.minimumTarget, minWidth: controlSize.minimumTarget, justifyContent: 'center' }}>
              <View pointerEvents="none" style={{ flexDirection: 'row', alignItems: 'center', gap: space.fieldLabelGap, paddingHorizontal: space.group, paddingVertical: space.compactInset, minHeight: controlSize.compact, borderRadius: radius.chip, borderWidth: stroke.thin, borderColor: palette.fieldBorder, backgroundColor: palette.surfaceModal }}>
                <Text style={{ color: palette.textPrimary, fontFamily: fonts.medium, fontSize: typeScale.button }}>{ruleMatchType === 'exact' ? 'Exact' : 'Contains'}</Text>
                <ChevronDown size={iconSize.small} color={palette.textSecondary} accessible={false} />
              </View>
            </Pressable>
            <CompactAction label="Add rule" icon={<Plus size={iconSize.button} color={palette.brandPrimary} />} disabled={!editable || rulePattern.trim().length === 0} onPress={() => { onAddRule(rulePattern.trim(), ruleMatchType); setRulePattern(''); }} />
          </View>
          {state.issues.rules ? issueText(state.issues.rules) : null}
          {!draft.rules.some((rule) => rule.matchType === ruleMatchType) ? (
            <SupportingText>{`No ${ruleMatchType} rules. Enter a description to add one.`}</SupportingText>
          ) : null}
          <View style={{ gap: space.rowGap }}>
            {draft.rules.map((rule, index) => rule.matchType === ruleMatchType ? (
              <View key={rule.id ?? 'new-' + index} style={{ flexDirection: 'row', alignItems: 'center', gap: space.inline, borderBottomWidth: stroke.thin, borderColor: palette.fieldBorder, paddingLeft: space.contentGap }}>
                <Text style={{ flex: 1, color: palette.textPrimary, fontFamily: fonts.regular, fontSize: typeScale.supporting }}>{rule.pattern}</Text>
                <CompactAction variant="icon" label={'Remove Rule ' + (index + 1) + ': ' + rule.pattern} icon={<Trash2 size={iconSize.inline} color={palette.textSecondary} />} onPress={() => onRemoveRule(index)} disabled={!editable} />
              </View>
            ) : null)}
          </View>
        </View> : null}
        {!state.isNew ? <View style={{ gap: space.fieldLabelGap }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}>{sectionHeading('Status')}</View>{infoButton('status')}</View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.fieldLabelGap }}>
          <SupportingText>{draft.isActive ? 'Active' : 'Inactive'}</SupportingText>
          <CompactAction
            variant="quiet"
            label={draft.isActive ? 'Deactivate' : 'Reactivate'}
            accessibilityLabel={draft.isActive ? 'Deactivate Category' : 'Reactivate Category'}
            disabled={!editable}
            selected={!draft.isActive}
            onPress={() => {
              if (draft.isActive) setConfirmDeactivate(true);
              else onChange({ isActive: true });
            }}
          />
          </View>
        </View> : null}

        <ChoiceSheet title="Suggested Categories" visible={suggestionsVisible} onDismiss={() => setSuggestionsVisible(false)} showClose>
          {SUGGESTED_CATEGORIES.map((suggestion) => (
            <CompactAction key={suggestion.name} label={suggestion.name}
              icon={<CategoryIconMark iconKey={suggestion.iconKey} colorKey={suggestion.colorKey} size={iconSize.standard} />}
              onPress={() => { onChange(suggestion); setSuggestionsVisible(false); }} />
          ))}
        </ChoiceSheet>
        <ChoiceSheet title={identity === 'icon' ? 'Category icon' : 'Category color'} visible={identity !== null} onDismiss={() => setIdentity(null)} showClose>
          {identity === 'icon' ? <View style={{ gap: space.fieldLabelGap }}>
            {sectionLabel('Icon')}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.inline }}>
              {CATEGORY_ICON_KEYS.map((iconKey) => {
                const Icon = CATEGORY_ICON_COMPONENTS[iconKey];
                const selected = draft.iconKey === iconKey;
                return (
                  <Pressable
                    key={iconKey}
                    accessibilityRole="button"
                    accessibilityLabel={`Category icon ${iconKey}`}
                    accessibilityState={{ selected, disabled: !editable }}
                    disabled={!editable}
                    onPress={() => { onChange({ iconKey }); setIdentity(null); }}
                    style={{
                      width: controlSize.minimumTarget,
                      height: controlSize.minimumTarget,
                      borderRadius: radius.control,
                      borderWidth: selected ? stroke.emphasis : stroke.thin,
                      borderColor: selected ? palette.brandPrimary : palette.fieldBorder,
                      backgroundColor: palette.surfaceModal,
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: editable ? 1 : interaction.disabledOpacity,
                    }}>
                    <Icon size={iconSize.standard} color={palette.textPrimary} strokeWidth={1.8} />
                  </Pressable>
                );
              })}
            </View>
          </View> : <View style={{ gap: space.fieldLabelGap }}>
            {sectionLabel('Color')}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.inline }}>
              {CATEGORY_COLOR_KEYS.map((colorKey) => {
                const selected = draft.colorKey === colorKey;
                return (
                  <Pressable
                    key={colorKey}
                    accessibilityRole="button"
                    accessibilityLabel={`Category color ${colorKey}`}
                    accessibilityState={{ selected, disabled: !editable }}
                    disabled={!editable}
                    onPress={() => { onChange({ colorKey }); setIdentity(null); }}
                    style={{
                      width: controlSize.minimumTarget,
                      height: controlSize.minimumTarget,
                      borderRadius: radius.summaryCard,
                      borderWidth: selected ? stroke.selected : stroke.thin,
                      borderColor: selected ? palette.textPrimary : palette.fieldBorder,
                      backgroundColor: CATEGORY_COLOR_VALUES[colorKey],
                      opacity: editable ? 1 : interaction.disabledOpacity,
                    }}
                  />
                );
              })}
            </View>
          </View>}
        </ChoiceSheet>
        <View style={{ marginTop: 'auto', gap: space.rowGap, paddingTop: state.isNew ? 0 : space.sheetGap }}>
          {previewError ? issueText(previewError) : null}
          <PrimaryButton
            label={state.isNew && loadPlan ? 'Review changes' : state.isNew ? 'Create Category' : 'Save Category'}
            onPress={state.isNew && loadPlan ? () => void reviewCreation() : () => void onSave()}
            disabled={!state.canSave}
            busy={state.saving || previewing}
          />
        </View>
      </View>

<Popover title="Rule match type" visible={matchTypeVisible} onDismiss={() => setMatchTypeVisible(false)} anchorRef={matchTypeRef} showHeader={false} width={180}>
        {(['exact', 'contains'] as const).map((matchType) => (
          <Pressable key={matchType} accessibilityRole="button" accessibilityLabel={matchType === 'exact' ? 'Exact' : 'Contains'} accessibilityState={{ selected: ruleMatchType === matchType }} onPress={() => { setRuleMatchType(matchType); setMatchTypeVisible(false); }} style={{ minHeight: controlSize.minimumTarget, flexDirection: 'row', alignItems: 'center', gap: space.group, padding: space.inline }}>
            <Text style={{ flex: 1, color: palette.textPrimary, fontFamily: fonts.medium, fontSize: typeScale.button }}>{matchType === 'exact' ? 'Exact' : 'Contains'}</Text>
            {ruleMatchType === matchType ? <Check size={iconSize.button} color={palette.brandPrimary} accessible={false} /> : null}
          </Pressable>
        ))}
      </Popover>
      <Popover title={info === 'rules' ? 'About matching rules' : 'About Category status'} showHeader={false} visible={info !== null} onDismiss={() => setInfo(null)} anchorRef={info === 'rules' ? rulesRef : statusRef}><View style={{ padding: space.inline }}><BodyText>{info === 'rules' ? 'Exact matches the full description. Contains matches text anywhere in it.' : 'Active Categories are available for Expenses and Rule matching. Inactive Categories keep their history and configuration.'}</BodyText></View></Popover>
      <ChoiceSheet title="Deactivate Category?" visible={confirmDeactivate} onDismiss={() => setConfirmDeactivate(false)}>
        <BodyText>Existing Expenses, Budget and Rules stay with this Category. It will no longer be available for new Expenses or Rule matching.</BodyText>
        <SecondaryButton label="Keep active" onPress={() => setConfirmDeactivate(false)} />
        <PrimaryButton label="Deactivate Category" onPress={() => {
          setConfirmDeactivate(false);
          onChange({ isActive: false });
        }} />
      </ChoiceSheet>
      <ChoiceSheet title="Use latest configuration?" visible={confirmUseLatest} onDismiss={() => setConfirmUseLatest(false)}>
        <BodyText>This replaces your unsaved draft with the latest saved Category, Budget and Rules.</BodyText>
        <SecondaryButton label="Keep draft" onPress={() => setConfirmUseLatest(false)} />
        <PrimaryButton label="Use latest" onPress={() => {
          setConfirmUseLatest(false);
          onUseLatestConfiguration();
        }} />
      </ChoiceSheet>
    </Screen>
  );

}
