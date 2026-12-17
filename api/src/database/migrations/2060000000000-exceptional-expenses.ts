import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ExceptionalExpenses2060000000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE expenses ADD COLUMN exceptional boolean NOT NULL DEFAULT false',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE expenses DROP COLUMN exceptional');
  }
}
