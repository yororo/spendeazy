# Clean setup and rollback rehearsal

Task 6.3 was rehearsed on December 17, 2026 against PostgreSQL 16 in one temporary Docker container. The database directory was held in memory and PostgreSQL was exposed only on a randomly assigned loopback port. Both database names used the disposable prefix. The container was removed after the checks.

- Prepared a prior-schema fixture using the 30 migrations through account deletion persistence, then inserted a marker row. Confirmed the prior migration count and marker before switching.
- Ran `npm run migration:run` against a separate, empty database. PostgreSQL committed all 36 migrations.
- Ran `npm run db:seed -- --disposable-database spendeazy_disposable_task63_current`. It created one user, 15 Categories, 15 Budgets, four Category Rules, one statement import and four Expenses. A direct query confirmed Scheduled Budget rows.
- Restored the prior fixture connection. It still had 30 migrations and the original marker row, and its schema had no Scheduled Budget table. The rehearsal exercised the database switch without restarting the prior API and mobile builds.
- All connections were to the two disposable fixtures. No configured development, test or production database was contacted or reset.

The local runbook requires explicit authorization naming the environment and database before each reset, including use of `db:recreate-seed`. Approval applies only to the named target. Production is outside the procedure.
