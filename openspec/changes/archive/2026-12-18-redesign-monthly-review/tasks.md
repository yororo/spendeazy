# Tasks

Read the [decision register](design.md#decision-register) before work. Task numbers there connect discovery decisions, superseded ideas and deferrals to these steps. Check the five linked specs in [the proposal](proposal.md) for acceptance scenarios.

**UI completion rule** — For every UI task below, follow the linked approved HTML and the [visual acceptance process](design.md#ui-fidelity-and-acceptance). Before checking the task off, record native screenshot comparisons in both themes, verify the corresponding interactions and submit material deviations for review. Use sanitized data. A passing functional test alone is insufficient.

## 1. Scheduled Budgets

- [x] 1.1 Build TypeORM schedule versions and occurrence exceptions for a clean development or test database. Verify fresh schema creation and sanitized fixtures without legacy backfills or changes to existing databases.
- [x] 1.2 Implement exact monthly allocation and preview calculations. Unit-test combined payments, cross-year moves, skips, restoration and effective-date revisions against ADR 0007.
- [x] 1.3 Add atomic Category setup and Space-scoped revision endpoints. Verify positive amounts, stale preview conflicts, archived Space restrictions and authorization in HTTP and PostgreSQL tests.
- [x] 1.4 Regenerate and check OpenAPI, update Budget adapters and document clean setup, environment-specific reset authorization and rollback. Verify mobile fixtures distinguish skipped, unscheduled and unconfigured cases.

- [x] 1.5 Implement per-Category thresholds, warning toggles and underuse exemptions. Test 90%, 100%, a cent over, exactly 50% and a skipped month. Verify annual and selected-month defaults and retained critical warnings.

## 2. Financial Accounts and coverage

- [x] 2.1 Add individual account identities, active periods, account-to-import links and revocable evidence. Test two same-provider cards and cross-Space access denial.
- [x] 2.2 Implement coverage interval merging and all four month states. Test overlap, month boundaries, missing metadata, no activity, cash and revocation.
- [x] 2.3 Extend import confirmation and Settings contracts. Verify retries do not duplicate Expenses or coverage and a failed confirmation rolls back both. Update OpenAPI and import documentation.
- [x] 2.4 Update on-device review and adapters for matching, exclusions and Category enforcement. Test ambiguous cards, recovery and absence of raw statements and passwords in requests. Reference — [Account matching](../../../../docs/home-design/coverage.html#account).

- [x] 2.5 Build [suggested Category setup](../../../../docs/home-design/budget.html) and the [import review entry](../../../../docs/home-design/coverage.html#account) to the same funded Category form. Test no prefilled fictitious amounts, invalid zero, optional suggestions and successful return to import.

## 3. Review and habits

- [x] 3.1 Build the monthly reporting calculation with matched dates, exact peso variance, grouped findings and exceptional flags. Test threshold boundaries, underuse exemptions and the offset Food overrun.
- [x] 3.2 Persist review snapshots and compute material differences. Test late imports, corrections, coverage changes, historical revisions and duplicate acknowledgements.
- [x] 3.3 Implement suggestion eligibility, dismissal, acceptance, termination and history. Test one ongoing habit per Space and Category under concurrent acceptance and a one-complete-month suppression period.
- [x] 3.4 Evaluate habit progress against baseline and adjacent complete months. Test gaps, one-month resolution, recurrence and recalibration with rising actual spending.
- [x] 3.5 Publish review, investigation and habit DTOs through the generated OpenAPI contract. Document examples and verify adapter tests for partial, complete, updated and access-denied responses.

- [x] 3.6 Expose explicit exceptional marking through Expense mutation, mobile adapter and generated contracts. Verify Space authorization and recalculate a two-month habit candidate without changing recorded totals. Document the distinction from an excluded transaction.
- [x] 3.7 Implement deterministic assessment ordering and explanations. Test overlapping signals, grouped near limits, exceptional spikes, unscheduled bills and absent comparison months. Assert no unsupported attribution or suggested amount.

## 4. Mobile review journeys

- [x] 4.1 Establish the app-wide visual system with Manrope and numeric styles, theme and status colors, Category icons, spacing, cards, controls, sheets, navigation, charts and interaction patterns. Check existing screens for clipping without redesigning their workflows. Verify contrast, labels, scalable type and right-side Add recovery in both themes. Reference — [Home and theme gallery](../../../../docs/home-design/manrope.html).
- [x] 4.2 Wire Expo Router tabs, header Profile and Space switching. Verify navigation tests clear stale Space data and preserve report context. Reference — [Navigation](../../../../docs/home-design/manrope.html#baseline) and [Reports](../../../../docs/home-design/budget.html?reports).
- [x] 4.3 Build Category setup, Budget scheduling, exceptions and confirmation screens. Test a November-only revision, combined tuition and restore flows against the prototypes. Reference — [Budget and all editor scenarios](../../../../docs/home-design/budget.html).
- [x] 4.4 Build account Settings, month picker, coverage details and import feedback. Test reason-required confirmation, revocation, catch-up ordering and no-op feedback. Reference — [Coverage scenarios](../../../../docs/home-design/coverage.html), [account matching](../../../../docs/home-design/coverage.html#account) and [updated review](../../../../docs/home-design/coverage.html#updated).
- [x] 4.5 Implement the six Home states, findings filters and investigation views. Verify the 15-to-4 filter, transaction drill-down, history windows and return position. Reference — [All six Home states](../../../../docs/home-design/manrope.html), [Findings](../../../../docs/home-design/findings.html), [Food](../../../../docs/home-design/findings.html?category=Food) and [Entertainment](../../../../docs/home-design/findings.html?category=Entertainment).
- [x] 4.6 Implement habit management and review acknowledgement. Test all lifecycle actions, shared confirmation and the three-habit priority limit. Update mobile journey documentation with the supported flows. Reference — [Habit management](../../../../docs/home-design/findings.html?manage#habits), [progress](../../../../docs/home-design/findings.html?habit=Food) and [reviewed Home](../../../../docs/home-design/manrope.html#reviewed).

- [x] 4.7 Connect [Category investigation](../../../../docs/home-design/findings.html?category=Food) to exceptional marking, spending commitments and [Budget review](../../../../docs/home-design/budget.html?category=Food). Verify the largest purchases appear first, six months is the default and marking a purchase changes evidence without hiding it.
- [x] 4.8 Test the [coverage picker](../../../../docs/home-design/coverage.html#picker) and [Home states](../../../../docs/home-design/manrope.html) across first completion, missing older months and updated reviews. Verify setup guidance, first-month comparisons against the plan only, no forced backlog sequence and no acknowledgement on partial months. Verify the three predefined confirmation reasons, badge access and current-month shortcut.
- [x] 4.9 Verify [habit sheets and history](../../../../docs/home-design/findings.html?manage#habits) with an in-plan rising trend, a user-initiated commitment, an unchanged month, a skipped occurrence and a returning pattern. Assert dated progress, confirmation before stopping, fresh acceptance for recurrence and no custom description field.

- [x] 4.10 Apply the shared system to all remaining mobile screens. Inventory routes and record light and dark comparisons against the [approved components](../../../../docs/home-design/manrope.html) and [coverage references](../../../../docs/home-design/coverage.html). Regression-test Expenses and Statement Import, including recovery, against the five integration boundaries in [Q140](design.md#decision-boundaries). Document any material deviations.

## 5. Annual reporting

- [x] 5.1 Aggregate complete months and full-year forecasts using the monthly calculation. Verify ten-month totals, historical allocations and January continuity. Regenerate OpenAPI and check mobile response fixtures.
- [x] 5.2 Implement Spending, Categories and Forecast. Test four sort orders, gap labels, horizontal bars, year selection and nested return navigation at narrow widths. Document the two reporting entry points. Reference — [Spending](../../../../docs/home-design/budget.html?reports), [Categories](../../../../docs/home-design/budget.html?categories) and [Forecast via Budget](../../../../docs/home-design/budget.html).

- [x] 5.3 Reconcile [Categories](../../../../docs/home-design/budget.html?categories) with [Spending](../../../../docs/home-design/budget.html?reports) over identical complete months. Verify the Budget tab opens planning, its shortcut opens Forecast and Reports opens Spending. Test year and Category retention across modes and restoration of filters and scroll after nested navigation.

## 6. Integrated validation

- [x] 6.1 Run the API build, read-only lint, unit, HTTP and isolated PostgreSQL suites plus npm run openapi:check. Run the mobile project's documented checks and native smoke tests. Record results by project.
- [x] 6.2 Exercise a two-member catch-up through investigation, review, revision and re-review using sanitized fixtures. Verify Personal Space isolation and no writes in archived Spaces. Reference — [Coverage](../../../../docs/home-design/coverage.html), [Findings](../../../../docs/home-design/findings.html), [Budget](../../../../docs/home-design/budget.html) and [reviewed Home](../../../../docs/home-design/manrope.html#reviewed).
- [x] 6.3 Rehearse clean setup and rollback with disposable fixtures. Verify existing databases remain untouched and the runbook requires separate explicit authorization for a specific development or test reset. Exclude production.
- [x] 6.4 Validate the approved design through the discovery walkthrough independently with both members. Record ten-second recognition, review time against five minutes and separate import timing. Document unmeasured outcomes explicitly. Reference — [Home](../../../../docs/home-design/manrope.html) and [review journey](../../../../docs/home-design/README.md).

### Validation evidence

- [Native comparisons and report navigation](native-comparisons.md)
- [API and mobile check results](validation.md)
- [Two-member catch-up integration test](../../../../api/test/home-reporting-http-postgres.e2e-spec.ts) — All 15 Home reporting HTTP tests passed on disposable PostgreSQL 16. The catch-up covers a gap, ranked purchases, acknowledgement, a historical Budget revision, stale review rejection and re-review by the other member. It also checks Personal Space isolation and rejects writes to an archived Space.
- [Disposable setup and rollback](setup-rollback-rehearsal.md)
- [Independent walkthrough and participant scorecard](discovery-walkthrough.md)
