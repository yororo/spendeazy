import { isDeepStrictEqual } from 'node:util';
import type { MonthlyReport } from './monthly-report';

export type ReviewSnapshot = ReturnType<typeof snapshotMonthlyReview>;

export function snapshotMonthlyReview(report: MonthlyReport) {
  return {
    evidenceVersion: 1,
    totals: {
      actual: report.actual,
      allocated: report.allocated,
      variance: report.variance,
    },
    categories: report.categories
      .filter(
        ({ expenseCount, allocationStatus }) =>
          expenseCount > 0 ||
          allocationStatus === 'funded' ||
          allocationStatus === 'skipped',
      )
      .map(
        ({
          categoryId,
          actual,
          allocated,
          variance,
          allocationStatus,
          exceptionalActual,
          expenseCount,
          comparison,
        }) => ({
          categoryId,
          actual,
          allocated,
          variance,
          allocationStatus,
          exceptionalActual,
          expenseCount,
          ...(comparison ? { comparison } : {}),
        }),
      )
      .sort((a, b) => a.categoryId.localeCompare(b.categoryId)),
    coverage: {
      status: report.coverage.status,
      accounts: report.coverage.accounts
        .map(({ accountId, gaps, hasUndatedStatement }) => ({
          accountId,
          gaps,
          hasUndatedStatement: gaps.length > 0 && hasUndatedStatement,
        }))
        .sort((a, b) => a.accountId.localeCompare(b.accountId)),
    },
    findings: report.findings
      .flatMap(
        ({ categoryIds, kind, severity, fromMonth, toMonth, explanations }) =>
          categoryIds.map((categoryId, index) => ({
            categoryId,
            kind,
            severity,
            fromMonth,
            toMonth,
            explanation: explanations[index],
          })),
      )
      .sort(
        (a, b) =>
          a.categoryId.localeCompare(b.categoryId) ||
          a.kind.localeCompare(b.kind),
      ),
  };
}

export function compareReviewSnapshots(
  before: ReviewSnapshot,
  after: ReviewSnapshot,
) {
  const oldCategories = new Map(
    before.categories.map((row) => [row.categoryId, row]),
  );
  const newCategories = new Map(
    after.categories.map((row) => [row.categoryId, row]),
  );
  const categoryIds = [
    ...new Set([...oldCategories.keys(), ...newCategories.keys()]),
  ].sort();
  const change = <T>(previous: T, current: T) =>
    isDeepStrictEqual(previous, current)
      ? null
      : { before: previous, after: current };
  const categories = categoryIds.flatMap((categoryId) => {
    const previous = oldCategories.get(categoryId) ?? null;
    const current = newCategories.get(categoryId) ?? null;
    const comparable = current && { ...current };
    if (!before.evidenceVersion && comparable) delete comparable.comparison;
    const difference = change(previous, comparable)
      ? { before: previous, after: current }
      : null;
    return difference ? [{ categoryId, ...difference }] : [];
  });
  const totals = change(before.totals, after.totals);
  const coverage = change(before.coverage, after.coverage);
  const comparableFindings = before.evidenceVersion
    ? after.findings
    : after.findings.map((item) => {
        const finding: Omit<typeof item, 'explanation'> & {
          explanation?: string;
        } = { ...item };
        delete finding.explanation;
        return finding;
      });
  const findings = isDeepStrictEqual(before.findings, comparableFindings)
    ? null
    : { before: before.findings, after: after.findings };
  return totals || coverage || findings || categories.length
    ? { totals, categories, coverage, findings }
    : null;
}
