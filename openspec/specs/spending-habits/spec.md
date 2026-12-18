# spending-habits Specification

## Purpose

Help members agree on Category spending changes and evaluate progress between monthly visits.

## Requirements

### Requirement: Fidelity to approved spending habits prototypes
The mobile UI SHALL follow the latest approved Manrope [habit management](../../../../../docs/home-design/findings.html?manage#habits) and [progress](../../../../../docs/home-design/findings.html?habit=Food) prototypes in both light and dark mode, preserving layout, typography, spacing, colors, component hierarchy and interactions. Necessary native and accessibility adaptations SHALL preserve design intent.

#### Scenario: Review the native experience in both themes
- **WHEN** a member inspects progress or acts on a suggestion
- **THEN** match the approved tabs, progress visualization and decision sheets in both themes.

### Requirement: Evidence and suggestions
The system SHALL suggest a Category habit for two consecutive complete overruns or three in a fully covered six-month window. Explain the evidence and first identification month. Exclude user-marked Exceptional Expenses from behavior detection while retaining them in financial totals.

#### Scenario: One-off expense
- **WHEN** a large exceptional medical payment produces an overrun
- **THEN** retain the overrun without suggesting a commitment from that expense.

#### Scenario: Dismissal
- **WHEN** a member declines a suggestion
- **THEN** keep its finding, suppress the suggestion for one complete month and reconsider only if evidence persists.

### Requirement: Space commitments
Either member SHALL be able to accept a suggestion or initiate a commitment from a finding after seeing the evidence, applicable Budget and evaluation rule. Allow one ongoing commitment per Space and Category with no additional target or daily check-in.

#### Scenario: Concurrent acceptance
- **WHEN** both members accept the same suggestion
- **THEN** show one shared commitment using the latest complete month at acceptance as its baseline. Personal commitments remain private.

### Requirement: Progress and resolution
Evaluate ongoing commitments automatically on relevant complete months. The system SHALL compare with baseline and the adjacent complete predecessor when available, normally resolving after one subsequent complete month within its applicable positive allocation. A missing, partial, skipped or unscheduled month cannot establish success.

#### Scenario: Mixed progress
- **WHEN** Food falls from ₱17,000 in September to ₱12,000 in October then rises to ₱14,500 in November against ₱10,000
- **THEN** show ₱2,500 less since September and ₱2,500 more since October, with the commitment ongoing.

#### Scenario: Recalibration
- **WHEN** an allocation increase alone brings spending within budget
- **THEN** label recalibration and continue monitoring. After another complete month within the revised plan close as Budget adjusted without claiming reduced spending.

### Requirement: Management and history
Home SHALL prioritize worsening commitments, meaningful improvements and significant suggestions. Provide Ongoing, Suggested and History views with monthly progress, a baseline and applicable limits. Preserve Resolved, Budget adjusted and Discontinued outcomes separately from Dismissed suggestions.

#### Scenario: Discontinue
- **WHEN** a member confirms stopping a shared habit
- **THEN** end it for both members while retaining baseline, progress and end date. A recurring pattern can prompt a new suggestion without reopening history automatically.

### Requirement: Intentional commitments
The system SHALL distinguish automatic suggestions from accepted commitments. Allow acceptance through a confirmation sheet or initiation from an existing Category finding. Unscheduled Spending permits deliberate initiation from a finding but never triggers an automatic suggestion on its own. Do not create commitments automatically or offer unrelated custom habits or personalized descriptions.

#### Scenario: Rising within plan
- **WHEN** spending rises over four complete months while remaining within plan
- **THEN** surface the trend as Attention. A trend alone MUST NOT generate an automatic habit suggestion. The prototype’s in-plan suggestion examples illustrate layout only. A member can choose to initiate a Category commitment from the finding.

#### Scenario: Accept or dismiss
- **WHEN** a member inspects a suggestion
- **THEN** show its first identification month, reason, spending, allocation and next automatic assessment. Offer acceptance or dismissal. Dismissal leaves the evidence available.

### Requirement: Dated progress and history
Home SHALL show at most three habits in priority order with access to all. Pair trend charts with peso changes and periods. Distinguish improving, unchanged, worsening, awaiting assessment and recalibrated progress from lifecycle states.

#### Scenario: Before evaluation
- **WHEN** no qualifying month after acceptance is complete
- **THEN** show awaiting assessment, retaining the original baseline and avoiding conclusions from missing data.

#### Scenario: Management
- **WHEN** a member opens Spending Habits
- **THEN** show Ongoing, Suggested and History tabs, baseline and monthly allocation markers, briefly acknowledge resolutions on Home, and keep dismissed suggestions separate from previously accepted commitments. Stopping a shared commitment requires confirmation of its effect on both members.
