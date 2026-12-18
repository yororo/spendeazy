# scheduled-budgets Specification

## Purpose

Keep a single monthly plan while preserving historical allocations and the timing of irregular bills.

## Requirements

### Requirement: Fidelity to approved scheduled budgets prototypes
The mobile UI SHALL follow the latest approved Manrope [Budget scenarios](../../../../../docs/home-design/budget.html) prototypes in both light and dark mode, preserving layout, typography, spacing, colors, component hierarchy and interactions. Necessary native and accessibility adaptations SHALL preserve design intent.

#### Scenario: Review the native experience in both themes
- **WHEN** a user changes a scheduled payment
- **THEN** match the grouping, exception labels, editor controls and affected-month confirmation layout in both themes.

### Requirement: Category setup
Creating a Category SHALL require a positive peso Budget, icon, color, effective month and one amount per occurrence scheduled monthly, annually in one month or in selected months. Setup SHALL offer suggested Categories and activate only selected ones with a positive Budget. Keep Category colors and recognizable icons consistent across journeys.

#### Scenario: Invalid amount
- **WHEN** a User submits zero or creates an imported Category without a Budget
- **THEN** reject the submission without creating a partially configured Category.

### Requirement: Plan totals
Budget SHALL default to the current month unless opened from a dated review. Group regular and scheduled amounts in descending order within each group, collapse upcoming payments outside the total, omit repeated monthly subtitles and identify exceptions with their ordinary amount or original month.

#### Scenario: Annual bill
- **WHEN** ₱24,000 insurance is due in December on top of ₱60,000 monthly
- **THEN** show ₱84,000 planned for December and exclude that insurance from other months.

### Requirement: Effective revisions
Default undated edits to the current month. Users SHALL choose one occurrence or an effective recurring change. Preview affected results before confirmation, retain prior versions and flag materially revised reviews.

#### Scenario: Retroactive change
- **WHEN** a November-only revision raises Food from ₱10,000 to ₱15,000 on ₱14,500 spending
- **THEN** preview a change from ₱4,500 over to ₱500 under and leave December unchanged.

### Requirement: Independent exceptions
Users SHALL be able to adjust, move across years, skip and restore single occurrences. Preview both affected plans and require confirmation of combined allocations.

#### Scenario: Combined payments
- **WHEN** January tuition of ₱30,000 is moved into June with another ₱30,000 due
- **THEN** show ₱60,000 in June and allow either payment to move independently. Restoring January leaves the June occurrence intact.

#### Scenario: Skipped bill
- **WHEN** spending occurs with no remaining allocation
- **THEN** include it in actuals as Unscheduled Spending with no utilization percentage. Offer schedule review without creating a habit from it.

### Requirement: Warning controls
Near-limit warnings SHALL default to 90% per Category, allow adjustment or disabling and group qualifying Categories. Overrun detection SHALL remain enabled. Underuse detection defaults on for monthly and off for annual or selected-month schedules. Users can exempt unpredictable monthly Categories in collapsed advanced settings.

#### Scenario: Exact boundary
- **WHEN** a Category reaches 100%
- **THEN** classify it At Budget Limit. Any positive excess is Over Budget. Overall utilization alone triggers no Category warning.

#### Scenario: Recurring underuse
- **WHEN** an eligible Category stays below 50% for two adjacent complete months with positive allocations
- **THEN** show the period and evidence without prescribing or moving money. Exactly 50%, a gap or an exemption prevents this result.

#### Scenario: Predictable bill and irregular expense
- **WHEN** a member disables near-limit warnings for internet and exempts a monthly medical Budget from underuse
- **THEN** keep overrun checks for both, suppress the selected warnings alone and preserve actual spending in every report.
