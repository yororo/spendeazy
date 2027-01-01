import { controlSize, iconSize, radius, space, stroke, typeScale } from '@/constants/theme';
import { Pressable } from '@/components/pressable';
import { PersonAvatar } from '@/components/person-avatar';
import { useState } from "react";
import type { StatementImportHistoryItem } from "@/api/statement-import-history-api-client";
import {
  FileClock,
  LockKeyhole,
  CreditCard,
  Wallet,
  CircleCheck,
  ChevronRight,
  ListFilter,
} from "lucide-react-native";
import { Text, View } from "react-native";
import { CompactAction, SecondaryButton } from "@/components/buttons";
import { ChoiceSheet } from "@/components/choice-sheet";
import { TextField } from "@/components/text-field";
import { DesignSurface } from "@/components/design-surface";
import { Screen, StackGap, SupportingText } from "@/components/screen";
import { useAppTheme } from "@/navigation/app-theme";
import type { useStatementImportHistory } from "./use-statement-import-history";
import { ALL_DATES } from "./history-workflow";

export function StatementImportHistoryView({
  controller,
  onBack,
  onOpenImport,
}: {
  controller: ReturnType<typeof useStatementImportHistory>;
  onBack: () => void;
  onOpenImport: (spaceId: string, id: string) => void;
}) {
  const { palette, fonts } = useAppTheme();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const {
    active,
    items,
    nextCursor,
    error,
    loading,
    refreshing,
    loadingMore,
    loadMore,
    refresh,
    filters,
    changeFilters,
  } = controller;
  const filtered = !!filters.fromDate || !!filters.toDate;
  return (
    <>
      <Screen
        title="Import history"
        refreshing={refreshing}
        onRefresh={refresh}
        onBack={onBack}
        headerAccessory={
          <CompactAction
            variant="icon"
            label="Filter by confirmation date"
            selected={filtered}
            icon={<ListFilter size={iconSize.standard} color={filtered ? palette.brandPrimary : palette.textPrimary} />}
            onPress={() => setFiltersOpen(true)}
          />
        }
      >
        <StackGap>
          {filtered ? (
            <>
              <SupportingText>{`${filters.fromDate || "Any start"} to ${filters.toDate || "Any end"}`}</SupportingText>
              <SecondaryButton
                label="Clear"
                onPress={() => changeFilters(ALL_DATES)}
              />
            </>
          ) : null}
          {controller.filterError ? (
            <SupportingText>{controller.filterError}</SupportingText>
          ) : null}
          {active?.status === "archived" ? (
            <DesignSurface style={{ padding: space.section, gap: space.contentGap }}>
              <LockKeyhole
                accessible={false}
                size={iconSize.standard}
                color={palette.stateWarning}
              />
              <SupportingText>
                This archived Shared Space is read-only. Its import history is
                retained.
              </SupportingText>
            </DesignSurface>
          ) : null}
          {!controller.filterError &&
          (loading || (!error && active)) &&
          items.length === 0 ? (
            <DesignSurface style={{ padding: space.section, gap: space.cardGap }}>
              <FileClock
                accessible={false}
                size={iconSize.large}
                color={palette.brandPrimary}
              />
              <SupportingText>
                {loading
                  ? "Loading Statement Import history."
                  : filtered
                    ? "No Statement Imports were confirmed in these dates."
                    : "No Statement Imports have been recorded in this Space."}
              </SupportingText>
            </DesignSurface>
          ) : null}
          <View>
            {items.map((item) => (
              <ImportHistoryItem
                key={item.id}
                item={item}
                importer={controller.importerName(item.importedByUserId)}
                photoUrl={controller.importerPhoto(item.importedByUserId)}
                onPress={() => {
                  if (active) onOpenImport(active.id, item.id);
                }}
              />
            ))}
          </View>
          {error ? (
            <>
              <Text
                selectable
                accessibilityLiveRegion="polite"
                style={{
                  color: palette.stateNegative,
                  fontFamily: fonts.regular,
                  fontSize: typeScale.body,
                }}
              >
                {error}
              </Text>
              <SecondaryButton
                label="Retry"
                onPress={controller.retry}
              />
            </>
          ) : null}
          {nextCursor ? (
            <SecondaryButton
              label="Load more"
              busy={loadingMore}
              onPress={() => void loadMore()}
            />
          ) : null}
        </StackGap>
      </Screen>
      <ChoiceSheet
        title="Confirmation dates"
        visible={filtersOpen}
        onDismiss={() => setFiltersOpen(false)}
      >
        <StackGap>
          <TextField
            label="From"
            value={filters.fromDate}
            placeholder="YYYY-MM-DD"
            onChangeText={(fromDate) => changeFilters({ ...filters, fromDate })}
          />
          <TextField
            label="To"
            value={filters.toDate}
            placeholder="YYYY-MM-DD"
            onChangeText={(toDate) => changeFilters({ ...filters, toDate })}
          />
          {controller.filterError ? (
            <SupportingText>{controller.filterError}</SupportingText>
          ) : null}
          <SecondaryButton
            label="Clear"
            onPress={() => changeFilters(ALL_DATES)}
          />
          <SecondaryButton label="Done" onPress={() => setFiltersOpen(false)} />
        </StackGap>
      </ChoiceSheet>
    </>
  );
}

export function ImportHistoryItem({
  item,
  importer,
  photoUrl,
  onPress,
}: {
  item: StatementImportHistoryItem;
  importer: string;
  photoUrl?: string | null;
  onPress(): void;
}) {
  const { palette, fonts } = useAppTheme();
  const provider = providerLabel(item);
  const confirmed =
    item.originalExpenseCount === null
      ? `Original count unavailable · ${item.expenseCount} current Expenses`
      : `${item.originalExpenseCount} originally confirmed Expenses`;
  const imported = new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(item.importedAt));
  const Icon = item.statementType === "credit_card" ? CreditCard : Wallet;
  const displayDate = (value: string) => new Intl.DateTimeFormat('en-PH', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(`${value}T00:00:00Z`));
  const statementPeriod = item.historyFromDate && item.historyToDate
    ? `${displayDate(item.historyFromDate)} – ${displayDate(item.historyToDate)}`
    : item.statementDate ? `Statement · ${displayDate(item.statementDate)}`
      : 'Statement dates unavailable';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${provider}, ${statementPeriod}, ${item.fileName}, PDF, ${confirmed}, ${importer}, imported ${imported} Asia/Manila. Open Statement Import`}
      onPress={onPress}
      style={{
        minHeight: controlSize.primaryAction,
        flexDirection: "row",
        alignItems: "center",
        gap: space.group,
        paddingVertical: space.cardGap,
        borderBottomWidth: stroke.thin,
        borderColor: palette.divider,
      }}
    >
      <View
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          width: controlSize.segment,
          height: controlSize.minimumTarget,
          borderRadius: radius.control,
          backgroundColor: palette.selectedSpace,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon size={iconSize.standard} color={palette.brandPrimary} />
      </View>
      <View style={{ flex: 1, gap: space.fieldLabelGap }}>
        <Text
          style={{
            color: palette.textPrimary,
            fontFamily: fonts.medium,
            fontSize: typeScale.body,
          }}
        >
          {provider}
        </Text>
        <Text
          style={{
            color: palette.textSecondary,
            fontFamily: fonts.regular,
            fontSize: typeScale.metadata,
          }}
        >{statementPeriod}</Text>
        <Text style={{ color: palette.textSecondary, fontFamily: fonts.regular, fontSize: typeScale.metadata }}>{`Imported ${imported}`}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.inline }}>
          <PersonAvatar name={importer} photoUrl={photoUrl} />
          <Text style={{ flex: 1, color: palette.textSecondary, fontFamily: fonts.regular, fontSize: typeScale.metadata }}>{importer}</Text>
        </View>
      </View>
      <CircleCheck accessible={false} size={iconSize.button} color={palette.brandPrimary} />
      <ChevronRight
        accessible={false}
        size={iconSize.inline}
        color={palette.textSecondary}
      />
    </Pressable>
  );
}
function providerLabel(item: StatementImportHistoryItem): string {
  const provider = item.provider.toLowerCase();
  if (provider === "bdo")
    return item.accountFormat?.toLowerCase() === "amex" ? "BDO AMEX" : "BDO";
  if (provider === "eastwest")
    return item.accountFormat?.toLowerCase() === "visa"
      ? "EastWest Visa"
      : "EastWest";
  if (provider === "gcash") return "GCash";
  return (
    item.provider.trim() ||
    (item.statementType === "credit_card"
      ? "Credit Card statement"
      : "E-Wallet statement")
  );
}
