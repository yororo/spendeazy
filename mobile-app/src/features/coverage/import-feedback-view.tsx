import { space } from '@/constants/theme';
import { View } from 'react-native';
import type { MonthlyReview, SpendingHabits } from '@/api/monthly-review-api-client';
import { CompactAction } from '@/components/buttons';
import { DesignSurface } from '@/components/design-surface';
import { BodyText, SupportingText } from '@/components/screen';
import { displayMoneyAmount } from '@/navigation/money-amount';
import type { classifyImportFeedback } from './import-feedback-model';
import { CoverageMark, coverageLabels, monthTitle } from './month-picker-sheet';

const cash = (amount: string) => '₱' + displayMoneyAmount(amount.replace(/^-/, ''));
type Feedback = ReturnType<typeof classifyImportFeedback>;
const findingLabels = {
  overrun: 'Over Budget', unscheduled: 'Unscheduled spending', 'at-limit': 'At Budget',
  'near-limit': 'Near Budget', 'rising-spending': 'Rising spending', underuse: 'Budget underuse',
};

function ReviewSummary({ review, updated, habits }: { review: MonthlyReview; updated: boolean; habits?: SpendingHabits }) {
  const { report, changes, acknowledgement } = review;
  const overruns = report.categories.filter(({ assessment }) => assessment.status === 'over');
  const variance = Number(report.variance);
  const previous = changes?.totals?.before;
  const findingKey = (item: NonNullable<NonNullable<typeof changes>['findings']>['after'][number]) =>
    item.categoryId + ':' + item.kind + ':' + item.severity;
  const beforeFindings = new Set(changes?.findings?.before.map(findingKey));
  const afterFindings = new Set(changes?.findings?.after.map(findingKey));
  const changedFindings = changes?.findings ? [
    ...changes.findings.after.filter(item => !beforeFindings.has(findingKey(item))).map(item => ({ item, removed: false })),
    ...changes.findings.before.filter(item => !afterFindings.has(findingKey(item))).map(item => ({ item, removed: true })),
  ] : [];
  return <DesignSurface style={{ padding: space.cardInset, gap: space.inline }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.inline }}>
      <CoverageMark status={report.coverage.status} /><BodyText>{monthTitle(report.month)}</BodyText>
    </View>
    {updated ? <BodyText>Updated since review</BodyText> : null}
    {updated && acknowledgement ? <SupportingText>{'Previous review · ' + new Date(acknowledgement.acknowledgedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'Asia/Manila' })}</SupportingText> : null}
    {report.coverage.status === 'complete' ? <BodyText>{overruns.length + (overruns.length === 1 ? ' Category over Budget' : ' Categories over Budget')}</BodyText> : null}
    {overruns.map(category => <BodyText key={category.categoryId}>{category.name + ' ' + cash(category.variance) + ' over'}</BodyText>)}
    <SupportingText>{cash(report.actual) + ' of ' + cash(report.allocated) + ' spent'}</SupportingText>
    {report.coverage.status === 'complete' && variance ? <SupportingText>{cash(report.variance) + (variance > 0 ? ' over' : ' under') + ' Budget overall'}</SupportingText> : null}
    {updated && previous ? <SupportingText>{'Previously ' + cash(previous.actual) + ' spent'}</SupportingText> : null}
    {updated ? changes?.categories.map(change => {
      if (!change.before || !change.after || change.before.actual === change.after.actual) return null;
      const name = report.categories.find(category => category.categoryId === change.categoryId)?.name;
      return name ? <SupportingText key={change.categoryId}>{name + ' · ' + cash(change.before.actual) + ' → ' + cash(change.after.actual)}</SupportingText> : null;
    }) : null}
    {updated ? changedFindings.map(({ item, removed }) => {
      const category = report.categories.find(entry => entry.categoryId === item.categoryId);
      return category ? <SupportingText key={findingKey(item)}>{category.name + ' · ' + findingLabels[item.kind] + (removed ? ' cleared' : '')}</SupportingText> : null;
    }) : null}
    {updated && changes?.coverage ? <SupportingText>{'Coverage · ' + coverageLabels[changes.coverage.before.status] + ' → ' + coverageLabels[changes.coverage.after.status]}</SupportingText> : null}
    {habits?.ongoing.map(habit => {
      const progress = habit.progress.months.find(item => item.month === report.month);
      const name = report.categories.find(category => category.categoryId === habit.categoryId)?.name;
      return progress && name && progress.status !== 'awaiting_assessment' ?
        <SupportingText key={habit.id}>{name + ' habit · ' + progress.status}</SupportingText> : null;
    })}
  </DesignSurface>;
}

export function ImportFeedbackView({ feedback, habits, onReview, primaryMonth }: { feedback: Feedback; habits?: SpendingHabits; primaryMonth?: string; onReview?: (month: string) => void }) {
  const featured = [...new Map([...feedback.completed, ...feedback.updated].map(item => [item.report.month, item])).values()]
    .sort((a, b) => b.report.month.localeCompare(a.report.month));
  if (feedback.noOp) return <SupportingText>No changes to spending or coverage.</SupportingText>;
  return <>
    {featured.map(review => <ReviewSummary key={review.report.month} review={review} updated={feedback.updated.includes(review)} habits={habits} />)}
    {featured.filter(item => primaryMonth && item.report.month !== primaryMonth).map(({ report }) => onReview ? <CompactAction key={report.month} variant="quiet" label={'Review ' + monthTitle(report.month)} onPress={() => onReview(report.month)} /> : null)}
    {feedback.remaining.filter(item => !featured.includes(item)).map(({ report }) =>
      <SupportingText key={report.month}>{monthTitle(report.month) + ' · ' + coverageLabels[report.coverage.status]}</SupportingText>)}
  </>;
}
