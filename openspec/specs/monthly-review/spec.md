# monthly-review Specification

## Purpose

Help households returning after weeks away find reliable results and understand what drove spending.

## Requirements

### Requirement: Fidelity to approved monthly review prototypes
The mobile UI SHALL follow the latest approved Manrope [Home](../../../../../docs/home-design/manrope.html), [Findings](../../../../../docs/home-design/findings.html) and [Category investigation](../../../../../docs/home-design/findings.html?category=Food) prototypes in both light and dark mode, preserving layout, typography, spacing, colors, component hierarchy and interactions. Necessary native and accessibility adaptations SHALL preserve design intent.

#### Scenario: Review the native experience in both themes
- **WHEN** a user opens any of the six Home states and follows an available finding
- **THEN** preserve the approved information hierarchy, chart emphasis, row expansion and return behavior in both themes.

#### Scenario: Verify visual acceptance across the redesign
- **WHEN** any in-scope UI task is considered for completion
- **THEN** compare native screenshots with the corresponding approved HTML states in both themes, verify interactions and document material deviations with evidence and rationale for review before acceptance. Earlier mockups do not override approved HTML.

### Requirement: Space and month context
Home SHALL default to the latest Complete Month in the selected Space, keep both selectors visible and separate Personal and Shared data.

#### Scenario: Later gap
- **WHEN** January is complete and February is missing a statement
- **THEN** show January, identify February with an import action and offer a month picker with coverage states, latest complete and current shortcuts.

#### Scenario: Access boundary
- **WHEN** a User requests another Space without membership
- **THEN** deny access without displaying or retaining its review data.

### Requirement: Assessment hierarchy
For complete results Home SHALL present a neutral summary, utilization ring, total and critical counts, up to three prioritized habits, overruns ranked by peso excess, opportunities, reports and optional acknowledgement. Hide empty groups.

#### Scenario: Offset overrun
- **WHEN** Food is ₱4,500 over with ₱56,000 spent against ₱60,000
- **THEN** lead with the Category problem and state ₱4,000 under overall without implying available cash.

#### Scenario: Total exceeded
- **WHEN** total spending exceeds plan
- **THEN** lead with total excess and show the affected count and largest Category excess.

#### Scenario: Healthy run
- **WHEN** all Categories stay within plan for consecutive complete months
- **THEN** show the financial facts and verified streak, interrupting it at gaps.

### Requirement: Financial Findings
Using deterministic rules and factual templates, the system SHALL group evidence and suggestions under their underlying finding, classify overruns as Critical, warnings as Attention and persistent underuse as Opportunity. Show all groups initially with filters, expandable evidence and one relevant action per row.

#### Scenario: Inspect findings
- **WHEN** four of fifteen findings are critical
- **THEN** the Critical filter returns four, All restores fifteen and returning from investigation retains month, filter and expanded rows.

#### Scenario: Rising spending
- **WHEN** spending increases over four adjacent complete months
- **THEN** show the change and period without inferring a cause.

### Requirement: Category investigation
Users SHALL be able to inspect any Category, including healthy ones, from relevant reviews, Reports or Budget. Show actuals, applicable allocation, variance, utilization, largest purchases first, comparable changes, history and related commitments. Default history to six months. Allow twelve months and year to date.

#### Scenario: Diagnose a change
- **WHEN** October has 24 purchases totaling ₱12,000 and November has 25 totaling ₱14,500
- **THEN** show averages of ₱500 and ₱580 and identify increases in both measures.

#### Scenario: Gap
- **WHEN** October is incomplete
- **THEN** omit the November comparison to October and show gaps in six-month, twelve-month and year-to-date charts with historical limits and contrasting excess segments.

### Requirement: Review acknowledgement
Either member SHALL be able to acknowledge only a Complete Month without acting on findings. Acknowledgement never establishes coverage. Material changes SHALL preserve prior acknowledgement, flag Updated and explain the difference.

#### Scenario: Late import
- **WHEN** Food rises ₱4,000 after acknowledgement
- **THEN** show the change and offer another review without removing prior findings solely because they were reviewed.

### Requirement: Mobile navigation
The application SHALL use the shared Manrope design system across all screens, including existing flows. Use Medium and Semibold weights, aligned numeric styles, teal controls, light and near-black themes, and text alongside status colors. The main navigation SHALL provide Home, Expenses, Budget and Reports tabs with a detached right-side Add action.

#### Scenario: Add and manage
- **WHEN** a User opens Add
- **THEN** offer manual entry and Statement Import, preserving recovery for interrupted imports and header access to Profile and Settings.

### Requirement: Adaptive monthly review
Home SHALL use a single vertical flow. Keep total spending, allocation, peso variance and the most consequential result together. Omit empty groups and zero finding counts. Keep reports reachable. Never describe historical unused allocation as spendable cash or infer affordability.

#### Scenario: Returning after review
- **WHEN** a member returns to an acknowledged month without changes
- **THEN** preserve the financial facts and section positions, emphasize ongoing commitments with their dates, keep current progress distinct from historical results and retain resolved history.

#### Scenario: First reliable review
- **WHEN** only one month is complete
- **THEN** compare spending with that month's plan, explain which comparisons need more history and offer earlier imports as optional.

#### Scenario: No concerns
- **WHEN** all Categories are within plan with no warnings
- **THEN** give brief reassurance and recognize progress. Record completion remains an accomplishment even in months with overruns.

### Requirement: Actionable explanations
The system SHALL keep simultaneous critical findings, warnings and opportunities accessible without double counting related evidence. It SHALL display supported amounts, periods and neutral wording without assigning blame or requiring action.

#### Scenario: Multiple signals
- **WHEN** an overrun recurs and has a related suggestion, several other Categories approach their limits and another allocation remains underused
- **THEN** count the recurring issue once, group near-limit Categories into one expandable warning and show underuse with its period. Omit suggested amounts, aggregate reductions and automatic redistribution.

#### Scenario: Persistent overrun
- **WHEN** the user investigates repeated excess
- **THEN** offer working on spending and reviewing the allocation as alternatives, with editing in Budget. Keep the finding's single primary action focused on investigation.

#### Scenario: Attribution limits
- **WHEN** purchase counts and averages change
- **THEN** explain only supported changes, separate allocation changes from actual spending changes and avoid merchant rankings, behavioral attribution and prescribed purchase limits.

### Requirement: Exceptional Expenses
A member SHALL be able to mark an Expense as exceptional. Only explicit user action sets the flag. Retain it in spending, variance, history and diagnosis while excluding it from spending pattern detection.

#### Scenario: Mark a large medical bill
- **WHEN** the only reason for a second consecutive overrun is marked exceptional
- **THEN** retain the overrun, identify the exceptional contribution and reassess habit eligibility without that amount. Do not exclude the Expense from reports.

#### Scenario: Existing screens receive the shared visual system
- **WHEN** a User moves between redesigned journeys and existing screens in either theme
- **THEN** apply consistent typography, spacing, Category icons and colors, cards, controls, bottom sheets, navigation, charts and interaction patterns wherever applicable. Preserve existing task flows outside the agreed functional changes.
