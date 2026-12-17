# Monthly review integrated validation

Task 6.1 was run on Windows on December 17, 2026 (Asia/Manila).

## API

| Check | Result |
| --- | --- |
| `npm run build` | Passed. |
| `node scripts/cli.mjs verify --only api:lint` | Passed after formatting the coverage enum assertion in the OpenAPI contract test. |
| `npm test -- --runInBand` | Passed. 62 suites, 365 tests. |
| `npm run test:e2e -- --runInBand --testPathIgnorePatterns=postgres` | Passed. 8 suites, 65 tests. |
| `node scripts/cli.mjs verify --only api:postgres` | Passed on a fresh rerun. 20 suites, 161 tests, with ten unique databases in a disposable PostgreSQL 16 container. The initial concurrent run hit the Home reporting suite’s five-second setup timeout. |
| `npm run openapi:check` | Passed. The checked-in JSON and YAML match regeneration. |

## Mobile app

| Check | Result |
| --- | --- |
| `npm run lint` | Passed with three `react-hooks/exhaustive-deps` warnings for refresh dependencies in Financial Accounts, Statement Coverage and the focused review hook. |
| `npm run typecheck` | Passed. |
| `npm test` | Passed. 324 tests. |
| `npm run statement-import:test` | Passed. 7 parser and native-file adapter tests. |

A fresh Pixel 10 Android emulator session launched the installed development build against Metro through `adb reverse`. The normal Expo Router entry rendered the dark sign-in screen after a slow startup. Local screenshot evidence is in `.local/monthly-review/smoke-current.png`. Authenticated navigation and iOS were unverified in this smoke run.

See [native comparisons](native-comparisons.md) for the earlier Android interactions, light and dark comparisons, and scope of fixture-based checks.
