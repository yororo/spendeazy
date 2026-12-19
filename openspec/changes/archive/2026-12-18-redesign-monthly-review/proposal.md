# Proposal

## Why

A household returning after several weeks can miss a ₱4,500 Food overrun when total spending is ₱4,000 under plan. Home should make the largest problem, the reliability of the records and the household's next decision clear within a five-minute review.

## Implementation handoff

**Design approved (Q139–Q142).** The redesign addresses the discovery objective. Proceed to implementation planning with household usability validation tracked separately.

Start with the [decision register](design.md#decision-register) and the five local specs below. Use the [task list](tasks.md) for sequencing and the [UI acceptance matrix](design.md#ui-fidelity-and-acceptance) for visual comparisons. No chat history is required. Earlier discovery examples yield to the final rules here, including integrated totals, Category-only habits and deferral of suggested allocation amounts.

## What Changes

- Treat the latest approved Manrope HTML prototypes in [docs/home-design](../../../../docs/home-design/README.md) as authoritative for the visual design and interactions of every screen in scope. Acceptance requires matching the approved UI in both themes and verifying its behavior. Earlier mockups and screenshots are secondary.

- Open the latest complete month per Space. Explain results through prioritized findings, transaction evidence, habit progress and an optional review acknowledgement.
- **BREAKING** Replace optional monthly or yearly Category limits with required positive, effective-dated Budgets and scheduled monthly allocations. Preserve individual exceptions and historical results.
- **BREAKING** Distinguish individual Financial Accounts during Statement Import. Track coverage independently of categorization and recalculate affected reviews.
- Add Reports, move Profile into the header and retain the right-hand Add action. Apply the approved shared visual system across the entire app in light and dark modes.
- Preserve Expenses and Statement Import workflows. Limit functional changes there to Financial Account identification, coverage, Exceptional Expenses, post-import assessment and mandatory Category Budgets.

## Capabilities

### New Capabilities

- [monthly-review](specs/monthly-review/spec.md) — Home, findings, investigation, review lifecycle and navigation.
- [statement-coverage](specs/statement-coverage/spec.md) — Financial Accounts, coverage evidence and catch-up.
- [scheduled-budgets](specs/scheduled-budgets/spec.md) — Category planning, effective schedules and exceptions.
- [spending-habits](specs/spending-habits/spec.md) — Category commitments, progress and history.
- [annual-reports](specs/annual-reports/spec.md) — Calendar-year comparisons, Category breakdowns and forecasts.

### Modified Capabilities

None. The OpenSpec inventory is empty.

## Impact

Coordinate the NestJS API, PostgreSQL migrations, generated OpenAPI contracts, mobile adapters and Expo Router screens. Preserve Space boundaries and on-device statement processing. The [design specification](../../../../docs/home-design/README.md) and [allocation decision](../../../../docs/adr/0007-scheduled-budget-allocations.md) define the intended experience. Development and test environments may start clean without a compatibility migration for experimental records. Preserve existing data until a reset of the specific environment is explicitly authorized. Production resets and broader workflow redesign are outside this change.
