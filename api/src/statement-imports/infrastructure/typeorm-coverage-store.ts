import type {
  CoverageStore,
  CoverageSettingsWriter,
  FinancialAccount,
} from '../application/coverage-store';
import { Injectable } from '@nestjs/common';
import { InjectEntityManager } from '@nestjs/typeorm';
import { ApplicationError } from '../../errors/application-error';
import type { PrivateConfirmationPayload } from '../application/confirmation-payload';
import { IsNull, type EntityManager } from 'typeorm';
import { transactionManager } from '../../database/transaction-context';
import {
  FinancialAccountEntity,
  AccountImportEntity,
  CoverageConfirmationEntity,
} from '../../database/entities/statement-coverage.entity';
import { SpaceAccessService } from '../../spaces/application/space-access.service';
import { TypeOrmSpaceStore } from '../../spaces/infrastructure/typeorm-space-store';
import { TypeOrmStatementImportStore } from './typeorm-statement-import-store';

@Injectable()
export class TypeOrmCoverageStore implements CoverageStore {
  constructor(
    @InjectEntityManager() private readonly baseManager: EntityManager,
  ) {}

  private get manager() {
    return transactionManager(this.baseManager);
  }

  async read(userId: string, spaceId: string) {
    await new SpaceAccessService(
      new TypeOrmSpaceStore(this.manager),
    ).requireReadAccess(userId, spaceId);
    return new CoverageWriter(this.manager, spaceId).readEvidence();
  }

  async write<T>(
    userId: string,
    spaceId: string,
    work: (writer: CoverageWriter) => Promise<T>,
  ) {
    return this.manager.transaction(async (manager) => {
      await new TypeOrmStatementImportStore(manager).lockForStatementImport(
        spaceId,
        userId,
      );
      return work(new CoverageWriter(manager, spaceId));
    });
  }
}

// Use the existing transaction after locking the Space during reviewed import.
export class CoverageWriter implements CoverageSettingsWriter {
  constructor(
    private readonly manager: EntityManager,
    private readonly spaceId: string,
  ) {}
  async linkReviewedImport(
    importId: string,
    payload: PrivateConfirmationPayload,
  ) {
    const coverage = payload.coverage!;
    const { provider, statementType, accountFormat } = payload.statement;
    const account = coverage.accountId
      ? await this.findAccount(coverage.accountId)
      : await this.create({
          provider,
          statementType,
          accountFormat,
          nickname: coverage.nickname,
          lastFour: coverage.lastFour,
          startMonth: coverage.startMonth!,
          endMonth: null,
        });
    if (
      account.provider !== provider ||
      account.statementType !== statementType ||
      account.accountFormat !== accountFormat
    ) {
      throw new ApplicationError(
        'VALIDATION_FAILED',
        'Account does not match the statement format.',
      );
    }
    await this.link({
      importId,
      accountId: account.id,
      fromDate: coverage.fromDate,
      toDate: coverage.toDate,
    });
  }

  async findAccount(id: string) {
    const account = await this.manager.findOneBy(FinancialAccountEntity, {
      spaceId: this.spaceId,
      id,
    });
    if (!account) {
      throw new ApplicationError(
        'RESOURCE_NOT_FOUND',
        'Financial Account not found.',
      );
    }
    return account;
  }

  async updateAccount(account: FinancialAccount) {
    await this.manager.update(
      FinancialAccountEntity,
      {
        spaceId: this.spaceId,
        id: account.id,
      },
      {
        nickname: account.nickname,
        startMonth: account.startMonth,
        endMonth: account.endMonth,
      },
    );
    return account;
  }

  async readEvidence() {
    return {
      accounts: await this.manager.findBy(FinancialAccountEntity, {
        spaceId: this.spaceId,
      }),
      imports: await this.manager.findBy(AccountImportEntity, {
        spaceId: this.spaceId,
      }),
      confirmations: await this.manager.findBy(CoverageConfirmationEntity, {
        spaceId: this.spaceId,
        revokedAt: IsNull(),
      }),
    };
  }

  async create(account: Omit<FinancialAccountEntity, 'id' | 'spaceId'>) {
    const entity = this.manager.create(FinancialAccountEntity, {
      ...account,
      spaceId: this.spaceId,
    });
    await this.manager.insert(FinancialAccountEntity, entity);
    return entity;
  }
  async link(link: Omit<AccountImportEntity, 'spaceId'>) {
    await this.manager.insert(AccountImportEntity, {
      ...link,
      spaceId: this.spaceId,
    });
  }
  async confirm(
    gap: Pick<
      CoverageConfirmationEntity,
      'accountId' | 'fromDate' | 'toDate' | 'reason'
    >,
  ) {
    const entity = this.manager.create(CoverageConfirmationEntity, {
      ...gap,
      spaceId: this.spaceId,
    });
    await this.manager.insert(CoverageConfirmationEntity, entity);
    return entity;
  }
  async revoke(accountId: string, id: string) {
    const result = await this.manager.update(
      CoverageConfirmationEntity,
      { spaceId: this.spaceId, accountId, id, revokedAt: IsNull() },
      { revokedAt: () => 'CURRENT_TIMESTAMP' },
    );
    return result.affected === 1;
  }
}
