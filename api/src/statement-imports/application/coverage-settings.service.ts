import { Injectable, Inject, Optional } from '@nestjs/common';
import { ApplicationError } from '../../errors/application-error';
import { isValidDomainDate } from '../../http/domain-date';
import {
  MANILA_CLOCK,
  todayInManila,
  systemManilaClock,
  type ManilaClock,
} from '../../http/manila-clock';
import { TypeOrmCoverageStore } from '../infrastructure/typeorm-coverage-store';
import type {
  CoverageConfirmationEntity,
  FinancialAccountEntity,
} from '../../database/entities/statement-coverage.entity';
import { calculateMonthCoverage } from './month-coverage';

@Injectable()
export class CoverageSettingsService {
  constructor(
    private readonly store: TypeOrmCoverageStore,
    @Optional()
    @Inject(MANILA_CLOCK)
    private readonly clock: ManilaClock = systemManilaClock,
  ) {}

  async settings(userId: string, spaceId: string) {
    const { accounts, imports, confirmations } = await this.store.read(
      userId,
      spaceId,
    );
    return {
      accounts: accounts.map(accountResponse),
      imports: imports.map(({ accountId, importId, fromDate, toDate }) => ({
        accountId,
        importId,
        fromDate,
        toDate,
      })),
      confirmations: confirmations.map(confirmationResponse),
    };
  }

  async month(
    userId: string,
    spaceId: string,
    month: string,
  ): Promise<{ month: string } & ReturnType<typeof calculateMonthCoverage>> {
    const evidence = await this.store.read(userId, spaceId);
    return {
      month,
      ...calculateMonthCoverage({
        ...evidence,
        month,
        currentMonth: this.currentMonth(),
      }),
    };
  }

  updateAccount(
    userId: string,
    spaceId: string,
    accountId: string,
    change: {
      nickname?: string | null;
      startMonth?: string;
      endMonth?: string | null;
    },
  ) {
    return this.store.write(userId, spaceId, async (writer) => {
      const account = await writer.findAccount(accountId);
      account.nickname =
        change.nickname === undefined
          ? account.nickname
          : change.nickname?.trim() || null;
      account.startMonth = change.startMonth ?? account.startMonth;
      if (change.endMonth !== undefined) account.endMonth = change.endMonth;
      const month = this.currentMonth();
      if (
        (!account.nickname && !account.lastFour) ||
        account.startMonth > month ||
        (account.endMonth !== null &&
          (account.endMonth < account.startMonth || account.endMonth > month))
      ) {
        throw new ApplicationError(
          'VALIDATION_FAILED',
          'Invalid Financial Account settings.',
        );
      }
      return accountResponse(await writer.updateAccount(account));
    });
  }

  confirm(
    userId: string,
    spaceId: string,
    accountId: string,
    gap: {
      fromDate: string;
      toDate: string;
      reason: 'no_activity' | 'already_recorded' | 'independently_checked';
    },
  ) {
    return this.store.write(userId, spaceId, async (writer) => {
      await writer.findAccount(accountId);
      const month = gap.fromDate.slice(0, 7);
      const currentMonth = this.currentMonth();
      if (
        !isValidDomainDate(gap.fromDate) ||
        !isValidDomainDate(gap.toDate) ||
        gap.toDate.slice(0, 7) !== month ||
        month >= currentMonth
      ) {
        throw new ApplicationError(
          'VALIDATION_FAILED',
          'A confirmation must cover a gap in a finished month.',
        );
      }
      const evidence = await writer.readEvidence();
      const previous = evidence.confirmations.find(
        (confirmation) =>
          confirmation.accountId === accountId &&
          confirmation.fromDate === gap.fromDate &&
          confirmation.toDate === gap.toDate &&
          confirmation.reason === gap.reason,
      );
      if (previous) return confirmationResponse(previous);
      const coverage = calculateMonthCoverage({
        ...evidence,
        month,
        currentMonth,
      });
      const account = coverage.accounts.find(
        (item) => item.accountId === accountId,
      );
      if (
        !account?.gaps.some(
          ({ fromDate, toDate }) =>
            fromDate === gap.fromDate && toDate === gap.toDate,
        )
      ) {
        throw new ApplicationError(
          'VALIDATION_FAILED',
          'The selected coverage gap is no longer available.',
        );
      }
      return confirmationResponse(await writer.confirm({ accountId, ...gap }));
    });
  }

  async revoke(
    userId: string,
    spaceId: string,
    accountId: string,
    confirmationId: string,
  ) {
    await this.store.write(userId, spaceId, async (writer) => {
      if (!(await writer.revoke(accountId, confirmationId))) {
        throw new ApplicationError(
          'RESOURCE_NOT_FOUND',
          'Coverage confirmation not found.',
        );
      }
    });
  }

  private currentMonth() {
    return todayInManila(this.clock()).slice(0, 7);
  }
}

function confirmationResponse({
  id,
  accountId,
  fromDate,
  toDate,
  reason,
  confirmedAt,
}: CoverageConfirmationEntity) {
  return { id, accountId, fromDate, toDate, reason, confirmedAt };
}

function accountResponse({
  id,
  provider,
  statementType,
  accountFormat,
  nickname,
  lastFour,
  startMonth,
  endMonth,
}: FinancialAccountEntity) {
  return {
    id,
    provider,
    statementType,
    accountFormat,
    nickname,
    lastFour,
    startMonth,
    endMonth,
  };
}
