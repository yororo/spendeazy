# annual-reports Specification

## Purpose

Compare actuals with applicable plans across a calendar year and inspect individual Categories.

## Requirements

### Requirement: Fidelity to approved annual reports prototypes
The mobile UI SHALL follow the latest approved Manrope [Spending and Forecast](../../../../../docs/home-design/budget.html?reports) and [Categories](../../../../../docs/home-design/budget.html?categories) prototypes in both light and dark mode, preserving layout, typography, spacing, colors, component hierarchy and interactions. Necessary native and accessibility adaptations SHALL preserve design intent.

#### Scenario: Review the native experience in both themes
- **WHEN** a member switches report views and investigates a month
- **THEN** match the approved segmented navigation, chart markers, table alignment and return context in both themes.

### Requirement: Matched coverage
Reports SHALL default to the current calendar year with year navigation. Spending and Categories SHALL compare only the same complete months for both actuals and plans, label coverage and gaps, and support individual Categories.

#### Scenario: Incomplete year
- **WHEN** May is missing and December is in progress
- **THEN** compare ten complete months, identify both exclusions and show no invented zero spending.

#### Scenario: Year boundary
- **WHEN** January follows a complete December
- **THEN** start a new annual report while preserving December comparisons and ongoing commitments.

### Requirement: Breakdown and investigation
Categories SHALL show aligned actuals, allocations and variance without horizontal scrolling. Sort by highest spending by default, with largest overrun, largest unused allocation and alphabetical options.

#### Scenario: Return from investigation
- **WHEN** a member selects Food and then a month
- **THEN** open the Category comparison and historical review, restoring the selected year, Category, sorting and scroll position on return.

### Requirement: Shared forecast
Reports and Budget SHALL share Spending, Categories and Forecast views with horizontal monthly bars, allocation markers and distinct excess segments. The Budget tab opens monthly planning. Its annual shortcut opens Forecast. The Reports tab opens Spending.

#### Scenario: Change perspective
- **WHEN** a member switches from Spending to Forecast
- **THEN** retain the selected year and Category and show all twelve months of planned allocations including future payments.

#### Scenario: Same scope across Reports
- **WHEN** ten complete months total ₱644,300 against ₱657,500 and Food totals ₱113,300 against ₱97,500
- **THEN** the Category rows reconcile to both totals and show Food ₱15,800 over while the household is ₱13,200 under. Keep missing months distinct from zero and omit year-over-year comparisons.
