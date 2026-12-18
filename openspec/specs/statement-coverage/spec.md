# statement-coverage Specification

## Purpose

Establish which calendar months a household can trust across its individual cards and wallets.

## Requirements

### Requirement: Fidelity to approved statement coverage prototypes
The mobile UI SHALL follow the latest approved Manrope [coverage scenarios](../../../../../docs/home-design/coverage.html) prototypes in both light and dark mode, preserving layout, typography, spacing, colors, component hierarchy and interactions. Necessary native and accessibility adaptations SHALL preserve design intent.

#### Scenario: Review the native experience in both themes
- **WHEN** a user selects an incomplete month and inspects a coverage gap
- **THEN** match the picker, status labels, account rows, confirmation sheet and import feedback for the corresponding state in both themes.

### Requirement: Financial Account identity
Statement Import SHALL match or create a Space-owned Financial Account using reliable evidence, masked identifiers or a nickname and a confirmed coverage start month. Settings SHALL support renaming, start corrections, coverage inspection, linked imports and retirement.

#### Scenario: Ambiguous match
- **WHEN** two cards share a provider and format
- **THEN** require an account choice before attributing coverage. Default a new account to its earliest imported period and exclude months outside its active interval.

### Requirement: Period evidence
A finished month SHALL require full coverage across every Expected Source. Classify known gaps as Incomplete, insufficient evidence as Unconfirmed and the current month as In progress. Cash counts toward spending without requiring a statement.

#### Scenario: Crossing months
- **WHEN** a statement spans January 15 to February 14
- **THEN** apply expenses by transaction date and coverage to both months, merging overlaps without assuming either month is complete.

#### Scenario: No usable evidence
- **WHEN** all transactions are categorized but expected coverage is unknown
- **THEN** show setup and import guidance without declaring completion.

### Requirement: Manual confirmation
Either member SHALL be able to confirm one account gap with a required reason and revoke that confirmation. Offer no activity, all transactions already recorded, or independently checked coverage when verification is unavailable. Require no written explanation. Distinguish manual and statement evidence without attributing missing imports to a spouse.

#### Scenario: No activity
- **WHEN** a member confirms no activity for November 16–30 on the last missing card
- **THEN** mark November complete without changing recorded totals. Revocation reopens the gap unless later evidence covers it.

### Requirement: Partial reviews
Partial months SHALL show available records, allocations and established overruns while withholding final assessments, favorable conclusions, recommendations and habit evaluation.

#### Scenario: Partial overrun
- **WHEN** recorded Food spending already exceeds its allocation
- **THEN** show the excess, label totals partial and offer import and record inspection.

### Requirement: Catch-up results
Statement processing SHALL remain on device. Users SHALL be able to inspect classifications, resolve uncertain transactions and exclude records before commitment. Each included Expense MUST have a Category. Reassess every affected month after confirmation.

#### Scenario: Multiple completions
- **WHEN** a statement finishes October and November
- **THEN** show both results with overruns and habit changes, default to November and allow independent October review. Older gaps remain visible in Reports and the picker.

#### Scenario: No completion
- **WHEN** an import adds records without completing a month
- **THEN** give brief feedback with remaining gaps unless a reviewed result materially changed. A no-op receives only brief confirmation.

### Requirement: Coverage navigation and trust
Home SHALL show affected months without account details or attribution. Provide previous and next month controls, a bottom sheet with year navigation, accessible coverage labels and direct current and latest-complete shortcuts. Opening the coverage badge SHALL reveal covered accounts, dates, gaps and import access.

#### Scenario: A later gap
- **WHEN** January is complete, February lacks one card statement and March is in progress
- **THEN** keep January selected, flag February with an import route and show the current-month shortcut when records exist. A missing older month remains in the picker and annual coverage without a repeated interruption.

#### Scenario: Confirmation integrity
- **WHEN** a member confirms or revokes a gap
- **THEN** change only the selected account period, preserve recorded totals and evidence from other sources, and recalculate completeness independently of review status.

### Requirement: Import results
After each import the system SHALL reassess all affected calendar months and explain supported changes to totals, overruns and commitments. Keep correction, exclusion and classification review in import, with no categorization queue on Home.

#### Scenario: A single completion
- **WHEN** one month becomes complete
- **THEN** present its complete summary immediately including Category and overall excesses and evaluated habits.

#### Scenario: Revised history
- **WHEN** a later import materially changes an acknowledged review
- **THEN** show the changed findings and a direct route to review them again. Preserve the old acknowledgement.

### Requirement: Preserve established workflows
The application SHALL retain existing Expenses and Statement Import workflows while adopting the shared visual system. Functional changes in these flows SHALL be limited to Financial Account identification, statement coverage, Exceptional Expenses, post-import assessments and mandatory positive Category Budgets.

#### Scenario: Continue an ordinary import
- **WHEN** a member selects a statement for a known account and reviews its transactions
- **THEN** retain the established review, correction, exclusion and confirmation sequence, preserve interrupted-import recovery and show appropriate coverage and assessment feedback afterwards.
