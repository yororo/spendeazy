# API agent guidance

Supplements [root guidance](../AGENTS.md). Paths below are relative to `api/`.

| Change | Read |
| --- | --- |
| Code creation, modification, or review | [Coding standards](docs/CODING_STANDARDS.md) |
| Module placement/dependencies | [Shape](ARCHITECTURE.md#shape), [feature modules](ARCHITECTURE.md#feature-modules), relevant [ADRs](docs/adr/) |
| Authentication, authorization, request-wide behavior | [Request lifecycle](ARCHITECTURE.md#request-lifecycle) |
| Persistence, atomic workflows, schema | [Persistence/transactions](ARCHITECTURE.md#persistence-and-transactions); for schema changes also [database design](docs/DATABASE_DESIGN.md) and `src/database/migrations/` |
| Errors or operational logging | [Errors/contracts](ARCHITECTURE.md#errors-and-contracts), [safe logging policy and implementation](docs/EXCEPTION_LOGGING.md) |
| HTTP contracts | [OpenAPI procedure](README.md#openapi-contract), the [shipped contract](docs/openapi.yaml), applicable [active specs](../openspec/specs/), and affected mobile adapters when they exist |
| Local setup/startup or manual device testing | [Local runbook](../docs/testing/LOCAL_TESTING.md); focused API authentication checks — [Clerk testing](docs/LOCAL_TESTING.md) |

## Validation

For API code changes, run `node scripts/cli.mjs verify --scope api` from the repository root. This covers read-only lint, build, unit tests, OpenAPI checks and HTTP/PostgreSQL integration tests. Docker provisions isolated databases for the integration suites. Report any skipped or failed checks.

For focused iteration from `api/`, substitute the affected file below. Direct integration runs require the relevant test database settings. The standalone `npm run lint` applies fixes.

```bash
npm test -- --runInBand --runTestsByPath src/statement-imports/application/statement-imports.service.spec.ts
npm run test:e2e -- --runInBand --runTestsByPath test/statement-imports.e2e-spec.ts
```

To rerun the integration suites with disposable databases, use `node scripts/cli.mjs verify --only api:postgres` from the repository root.

## OpenAPI contract

After route, DTO or annotation changes, follow the [generation and review procedure](README.md#openapi-contract). Update contract tests and coordinate affected mobile adapters. Keep financial routes Space-scoped and use Expense for saved spending.
