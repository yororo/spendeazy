import type { MigrationInterface, QueryRunner } from 'typeorm';

export class SpendingHabits2050000000000 implements MigrationInterface {
  async up(query: QueryRunner): Promise<void> {
    await query.query(`
      CREATE TABLE spending_habits (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        space_id bigint NOT NULL,
        category_id bigint NOT NULL,
        baseline jsonb NOT NULL,
        source_month text NOT NULL,
        origin text NOT NULL CHECK (origin IN ('suggestion', 'finding')),
        started_at timestamptz NOT NULL,
        ended_at timestamptz,
        ended_month text,
        ended_progress jsonb,
        outcome text CHECK (outcome IN ('discontinued', 'resolved', 'budget_adjusted')),
        CHECK ((ended_at IS NULL) = (outcome IS NULL)),
        CHECK ((ended_month IS NULL) = (outcome IS NULL)),
        FOREIGN KEY (category_id, space_id) REFERENCES categories(id, space_id) ON DELETE CASCADE
      );
      CREATE UNIQUE INDEX uq_spending_habits_ongoing
        ON spending_habits(space_id, category_id) WHERE outcome IS NULL;
      CREATE INDEX ix_spending_habits_space ON spending_habits(space_id, id DESC);
      CREATE TABLE spending_habit_dismissals (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        space_id bigint NOT NULL,
        category_id bigint NOT NULL,
        suggestion jsonb NOT NULL,
        through_month text NOT NULL,
        dismissed_at timestamptz NOT NULL,
        FOREIGN KEY (category_id, space_id) REFERENCES categories(id, space_id) ON DELETE CASCADE
      );
      CREATE INDEX ix_spending_habit_dismissals_space
        ON spending_habit_dismissals(space_id, id DESC);
    `);
  }

  async down(query: QueryRunner): Promise<void> {
    await query.query('DROP TABLE spending_habit_dismissals, spending_habits');
  }
}
