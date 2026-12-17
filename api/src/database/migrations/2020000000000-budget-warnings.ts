import type { MigrationInterface, QueryRunner } from 'typeorm';
export class BudgetWarnings2020000000000 implements MigrationInterface {
  async up(query: QueryRunner) {
    await query.query(`ALTER TABLE budget_schedule_versions
 ADD COLUMN warning_percent smallint NOT NULL DEFAULT 90 CHECK (warning_percent BETWEEN 1 AND 99),
 ADD COLUMN near_limit_enabled boolean NOT NULL DEFAULT true,
 ADD COLUMN underuse_enabled boolean NOT NULL DEFAULT true`);
    await query.query(
      "UPDATE budget_schedule_versions SET underuse_enabled = false WHERE frequency <> 'monthly'",
    );
  }
  async down(query: QueryRunner) {
    await query.query(`ALTER TABLE budget_schedule_versions DROP COLUMN warning_percent,
 DROP COLUMN near_limit_enabled, DROP COLUMN underuse_enabled`);
  }
}
