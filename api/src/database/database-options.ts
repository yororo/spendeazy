import { ExceptionalExpenses2060000000000 } from './migrations/2060000000000-exceptional-expenses';
import {
  SpendingHabitEntity,
  SpendingHabitDismissalEntity,
} from './entities/spending-habit.entity';
import { SpendingHabits2050000000000 } from './migrations/2050000000000-spending-habits';
import { MonthlyReviewAcknowledgementEntity } from './entities/monthly-review-acknowledgement.entity';
import { MonthlyReviewAcknowledgements2040000000000 } from './migrations/2040000000000-monthly-review-acknowledgements';
import {
  FinancialAccountEntity,
  AccountImportEntity,
  CoverageConfirmationEntity,
} from './entities/statement-coverage.entity';
import { StatementCoverage2030000000000 } from './migrations/2030000000000-statement-coverage';
import { BudgetWarnings2020000000000 } from './migrations/2020000000000-budget-warnings';
import {
  BudgetScheduleVersionEntity,
  BudgetOccurrenceExceptionEntity,
} from './entities/budget-schedule.entity';
import { ScheduledBudgets2010000000000 } from './migrations/2010000000000-scheduled-budgets';
import type { DataSourceOptions } from 'typeorm';
import type { AppConfig } from '../config/app-config';
import { requireDatabaseUrl } from '../config/database-url';
import { CategoryEntity } from './entities/category.entity';
import { BudgetEntity } from './entities/budget.entity';
import { CategoryRuleEntity } from './entities/category-rule.entity';
import { StatementImportEntity } from './entities/statement-import.entity';
import { StatementImportRowEntity } from './entities/statement-import-row.entity';
import { StatementImportOperationEntity } from './entities/statement-import-operation.entity';
import { ExpenseEntity } from './entities/expense.entity';
import { UserEntity } from './entities/user.entity';
import { AccountDeletionOperationEntity } from './entities/account-deletion-operation.entity';
import { AddAccountDeletionPersistence2000000000000 } from './migrations/2000000000000-add-account-deletion-persistence';
import { SpaceEntity } from './entities/space.entity';
import { SpaceMembershipEntity } from './entities/space-membership.entity';
import { ExpenseActivityEntity } from './entities/expense-activity.entity';
import { SpaceNotificationEntity } from './entities/space-notification.entity';
import { InvitationEntity } from './entities/invitation.entity';
import { InvitationClaimEntity } from './entities/invitation-claim.entity';
import { CreateExpenseTrackerSchema1710000000000 } from './migrations/1710000000000-create-expense-tracker-schema';
import { SupportContainsCategoryRules1720000000000 } from './migrations/1720000000000-support-contains-category-rules';
import { RemoveStatementImportAccountLast41730000000000 } from './migrations/1730000000000-remove-statement-import-account-last4';
import { AddCategoryColor1740000000000 } from './migrations/1740000000000-add-category-color';
import { IntroducePersonalSpaces1750000000000 } from './migrations/1750000000000-introduce-personal-spaces';
import { ScopeCategoryNamesToSpaces1760000000000 } from './migrations/1760000000000-scope-category-names-to-spaces';
import { ScopeCategoryRulesToSpaces1770000000000 } from './migrations/1770000000000-scope-category-rules-to-spaces';
import { ScopeStatementImportDuplicatesToSpaces1780000000000 } from './migrations/1780000000000-scope-statement-import-duplicates-to-spaces';
import { RemoveLegacyFinancialReferenceConstraints1790000000000 } from './migrations/1790000000000-remove-legacy-financial-reference-constraints';
import { RemoveLegacyFinancialProvisioningTriggers1800000000000 } from './migrations/1800000000000-remove-legacy-financial-provisioning-triggers';
import { RemoveLegacyFinancialUserOwnership1810000000000 } from './migrations/1810000000000-remove-legacy-financial-user-ownership';
import { CreateInvitations1820000000000 } from './migrations/1820000000000-create-invitations';
import { CreateTransactionActivity1830000000000 } from './migrations/1830000000000-create-transaction-activity';
import { AddTransactionEditActivity1840000000000 } from './migrations/1840000000000-add-transaction-edit-activity';
import { RetainDeletedTransactions1850000000000 } from './migrations/1850000000000-retain-deleted-transactions';
import { RecordInvitationAcceptance1860000000000 } from './migrations/1860000000000-record-invitation-acceptance';
import { ArchiveSharedSpaces1870000000000 } from './migrations/1870000000000-archive-shared-spaces';
import { EnforceTransactionStatementImportSpace1880000000000 } from './migrations/1880000000000-enforce-transaction-statement-import-space';
import { SanitizeEmailDeliveryFailures1890000000000 } from './migrations/1890000000000-sanitize-email-delivery-failures';
import { RetireEmailInvitations1900000000000 } from './migrations/1900000000000-retire-email-invitations';
import { CreateInviteCodeInvitations1910000000000 } from './migrations/1910000000000-create-invite-code-invitations';
import { CreateInvitationClaims1920000000000 } from './migrations/1920000000000-create-invitation-claims';
import { RecordInviteCodeAcceptance1930000000000 } from './migrations/1930000000000-record-invite-code-acceptance';
import { RemoveSpaceNotificationEmailDelivery1940000000000 } from './migrations/1940000000000-remove-space-notification-email-delivery';
import { ClassifyStatementImports1950000000000 } from './migrations/1950000000000-classify-statement-imports';
import { AdoptExpenseFoundation1960000000000 } from './migrations/1960000000000-adopt-expense-foundation';
import { ExpenseProvenanceAndDeletionReplay1970000000000 } from './migrations/1970000000000-expense-provenance-and-deletion-replay';
import { AddCategoryConfigurationRevisions1980000000000 } from './migrations/1980000000000-add-category-configuration-revisions';
import { AddImportConfirmationEvidence1990000000000 } from './migrations/1990000000000-add-import-confirmation-evidence';

export const DATABASE_MIGRATIONS = [
  CreateExpenseTrackerSchema1710000000000,
  SupportContainsCategoryRules1720000000000,
  RemoveStatementImportAccountLast41730000000000,
  AddCategoryColor1740000000000,
  IntroducePersonalSpaces1750000000000,
  ScopeCategoryNamesToSpaces1760000000000,
  ScopeCategoryRulesToSpaces1770000000000,
  ScopeStatementImportDuplicatesToSpaces1780000000000,
  RemoveLegacyFinancialReferenceConstraints1790000000000,
  RemoveLegacyFinancialProvisioningTriggers1800000000000,
  RemoveLegacyFinancialUserOwnership1810000000000,
  CreateInvitations1820000000000,
  CreateTransactionActivity1830000000000,
  AddTransactionEditActivity1840000000000,
  RetainDeletedTransactions1850000000000,
  RecordInvitationAcceptance1860000000000,
  ArchiveSharedSpaces1870000000000,
  EnforceTransactionStatementImportSpace1880000000000,
  SanitizeEmailDeliveryFailures1890000000000,
  RetireEmailInvitations1900000000000,
  CreateInviteCodeInvitations1910000000000,
  CreateInvitationClaims1920000000000,
  RecordInviteCodeAcceptance1930000000000,
  RemoveSpaceNotificationEmailDelivery1940000000000,
  ClassifyStatementImports1950000000000,
  AdoptExpenseFoundation1960000000000,
  ExpenseProvenanceAndDeletionReplay1970000000000,
  AddCategoryConfigurationRevisions1980000000000,
  AddImportConfirmationEvidence1990000000000,
  AddAccountDeletionPersistence2000000000000,
  ScheduledBudgets2010000000000,
  BudgetWarnings2020000000000,
  StatementCoverage2030000000000,
  MonthlyReviewAcknowledgements2040000000000,
  SpendingHabits2050000000000,
  ExceptionalExpenses2060000000000,
];

export const DATABASE_ENTITIES = [
  UserEntity,
  AccountDeletionOperationEntity,
  CategoryEntity,
  BudgetEntity,
  FinancialAccountEntity,
  AccountImportEntity,
  CoverageConfirmationEntity,
  MonthlyReviewAcknowledgementEntity,
  SpendingHabitEntity,
  SpendingHabitDismissalEntity,
  BudgetScheduleVersionEntity,
  BudgetOccurrenceExceptionEntity,
  StatementImportEntity,
  StatementImportRowEntity,
  StatementImportOperationEntity,
  ExpenseEntity,
  CategoryRuleEntity,
  SpaceEntity,
  SpaceMembershipEntity,
  ExpenseActivityEntity,
  SpaceNotificationEntity,
  InvitationEntity,
  InvitationClaimEntity,
];

export function createTypeOrmOptions(
  config: Pick<AppConfig, 'databaseUrl'>,
): DataSourceOptions {
  return {
    ...createMigrationTypeOrmOptions(requireDatabaseUrl(config.databaseUrl)),
    entities: DATABASE_ENTITIES,
  };
}

export function createMigrationTypeOrmOptions(
  value: string,
): DataSourceOptions {
  return {
    type: 'postgres',
    url: requireDatabaseUrl(value),
    migrations: DATABASE_MIGRATIONS,
    migrationsTableName: 'typeorm_migrations',
    migrationsTransactionMode: 'all',
    migrationsRun: false,
    synchronize: false,
    logging: false,
  };
}
