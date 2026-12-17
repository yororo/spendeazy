import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ScheduledBudgets2010000000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE budget_schedule_versions (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        space_id bigint NOT NULL,
        category_id bigint NOT NULL,
        effective_month text NOT NULL CHECK (effective_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
        amount numeric(15,2) NOT NULL CHECK (amount > 0 AND amount <> 'NaN'),
        frequency text NOT NULL,
        months smallint[] NOT NULL,
        FOREIGN KEY (category_id, space_id) REFERENCES categories (id, space_id) ON DELETE CASCADE,
        CHECK (months <@ ARRAY[1,2,3,4,5,6,7,8,9,10,11,12]::smallint[]),
        CHECK (
          (frequency = 'monthly' AND cardinality(months) = 0) OR
          (frequency = 'annual' AND cardinality(months) = 1) OR
          (frequency = 'selected' AND cardinality(months) BETWEEN 2 AND 12)
        )
      );
      CREATE INDEX ix_budget_schedule_effective
        ON budget_schedule_versions (space_id, category_id, effective_month DESC, id DESC);

      CREATE TABLE budget_occurrence_exceptions (
        space_id bigint NOT NULL,
        category_id bigint NOT NULL,
        original_month text NOT NULL CHECK (original_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
        target_month text CHECK (target_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$' AND target_month <> original_month),
        amount_override numeric(15,2) CHECK (amount_override > 0 AND amount_override <> 'NaN'),
        skipped boolean NOT NULL DEFAULT false,
        PRIMARY KEY (space_id, category_id, original_month),
        FOREIGN KEY (category_id, space_id) REFERENCES categories (id, space_id) ON DELETE CASCADE,
        CHECK (skipped = (target_month IS NULL AND amount_override IS NULL))
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP TABLE budget_occurrence_exceptions, budget_schedule_versions',
    );
  }
}
