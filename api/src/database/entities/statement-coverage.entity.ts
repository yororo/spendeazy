import {
  Column,
  Entity,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  CreateDateColumn,
} from 'typeorm';

@Entity('financial_accounts')
export class FinancialAccountEntity {
  @PrimaryGeneratedColumn('identity', {
    type: 'bigint',
    generatedIdentity: 'ALWAYS',
  })
  id!: string;
  @Column({ type: 'bigint', name: 'space_id' }) spaceId!: string;
  @Column({ type: 'varchar' }) provider!: string;
  @Column({ type: 'text', name: 'statement_type' }) statementType!:
    'credit_card' | 'e_wallet';
  @Column({ type: 'varchar', name: 'account_format', nullable: true })
  accountFormat!: string | null;
  @Column({ type: 'varchar', nullable: true }) nickname!: string | null;
  @Column({ type: 'varchar', name: 'last_four', nullable: true }) lastFour!:
    string | null;
  @Column({ type: 'text', name: 'start_month' }) startMonth!: string;
  // Both month boundaries are inclusive.
  @Column({ type: 'text', name: 'end_month', nullable: true }) endMonth!:
    string | null;
}

abstract class AccountEvidence {
  @Column({ type: 'bigint', name: 'space_id' }) spaceId!: string;
  @Column({ type: 'bigint', name: 'account_id' }) accountId!: string;
}

@Entity('account_imports')
export class AccountImportEntity extends AccountEvidence {
  @PrimaryColumn({ type: 'bigint', name: 'import_id' }) importId!: string;
  @Column({ type: 'date', name: 'from_date', nullable: true }) fromDate!:
    string | null;
  @Column({ type: 'date', name: 'to_date', nullable: true }) toDate!:
    string | null;
}

@Entity('coverage_confirmations')
export class CoverageConfirmationEntity extends AccountEvidence {
  @PrimaryGeneratedColumn('identity', {
    type: 'bigint',
    generatedIdentity: 'ALWAYS',
  })
  id!: string;
  @Column({ type: 'date', name: 'from_date' }) fromDate!: string;
  @Column({ type: 'date', name: 'to_date' }) toDate!: string;
  @Column({ type: 'text' }) reason!:
    'no_activity' | 'already_recorded' | 'independently_checked';
  @CreateDateColumn({ type: 'timestamptz', name: 'confirmed_at' })
  confirmedAt!: Date;
  @Column({ type: 'timestamptz', name: 'revoked_at', nullable: true })
  revokedAt!: Date | null;
}
