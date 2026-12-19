# Spendeazy API

NestJS REST backend for the native Spendeazy client. Private routes use `/api/v1` and Clerk session tokens (`Authorization: Bearer <token>`); health and documentation routes are public. Commands and paths below are relative to `api/`.

## Setup and run

Follow the shared [local runbook](../docs/testing/LOCAL_TESTING.md) for first-time setup, daily PostgreSQL/API/mobile startup, device connectivity, shutdown and reset. Local development uses the root Compose database and host Nest watch mode. Configuration stays in ignored `api/.env.local`, loaded with Node's built-in environment-file support for API startup, migrations and seeds. Existing shell variables take precedence. Move an existing `api/.env` to `api/.env.local` when upgrading; `.env` is no longer loaded automatically.

API settings:

| Setting | Requirement / meaning |
| --- | --- |
| `DATABASE_URL` | PostgreSQL database; required in production |
| `CLERK_JWT_KEY`, `CLERK_SECRET_KEY` | Clerk PEM public key for token verification and backend secret for authoritative profiles; required in production and ordinary authenticated development |
| `INVITATION_CODE_ENCRYPTION_KEY` | 32-byte hexadecimal key required whenever a database is configured; protects sender-only reversible Invite Code display alongside a separate HMAC lookup value |
| `GCASH_REFERENCE_HASH_KEY` | Separate stable 32-byte hexadecimal key required whenever a database is configured; HMAC-protects persisted GCash references, which are never returned. Retain across deployments for stable duplicate detection |

Keep both encryption/hash keys stable for the database lifetime. `src/config/app-config.ts` validates configuration. For focused bearer-token checks use [Clerk testing](docs/LOCAL_TESTING.md).

Production uses `npm run build`, the compiled migration command and `npm run start:prod`;The local runbook is for dedicated development data.

### Development seed/reset

`npm run db:seed -- --disposable-database spendeazy_disposable_<suffix>` loads deterministic fictional data. To drop and recreate that database before loading it, run `npm run db:recreate-seed -- --disposable-database spendeazy_disposable_<suffix>`. These synthetic fixtures do not populate the real Google identity's Personal Space. For an empty manual database use the runbook's [explicit reset](../docs/testing/LOCAL_TESTING.md#shutdown-and-reset). Both commands require `NODE_ENV` other than production, a loopback PostgreSQL host, and an exact database-name match between `DATABASE_URL` and `--disposable-database`. Recreate is destructive by design; it cannot target a shared, production, or non-disposable database.

## Financial Accounts and Statement Import coverage

Send a `coverage` object when previewing and confirming a new reviewed import.
To link an existing Financial Account, send its `accountId` and set `nickname`,
`lastFour`, and `startMonth` to null. The account must belong to the selected
Space and match the statement provider, type, and format. To create an account,
send a null `accountId`, a confirmed `startMonth` in YYYY-MM format, and a
nickname or the final four digits. Keep full identifiers and statement files on
the device.

Supply both `fromDate` and `toDate` for a known inclusive statement period.
Use two null dates for unavailable periods or partial extraction. For GCash,
use the statement history dates when both coverage dates are known. Confirm
the account choice before previewing so the warning acknowledgement and the
frozen operation UUID bind to the same coverage details. The account and
statement link commit with Expenses and replay with the original result.
Operations already admitted with a payload that omits coverage can still be
retried using that original payload.

Under `/api/v1/users/me/spaces/:spaceId`, `GET /financial-accounts` lists
accounts, linked import IDs, and active manual confirmations. Use PATCH on
`/financial-accounts/:accountId` to update the nickname and inclusive coverage
months. Set the end month to retire an account. `GET /coverage/:month` returns
statement evidence, manual evidence and gaps for a calendar month. Post the
exact gap dates and a reason to `/financial-accounts/:accountId/coverage-confirmations`.
The reasons are `no_activity`, `already_recorded`, and
`independently_checked`. Delete the confirmation by its ID to revoke it.

## OpenAPI contract

Nest controller and DTO metadata and the shared document factory generate the HTTP contract. The committed [canonical YAML](docs/openapi.yaml) and [JSON artifact](docs/openapi.json) come from the same document as runtime `/docs`, `/docs-json`, and `/docs-yaml`.

After changing a route, DTO, or contract annotation, run these commands from `api/`:

```bash
npm run openapi:generate
npm run openapi:check
```

Review both generated diffs, including affected paths and referenced schemas. The check compares both files with deterministic regeneration and fails when either artifact is missing or differs. CI runs the same check. Update affected contract tests and mobile adapters.

## Test

`npm test -- --runInBand` runs unit tests. `npm run test:postgres` runs all required HTTP/PostgreSQL integration suites and fails when any required `TEST_*_DATABASE_URL` is unset or two suites share a database. Use the root [CLI](../scripts/cli/README.md#project-checks) command `node scripts/cli.mjs verify --only api:postgres` to provision one disposable database per suite. The historical ownership migration suite also receives its own empty pre-Space database. Automated suites use Clerk test doubles; [real Clerk testing](docs/LOCAL_TESTING.md) is separate.

The required integration database variables are:

| Suite | Database URL variable |
| --- | --- |
| Spaces | `TEST_SPACES_DATABASE_URL` |
| Category Rules | `TEST_CATEGORY_RULES_DATABASE_URL` |
| Category Colors | `TEST_CATEGORY_COLOR_DATABASE_URL` |
| Category HTTP concurrency | `TEST_SPACE_CATEGORIES_CONCURRENCY_DATABASE_URL` |
| Statement Import rollback/duplicates and GCash reference hashes | `TEST_STATEMENT_IMPORT_ROLLBACK_DATABASE_URL` |
| Statement Import Category concurrency | `TEST_STATEMENT_IMPORT_CATEGORY_CONCURRENCY_DATABASE_URL` |
| Imported Expense/Space provenance | `TEST_EXPENSE_STATEMENT_IMPORT_SPACE_DATABASE_URL` |
| Invitations | `TEST_INVITATIONS_DATABASE_URL` |
| Home Reporting | `TEST_HOME_REPORTING_DATABASE_URL` |
| Historical ownership migration | `TEST_FINANCIAL_OWNERSHIP_MIGRATION_DATABASE_URL` — separate, empty disposable database starting from the pre-Space schema |
