import { useCallback, useRef, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ApiError, requestFailureMessage } from '@/api/request-failure';
import type { BudgetPreview, BudgetRevision } from '@/api/categories-api-client';
import { useSpaces } from '@/application/spaces/provider';
import { BodyText, Screen } from '@/components/screen';
import { SecondaryButton } from '@/components/buttons';
import { ListSkeleton } from '@/components/skeleton';
import { CategoryConfigurationView } from '@/features/categories/category-configuration-view';
import { useCategoryConfiguration } from '@/features/categories/use-category-configuration';
import { useBudgetPlan } from '@/features/categories/use-budget-plan';
import { BudgetEditorView, BudgetText, currentBudgetMonth, validBudgetMonth } from '@/features/categories/scheduled-budget-view';

export default function CategoryEditorScreen() {
  const params = useLocalSearchParams<{ spaceId?: string; categoryId?: string; month?: string; settings?: string }>();
  const spaceId = typeof params.spaceId === 'string' ? params.spaceId : null;
  const categoryId = typeof params.categoryId === 'string' ? params.categoryId : null;
  const month = typeof params.month === 'string' && validBudgetMonth(params.month) ? params.month : currentBudgetMonth();
  if (categoryId && params.settings !== '1' && spaceId) {
    return <ScheduledEditor key={spaceId + '/' + categoryId + '/' + month} spaceId={spaceId} categoryId={categoryId} month={month} />;
  }
  return <CategorySettings spaceId={spaceId} categoryId={categoryId} month={month} />;
}

function CategorySettings({ spaceId, categoryId, month }: { spaceId: string | null; categoryId: string | null; month: string }) {
  const router = useRouter();
  const controller = useCategoryConfiguration(spaceId, categoryId, month);
  const visible = useRef(false);
  useFocusEffect(useCallback(() => {
    visible.current = true;
    return () => { visible.current = false; };
  }, []));
  const { active } = useSpaces();
  const { client, isCurrent } = useBudgetPlan(null, month);
  const spaceStatus = active?.id === spaceId
    ? <BudgetText kind="muted">{active?.kind === 'shared' ? 'Shared Space' : 'Personal Space'}</BudgetText> : undefined;
  return (
    <CategoryConfigurationView
      state={controller.state}
      spaceStatus={spaceStatus}
      loadPlan={spaceId ? async at => {
        const plan = await client.plan(spaceId, at);
        if (!isCurrent()) throw new Error('The active Space changed.');
        return plan;
      } : undefined}
      onChange={controller.update}
      onAddRule={controller.addRule}
      onRemoveRule={controller.removeRule}
      onSave={() => controller.save().then((saved) => { if (saved && visible.current) router.back(); return saved; })}
      onRetry={controller.retry}
      onContinueWithDraft={controller.continueWithDraft}
      onUseLatestConfiguration={controller.useLatestConfiguration}
      onBack={() => router.back()}
    />
  );
}

function ScheduledEditor({ spaceId, categoryId, month }: { spaceId: string; categoryId: string; month: string }) {
  const router = useRouter();
  const { active } = useSpaces();
  const { client, state, reload, isCurrent } = useBudgetPlan(spaceId, month);
  const [preview, setPreview] = useState<{ result: BudgetPreview; revision: BudgetRevision; description: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const focused = useRef(false);
  const visible = useRef(false);
  useFocusEffect(useCallback(() => {
    if (focused.current) reload();
    focused.current = true;
    visible.current = true;
    return () => { visible.current = false; };
  }, [reload]));
  const item = state.data?.find(row => row.category.id === categoryId);
  const editable = active?.status === 'active' && active.accessLevel === 'write';

  function run(operation: () => Promise<void>) {
    if (!editable || !isCurrent() || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    void operation().catch(cause => {
      if (!isCurrent()) return;
      if (cause instanceof ApiError && cause.code === 'STALE_EDIT') {
        setPreview(null);
        reload();
        setError('The plan changed. Review your changes again.');
      } else setError(requestFailureMessage(cause));
    }).finally(() => {
      inFlight.current = false;
      setBusy(false);
    });
  }

  if (active?.id !== spaceId) return <Screen title="Budget" onBack={() => router.back()}>
    <BodyText>The active Space changed. Open the Category again to continue.</BodyText>
  </Screen>;
  if (!item) return <Screen title="Budget" onBack={() => router.back()}>
    {state.error ? <>
      <BudgetText kind="error">{state.error}</BudgetText>
      <SecondaryButton label="Try again" onPress={reload} />
    </> : state.data ? <BodyText>Category unavailable.</BodyText> : <ListSkeleton label="Loading Budget" total={false} />}
  </Screen>;
  return <BudgetEditorView key={item.category.revision} item={item} month={month} editable={editable} busy={busy} error={error}
    spaceStatus={<BudgetText kind="muted">{active.kind === 'shared' ? 'Shared Space' : 'Personal Space'}</BudgetText>}
    onBack={() => { if (!busy) router.back(); }}
    onCategorySettings={() => router.push({ pathname: '/category-editor', params: { spaceId, categoryId, month, settings: '1' } })}
    preview={preview} onClearPreview={() => { if (!busy) { setPreview(null); setError(null); } }}
    onPreview={(revision, description) => run(async () => {
      const result = await client.preview(spaceId, categoryId, revision);
      if (isCurrent() && visible.current) setPreview({ result, revision, description });
    })}
    onConfirm={() => {
      if (!preview) return;
      run(async () => {
        await client.confirm(spaceId, categoryId, {
          ...preview.revision, token: preview.result.token, confirmCombined: preview.result.requiresCombinedConfirmation,
        });
        if (isCurrent() && visible.current) router.back();
      });
    }} />;
}
