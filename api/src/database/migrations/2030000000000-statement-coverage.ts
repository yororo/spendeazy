import type { MigrationInterface, QueryRunner } from 'typeorm';

export class StatementCoverage2030000000000 implements MigrationInterface {
  async up(query: QueryRunner) {
    await query.query(`
 CREATE TABLE financial_accounts (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 space_id bigint NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
 provider varchar(100) NOT NULL CHECK (btrim(provider) <> ''),
 statement_type text NOT NULL CHECK (statement_type IN ('credit_card','e_wallet')),
 account_format varchar(100),
 nickname varchar(100),
 last_four varchar(4) CHECK (last_four ~ '^[0-9]{4}$'),
 start_month text NOT NULL CHECK (start_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
 end_month text CHECK (end_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$' AND end_month >= start_month),
 CHECK (last_four IS NOT NULL OR coalesce(btrim(nickname),'') <> ''),
 UNIQUE(space_id,id)
 );
 CREATE TABLE account_imports (
 import_id bigint PRIMARY KEY,
 space_id bigint NOT NULL,
 account_id bigint NOT NULL,
 from_date date,
 to_date date,
 CHECK ((from_date IS NULL AND to_date IS NULL) OR
 (from_date IS NOT NULL AND to_date IS NOT NULL AND from_date <= to_date)),
 FOREIGN KEY(import_id,space_id) REFERENCES statement_imports(id,space_id) ON DELETE CASCADE,
 FOREIGN KEY(space_id,account_id) REFERENCES financial_accounts(space_id,id) ON DELETE CASCADE
 );
 CREATE INDEX ix_account_imports_account ON account_imports(space_id,account_id);
 CREATE TABLE coverage_confirmations (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 space_id bigint NOT NULL,
 account_id bigint NOT NULL,
 from_date date NOT NULL,
 to_date date NOT NULL CHECK (to_date >= from_date),
 reason text NOT NULL CHECK (reason IN ('no_activity','already_recorded','independently_checked')),
 confirmed_at timestamptz NOT NULL DEFAULT now(),
 revoked_at timestamptz,
 FOREIGN KEY(space_id,account_id) REFERENCES financial_accounts(space_id,id) ON DELETE CASCADE
 );
 CREATE INDEX ix_coverage_confirmations_account ON coverage_confirmations(space_id,account_id);
 `);
  }
  async down(query: QueryRunner) {
    await query.query(
      'DROP TABLE coverage_confirmations, account_imports, financial_accounts',
    );
  }
}
