import type { MigrationInterface, QueryRunner } from 'typeorm';

export class MonthlyReviewAcknowledgements2040000000000 implements MigrationInterface {
  async up(query: QueryRunner): Promise<void> {
    await query.query(`
      CREATE TABLE monthly_review_acknowledgements (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        space_id bigint NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
        month text NOT NULL CHECK (month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
        actor_user_id bigint REFERENCES users(id) ON DELETE SET NULL,
        acknowledged_at timestamptz NOT NULL DEFAULT now(),
        snapshot jsonb NOT NULL
      );
      CREATE INDEX ix_monthly_review_acknowledgements_latest
        ON monthly_review_acknowledgements(space_id, month, id DESC);
    `);
  }

  async down(query: QueryRunner): Promise<void> {
    await query.query('DROP TABLE monthly_review_acknowledgements');
  }
}
