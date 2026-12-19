import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  ApplicationError,
  StaleEditError,
} from '../../errors/application-error';
import {
  CONFLICT_CODE,
  RESOURCE_NOT_FOUND_CODE,
  VALIDATION_FAILED_CODE,
} from '../../errors/application-error-codes';
import {
  MANILA_CLOCK,
  todayInManila,
  type ManilaClock,
} from '../../calendar/manila-clock';
import { canonicalJson } from '../../statement-imports/application/confirmation-canonicalization';
import { endOfMonth } from './home-report-input';
import { nextReportMonth } from './habit-suggestions';
import { calculateMonthCoverage } from '../../statement-imports/application/month-coverage';
import {
  calculateMonthlyReports,
  previousReportMonth,
  reviewHistoryStart,
} from './monthly-report';
import {
  MONTHLY_REPORT_STORE,
  type MonthlyReportStore,
} from './monthly-report-store';
import {
  compareReviewSnapshots,
  snapshotMonthlyReview,
} from './monthly-review-snapshot';
import {
  MONTHLY_REVIEW_STORE,
  type MonthlyReviewStore,
} from './monthly-review-store';

@Injectable()
export class MonthlyReviewService {
  constructor(
    @Inject(MONTHLY_REPORT_STORE) private readonly reports: MonthlyReportStore,
    @Inject(MONTHLY_REVIEW_STORE) private readonly reviews: MonthlyReviewStore,
    @Inject(MANILA_CLOCK) private readonly clock: ManilaClock,
  ) {}

  getReviewInSpace(spaceId: string, month: string) {
    return this.readReview(spaceId, month, this.clock());
  }

  async getMonthsInSpace(spaceId: string) {
    const today = todayInManila(this.clock());
    const currentMonth = today.slice(0, 7);
    const { coverage } = await this.reports.readMonthlyReportData({
      spaceId,
      fromDate: today,
      toDate: today,
    });
    const firstMonth = coverage.accounts.reduce(
      (first, account) =>
        account.startMonth < first ? account.startMonth : first,
      currentMonth,
    );
    const months: {
      month: string;
      status: ReturnType<typeof calculateMonthCoverage>['status'];
    }[] = [];
    for (
      let month = firstMonth;
      month <= currentMonth;
      month = nextReportMonth(month)
    ) {
      months.push({
        month,
        status: calculateMonthCoverage({ ...coverage, currentMonth, month })
          .status,
      });
    }
    months.reverse();
    return {
      currentMonth,
      latestCompleteMonth:
        months.find(({ status }) => status === 'complete')?.month ?? null,
      months,
    };
  }

  async investigateInSpace(
    spaceId: string,
    month: string,
    categoryId: string,
    window: '6' | '12' | 'ytd',
  ) {
    const today = todayInManila(this.clock());
    validateReviewMonth(month, today);
    const months = [month];
    if (window === 'ytd') {
      const january = month.slice(0, 4) + '-01';
      while (months[0] > january)
        months.unshift(previousReportMonth(months[0]));
    } else {
      while (months.length < Number(window) && months[0] > '0001-01') {
        months.unshift(previousReportMonth(months[0]));
      }
    }
    const data = await this.reports.readMonthlyReportData({
      spaceId,
      fromDate: `${reviewHistoryStart(months[0])}-01`,
      toDate: month === today.slice(0, 7) ? today : endOfMonth(month),
    });
    if (
      !data.categories.some((category) => category.categoryId === categoryId)
    ) {
      throw new ApplicationError(
        RESOURCE_NOT_FOUND_CODE,
        'Category not found.',
      );
    }
    const history = calculateMonthlyReports(data, months, today).map(
      (report) => {
        const { expenses, ...category } = report.categories.find(
          (item) => item.categoryId === categoryId,
        )!;
        return {
          month: report.month,
          coverageStatus: report.coverage.status,
          category,
          expenses,
        };
      },
    );
    const { category, expenses } = history[history.length - 1];
    return {
      month,
      category,
      expenses,
      history: history.map(({ month, coverageStatus, category }) => ({
        month,
        coverageStatus,
        category,
      })),
    };
  }

  acknowledgeInSpace(
    spaceId: string,
    month: string,
    actorUserId: string,
    expectedRevision?: string,
  ) {
    return this.reviews.withWritableSpace(spaceId, actorUserId, async () => {
      const now = this.clock();
      const review = await this.readReview(spaceId, month, now);
      if (
        expectedRevision !== undefined &&
        expectedRevision !== review.revision
      ) {
        throw new StaleEditError();
      }
      if (review.report.coverage.status !== 'complete') {
        throw new ApplicationError(
          CONFLICT_CODE,
          'Only a Complete Month can be acknowledged.',
        );
      }
      if (review.status === 'reviewed') return review;

      const acknowledgement = await this.reviews.save({
        spaceId,
        month,
        actorUserId,
        acknowledgedAt: now,
        snapshot: snapshotMonthlyReview(review.report),
      });
      return {
        ...review,
        status: 'reviewed' as const,
        acknowledgement,
        changes: null,
      };
    });
  }

  private async readReview(spaceId: string, month: string, now: Date) {
    const today = todayInManila(now);
    validateReviewMonth(month, today);

    const acknowledgement = await this.reviews.latest(spaceId, month);
    const data = await this.reports.readMonthlyReportData({
      spaceId,
      fromDate: `${reviewHistoryStart(month)}-01`,
      toDate: month === today.slice(0, 7) ? today : endOfMonth(month),
    });
    const [report] = calculateMonthlyReports(data, [month], today);
    const snapshot = snapshotMonthlyReview(report);
    const revision = createHash('sha256')
      .update(canonicalJson(snapshot))
      .digest('hex');
    const changes = acknowledgement
      ? compareReviewSnapshots(acknowledgement.snapshot, snapshot)
      : null;
    const status: 'updated' | 'reviewed' | 'unreviewed' = changes
      ? 'updated'
      : acknowledgement
        ? 'reviewed'
        : 'unreviewed';
    return { report, status, acknowledgement, changes, revision };
  }
}

function validateReviewMonth(month: string, today: string) {
  if (
    !/^\d{4}-(0[1-9]|1[0-2])$/u.test(month) ||
    month < '0001-01' ||
    month > today.slice(0, 7)
  ) {
    throw new ApplicationError(
      VALIDATION_FAILED_CODE,
      'Month must be a valid, non-future YYYY-MM value.',
    );
  }
}
