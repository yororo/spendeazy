import { iconSize } from '@/constants/theme';
import { Popover } from '@/components/popover';
import type { View } from 'react-native';
import { X } from 'lucide-react-native';
import { useAppTheme } from '@/navigation/app-theme';
import { type ElementRef, useRef, useState } from 'react';
import { CompactAction, PrimaryButton, SecondaryButton } from '@/components/buttons';

import { BodyText, Screen, StackGap } from '@/components/screen';
import { ExpenseFields } from './expense-fields';
import { ExpenseNotice } from './expense-notice';
import type { ManualExpenseDraft, ManualExpenseField } from './manual-draft';

export type ManualExpenseFormState = {
  availability: 'missing-space' | 'read-only' | 'archived' | 'editable';
  draft: ManualExpenseDraft;
  issues: Partial<Record<ManualExpenseField, string>>;
  saving: boolean;
  canSave: boolean;
  saveError: string | null;
  selectedCategoryName: string | null;
  categories: { items: readonly { id: string; name: string }[]; loading: boolean; error: string | null };
};

export function ManualExpenseForm({ state, onChange, onSave, onRetryCategories, onBack }: {
  state: ManualExpenseFormState;
  onChange: (patch: Partial<ManualExpenseDraft>) => void;
  onSave: () => void;
  onRetryCategories: () => void;
  onBack: () => void;
}) {
  const { palette } = useAppTheme();
  const { availability, categories, draft, issues, saving, canSave, saveError, selectedCategoryName } = state;
  const categoryRef = useRef<ElementRef<typeof View>>(null);
  const [categoryOpen, setCategoryOpen] = useState(false);
  if (availability === 'missing-space') {
    return (
      <Screen title="Add Expense">
        <BodyText>Choose a Space before adding an Expense.</BodyText>
      </Screen>
    );
  }

  if (availability === 'read-only') {
    return (
      <Screen title="Add Expense" onBack={onBack}>
        <BodyText>This Space is read-only. Expenses cannot be added.</BodyText>
      </Screen>
    );
  }

  if (availability === 'archived') {
    return (
      <Screen title="Add Expense" onBack={onBack}>
        <BodyText>This Shared Space is archived. Expenses cannot be added.</BodyText>
      </Screen>
    );
  }

  return (
    <Screen compactHeader title="Add expense" headerAccessory={<CompactAction variant="icon" label="Close" icon={<X size={iconSize.standard} color={palette.textSecondary} />} onPress={onBack} />}>
      <StackGap>
        <ExpenseFields nativeDatePicker categoryRef={categoryRef} categoryDisabled={categories.loading || !!categories.error || categories.items.length === 0} disabled={saving} draft={draft} issues={issues} categoryLabel={selectedCategoryName ?? 'Choose Category'} onChange={onChange} onOpenCategories={() => setCategoryOpen(true)} />
        {categories.error ? (
          <StackGap>
            <BodyText>{categories.error}</BodyText>
            <SecondaryButton label="Retry Categories" onPress={onRetryCategories} />
          </StackGap>
        ) : null}
        {categories.loading ? <BodyText>Loading Categories.</BodyText> : null}
        {!categories.loading && !categories.error && categories.items.length === 0 ? (
          <BodyText>Add a Category in Budget before recording an Expense.</BodyText>
        ) : null}
        {saveError ? <ExpenseNotice title="Couldn’t save Expense" message={saveError} /> : null}
        <PrimaryButton
          label={saveError ? 'Try again' : 'Save Expense'}
          onPress={onSave}
          busy={saving}
          disabled={!canSave}
        />
        <Popover anchorRef={categoryRef} showHeader={false} title="Category" visible={categoryOpen} onDismiss={() => setCategoryOpen(false)}>
          {categories.items.map((category) => (
            <SecondaryButton
              key={category.id}
              label={category.id === draft.categoryId ? `✓ ${category.name}` : category.name}
              selected={category.id === draft.categoryId}
              onPress={() => {
                onChange({ categoryId: category.id });
                setCategoryOpen(false);
              }}
            />
          ))}
        </Popover>
      </StackGap>
    </Screen>
  );
}
