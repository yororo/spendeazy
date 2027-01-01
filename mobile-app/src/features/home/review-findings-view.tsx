import { controlSize, iconSize, space } from '@/constants/theme';
import { Pressable } from '@/components/pressable';
import { useState } from 'react';
import { ChevronDown, ChevronRight, CircleAlert, Target } from 'lucide-react-native';
import { View } from 'react-native';
import { CompactAction, PrimaryButton, SecondaryButton } from '@/components/buttons';
import { ChoiceSheet } from '@/components/choice-sheet';
import { monthTitle } from '@/features/coverage/month-picker-sheet';
import { useAppTheme } from '@/navigation/app-theme';
import { filterFindings, severities, type Finding, type FindingFilter, type Report } from './monthly-review-model';
import { Divider, formatFindingEvidence, peso, ReviewCard, ReviewCategoryIcon, ReviewLink, ReviewText, reviewRow, reviewSplit } from './monthly-review-ui';

const labels = { all: 'All', critical: 'Critical', attention: 'Attention', opportunity: 'Opportunity' } as const;
const summaries = {
  overrun: 'Over budget', unscheduled: 'No allocation this month', 'at-limit': 'At its limit',
  'near-limit': 'Near its limit', 'rising-spending': 'Spending has increased', underuse: 'Underused budget',
} satisfies Record<Finding['kind'], string>;
const tones = { critical: 'negative', attention: 'warning', opportunity: 'brand' } as const;

export function FindingsView({ report, initialFilter = 'all', onCategory, onStartHabit }: {
  report: Report; initialFilter?: FindingFilter; onCategory(id: string): void; onStartHabit?: (id: string) => void;
}) {
  const [filter, setFilter] = useState<FindingFilter>(initialFilter);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [group, setGroup] = useState<Finding>();
  const { palette } = useAppTheme();
  const critical = filterFindings(report.findings, 'critical').length;
  const visible = filterFindings(report.findings, filter);
  const categories = new Map(report.categories.map(category => [category.categoryId, category]));
  return <>
    <ReviewText kind="support">{monthTitle(report.month)} · {report.findings.length} {report.findings.length === 1 ? 'finding' : 'findings'}{critical ? ' · ' + critical + ' critical' : ''}</ReviewText>
    <View style={{ ...reviewRow, flexWrap: 'wrap', gap: space.fieldLabelGap }}>
      {(['all', ...severities] as const).map(severity =>
        <CompactAction key={severity} label={labels[severity]} selected={severity === filter} onPress={() => setFilter(severity)} />,
      )}
    </View>
    {!visible.length ? <ReviewText kind="support">No {filter === 'all' ? '' : filter + ' '}findings.</ReviewText> : null}
    {severities.map(severity => {
      const rows = filterFindings(visible, severity);
      if (!rows.length) return null;
      return <View key={severity} style={{ gap: space.inline }}>
        <ReviewText kind="title" tone={tones[severity]}>{labels[severity]} · {rows.length}</ReviewText>
        <ReviewCard>{rows.map((finding, index) => {
          const ids = finding.categoryIds;
          const key = [finding.kind, ...ids].join(':');
          const open = expanded.has(key);
          const category = ids.length === 1 ? categories.get(ids[0]) : undefined;
          const Chevron = open ? ChevronDown : ChevronRight;
          const EvidenceIcon = severity === 'opportunity' ? Target : CircleAlert;
          const groupLabel = finding.kind === 'near-limit' ? 'Near their limits' : summaries[finding.kind];
          return <View key={key} style={{ gap: space.compactInset }}>
            {index > 0 ? <Divider /> : null}
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setExpanded(previous => {
              const next = new Set(previous);
              if (next.has(key)) next.delete(key);
              else next.add(key);
              return next;
            })} style={{ ...reviewRow, minHeight: controlSize.minimumTarget }}>
              {category ? <ReviewCategoryIcon category={category} /> : <EvidenceIcon size={iconSize.action} color={palette.brandPrimary} />}
              <View style={{ flex: 1, gap: space.rowGap }}>
                <View style={reviewSplit}>
                  <ReviewText grow>{category?.name ?? groupLabel}</ReviewText>
                  {category && finding.kind === 'overrun' ? <ReviewText tone="negative" numeric>+{peso(category.variance)}</ReviewText> : null}
                  {category && finding.kind === 'unscheduled' ? <ReviewText numeric>{peso(category.actual)}</ReviewText> : null}
                  {category?.utilizationPercent != null && finding.kind === 'underuse'
                    ? <ReviewText tone="brand" numeric>{Math.round(Number(category.utilizationPercent))}% used</ReviewText> : null}
                </View>
                <ReviewText kind="support">{category ? summaries[finding.kind] : ids.length + ' categories'}</ReviewText>
              </View>
              <Chevron accessible={false} size={iconSize.inline} color={palette.textSecondary} />
            </Pressable>
            {open ? <View style={{ gap: space.inline }}>
              {finding.explanations.map((explanation, number) => <ReviewText key={number} kind="support">{formatFindingEvidence(explanation)}</ReviewText>)}
              {category ? <><PrimaryButton label="Investigate" onPress={() => onCategory(category.categoryId)} />
                  {onStartHabit ? <SecondaryButton label="Work on this habit" onPress={() => onStartHabit(category.categoryId)} /> : null}</>
                : <PrimaryButton label="Check limits" onPress={() => setGroup(finding)} />}
            </View> : null}
          </View>;
        })}</ReviewCard>
      </View>;
    })}
    {group ? <ChoiceSheet title="Category limits" visible onDismiss={() => setGroup(undefined)}>
      {group.categoryIds.map(id => {
        const category = categories.get(id);
        return category ? <ReviewLink key={id} label={category.name} onPress={() => { setGroup(undefined); onCategory(id); }}>
          <ReviewText grow>{category.name}</ReviewText>
          {category.utilizationPercent === null ? null : <ReviewText numeric>{Math.round(Number(category.utilizationPercent))}% spent</ReviewText>}
        </ReviewLink> : null;
      })}
    </ChoiceSheet> : null}
  </>;
}
