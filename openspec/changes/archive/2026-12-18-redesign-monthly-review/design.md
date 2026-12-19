# Design

## Context

See [proposal](proposal.md) and [approved review flows](../../../../docs/home-design/README.md). The TypeORM Budget entity has a unique Category index and monthly or yearly period. The mobile Home contract accepts nullable Budgets and reports annual limits separately. The current provider and statement format cannot distinguish two cards reliably. These assumptions conflict with historical monthly assessments.

## Goals / Non-Goals

See the [decision register](#decision-register) for scope, overrides and task numbers. The five capability specs contain the acceptance contracts.

Give both members the same reproducible assessment, keep import evidence private and preserve historical meaning across revisions. Apply the visual system throughout the app. Limit functional changes to the named journeys and necessary integration points. Exclude merchant analysis, automatic redistribution, AI advice, bulk editing, annual comparisons between years, custom targets and unrelated screen rewrites.

## Decisions

### UI fidelity and acceptance

Use the latest approved interactive Manrope HTML in [docs/home-design](../../../../docs/home-design/README.md) for layout, information hierarchy, component composition, typography, spacing, colors, charts, navigation and interaction states. It takes precedence over earlier mockups, PNG exports and the typography comparison. The capability specs govern calculations, privacy and business rules. Render real values and accessible native controls. The gallery switcher, paired phones and sample data are presentation aids.

| Journey | Approved reference | Compare |
| --- | --- | --- |
| Home | [State gallery](../../../../docs/home-design/manrope.html) | Monthly review, first visit, incomplete, multiple habits, healthy and reviewed. Check summary emphasis, ring, order and detached Add. |
| Findings and investigation | [Findings](../../../../docs/home-design/findings.html), [Food](../../../../docs/home-design/findings.html?category=Food), [Entertainment](../../../../docs/home-design/findings.html?category=Entertainment) | Filters, expansion, primary action, comparisons, bars, gap labels and return context |
| Coverage | [Picker and scenarios](../../../../docs/home-design/coverage.html) | Picker, coverage, confirmation, matching, catch-up and updated review |
| Habits | [Management](../../../../docs/home-design/findings.html?manage#habits), [Progress](../../../../docs/home-design/findings.html?habit=Food) | Ongoing, Suggested, History, decision sheets and progress |
| Budget | [Planning scenarios](../../../../docs/home-design/budget.html) | Monthly plan, creation, scheduling, exceptions, revision impact and combined payments |
| Reports | [Spending](../../../../docs/home-design/budget.html?reports), [Categories](../../../../docs/home-design/budget.html?categories), [Forecast](../../../../docs/home-design/budget.html) | Segments, markers, aligned amounts, sorting and drill-down |

Before completing each UI task, compare native screenshots against the corresponding prototype states in light and dark mode at comparable phone widths using sanitized fixtures. Record the screen, state, platform, width, theme, evidence location and comparison result. Exercise the interactions and verify narrow layouts and enlarged text. Functional tests alone cannot establish visual acceptance.

Allow necessary safe-area, system control, text scaling and accessibility adaptations that preserve design intent. Document each material departure with paired evidence, the reason and the proposed treatment for review before accepting that UI task. For states without an exact mockup, reuse the closest approved components and identify the reference used.

### Native UI reference details

Use the approved Manrope font family through shared typography tokens, including aligned tabular peso amounts. Preserve Light, Dark and System preferences. The following values describe the standard Home reference in [home.css](../../../../docs/home-design/home.css). Adapt CSS units to platform scaling and safe areas.

| Reference | Light | Dark |
| --- | --- | --- |
| Background / surface | #ffffff / #ffffff | #020303 / #121516 |
| Text / supporting text | #101822 / #505e6a | #f8fafa / #c2ccce |
| Action / selection tint | #006e64 / #daf6f1 | #41e9d8 / #103b39 |
| Overrun / improvement / caution | #b52532 / #147039 / #915100 | #ff9294 / #7eedab / #ffca6d |

Use 500 body weight at 15, 600 headings at 18 and primary metric at 24, supporting copy at 14. Match the reference's 16-unit inset, 19-unit section gap, 17-unit surface radius and 96-unit ring with a 9-unit track at standard width. Keep neutral surfaces, a small Complete badge, consistent Category icons, calm factual assessment and right-aligned figures. Use real series for sparklines and scale excess bars in proportion to the largest overrun. Preserve readable change text when a narrow layout needs to simplify the chart.

| Home state | What must be visible |
| --- | --- |
| First visit | Explain account discovery, import and coverage. Offer import first without forcing a separate setup wizard or drawing financial conclusions. |
| Partial | Put missing dates and accounts behind the coverage badge. Lead with the affected month and import. Show recorded totals, plan and proven overruns without a reassuring utilization ring. |
| Complete | Prioritize overall excess when present, otherwise the largest Category overrun and count. Keep the plan, actuals, peso variance, utilization and findings together. Show the habit and overrun sections before opportunities. |
| Multiple commitments | Keep labels legible in taller rows. Show three, then a route to all. Preserve baseline dates independently of the reporting month. |
| Healthy | Briefly acknowledge the result, verified streak and improvement. Use a primary optional review button and a secondary report link. |
| Reviewed or Updated | Keep results, ongoing commitments and resolved history. Show later gaps separately. A material revision shows the prior acknowledgement, change and re-review action. |

### Prototype interpretation and end-to-end checks

- The sample Pet care and Personal care cards demonstrate presentation only. A rising trend alone establishes Attention. Do not silently turn a trend into a repeated overrun. Apply the repeated-overrun rules for automatic suggestions. A member can explicitly initiate a Category commitment from an existing finding, including an unscheduled payment. An unscheduled payment alone never counts as an overrun or starts a commitment. Wait for a complete month with an applicable positive allocation to evaluate it.
- Use the same selected Space and coherent records across screens. Do not join independently mocked healthy, incomplete and overdue variants into one history. Actual native routes must work even where the HTML only previews a destination.
- Compare ₱56,000 against ₱60,000 with Food ₱4,500 over. Within ten seconds, each participant should identify the Category problem, the overall remainder and the commitment. Filter 15 findings to four critical ones, explain the largest purchases and distinguish frequency from purchase size. Return to the same month and filter.
- Separately test January complete with February incomplete, a first complete month and a revised Budget. With ₱12,500 spent against ₱10,000 followed by ₱13,000 against ₱15,000, report ₱500 more spending and recalibration. Do not celebrate a reduction.
- With statements available, each participant should explain the result, which records are trustworthy and what they would change within five minutes without assistance. Record the review interval, import interval and total elapsed time separately. These are targets from one interview, not measured outcomes.

### Architecture

1. **One authoritative calculation per Space and calendar month.** Extend API reporting with a shared monthly calculation consumed by Home, Reports and investigations. Use transaction dates, exact decimal arithmetic and unrounded comparisons. Aggregate by Space, Category and month. Batch annual queries and load transaction details on demand. Separate mobile calculations would risk divergent thresholds and rounding. Return counts, coverage, reasons, filter dates and evidence alongside amounts. Never authorize a request from a client-supplied Space identifier alone.
2. **Version schedules and identify occurrences by original due month.** Store effective versions plus exceptions keyed to the original occurrence, including the target month, amount override or skipped state. Resolve the applicable schedule, apply exceptions once and sum by destination. Use the same calculation for previews and writes. Check revision tokens inside the write transaction to reject stale previews. A single monthly override would lose combined payments. Spreading annual premiums evenly would create false overruns. See [ADR 0007](../../../../docs/adr/0007-scheduled-budget-allocations.md).
3. **Separate accounts, evidence and confirmation.** Keep parsing, passwords and raw statements on device. Store Space-owned account references, eligibility intervals, masked display metadata, covered ranges and separately revocable confirmations. Retain immutable import provenance. Union intersecting dates per account and require full coverage for each applicable account. Never infer full coverage from categorized Expenses or a statement date alone. Apply existing duplicate and confirmation recovery safeguards.
4. **Persist decisions and derive findings.** Store acknowledgements with a snapshot of user-visible amounts, coverage and findings. Recompute affected months after an import, correction, coverage change or schedule revision, including dependent comparisons and habit assessments. Compare meaningful results to the acknowledged snapshot so retries do not create spurious updates. Preserve earlier acknowledgements, baseline and outcome history. Enforce a unique ongoing habit per Space and Category and idempotent monthly evaluations. A read flag on each finding cannot capture a revised month.
5. **Coordinate contracts and mobile routes.** Extend Space-scoped Nest DTOs and controllers alongside the existing reporting/home surface. Generate both OpenAPI artifacts and update mobile adapters together. Key requests and navigation by Space, month and report context. Invalidate affected queries after writes and clear old Space data on switching. Use Expo Router for full screens, sheets for short decisions and shared accessible components throughout the app. Centralize Manrope and numeric styles, theme and status colors, Category icons, spacing, cards, controls, sheets, navigation, charts and interaction patterns. Preserve the existing Expenses and Statement Import workflows apart from the approved integrations.

## Risks / Trade-offs

- Accidental loss of experimental records → target a fresh isolated database by default. Never infer permission to clear an existing environment from design approval.
- Concurrent household changes → recheck membership, archive status and expected revision at mutation time. Refresh the preview on conflict.
- Gaps and retroactive edits → recalculate downstream streaks and comparisons across year boundaries. Withhold unsupported conclusions.
- Design evidence comes from one interview → test both members separately with fictional records. Measure recognition and review time separately from import time.

## Migration Plan

1. Build the revised schema for fresh development and test databases. Include version, occurrence, coverage, confirmation, acknowledgement and habit storage. Avoid legacy dual reads, guessed allocations and historical backfills for experimental data.
2. Preserve existing databases by default. Before resetting an existing development or test environment, identify the exact target and obtain explicit reset authorization. Without it, continue on an isolated database. Never reset production under this decision.
3. Deploy the revised API and matching mobile build together in development and testing. Seed sanitized fixtures and reconcile monthly and annual results. Keep ambiguous statement coverage unconfirmed.
4. For rollback, switch back to the previous builds and their matching preserved database or recreate disposable test fixtures. A clean reset cannot recover discarded records.

## Decision register

This is the implementation handoff. Read the [proposal](proposal.md), linked capability specs and [tasks](tasks.md) together. Numbers below identify the original decisions. Later choices replace earlier suggestions where they conflict. The prototypes govern appearance and interaction. Their fictional figures, missing links, independently reset screens and disabled actions do not limit the product requirements.

### [Monthly review](specs/monthly-review/spec.md) and [coverage](specs/statement-coverage/spec.md)

| Questions | Final direction and rationale | Tasks |
| --- | --- | --- |
| Q1–Q6 | Design for an intermittent household review. Help people feel informed, in control and accomplished, in that order. Default to the latest complete month. Support habits, investigation, imports, planning and reports. Q39 folds totals into the assessment. Leave the fifth content priority open. | 3.1, 4.1–4.6 |
| Q7–Q9 | Discover expected cards and wallets during import, allow exceptions and keep uncovered figures provisional. Positive Expenses can establish an overrun before all records arrive. Missing coverage cannot establish good performance. | 2.1–2.4, 4.4 |
| Q10–Q12 | Preserve effective allocations. The original separate yearly assessment and optional Budget proposals were superseded. Every Category needs a positive Budget even if no occurrence is due this month. | 1.1–1.4 |
| Q11.1–Q11.3 | One monthly plan. Choose every month, one month yearly or selected months. Use an ordinary monthly Budget for unpredictable costs, with an underuse exemption. Move a specific payment only on explicit instruction. No rollover or annual pool. | 1.2, 4.3 |
| Q12.1 | Offer suggested Categories during setup. Activate only selected, funded Categories. Allow creation in import review with the same positive Budget requirement. Never invent default amounts. | 1.3, 2.4–2.5, 4.3 |
| Q13–Q14 | Default warning rises from 80% to 90%. Preserve exact-limit semantics. Shared findings and commitments belong to the Space. Either member may manage them. Personal records stay private. | 1.3, 1.5, 3.1–3.4 |
| Q15–Q18 | Use deterministic calculations and factual templates. Count each issue once, with causes and suggestions nested. Group near-limit warnings. Separate accomplishments from severity counts. AI enrichment is deferred. | 3.1, 3.6–3.7, 4.5, 4.7 |
| Q19–Q22 | Use repeated evidence. Q83 narrows initial tracking to Categories. No free-form habit creation, compulsory numerical target or daily check-in. Initiation from an existing finding is allowed. | 3.3–3.4, 4.6, 4.9 |
| Q23–Q25 | Only the User marks exceptional spending. Keep it in actuals. Unscheduled Spending is Attention, can coexist with overall excess and requires no move. Celebrate complete records independently of performance. | 3.1, 3.6–3.7, 4.5, 4.7 |

### [Spending Habits](specs/spending-habits/spec.md)

| Questions | Final direction and rationale | Tasks |
| --- | --- | --- |
| Q26–Q30 | Separate lifecycle from monthly progress. Use the latest complete month at acceptance and the adjacent prior complete month for different comparisons. Normally resolve after one qualifying month. Resurfacing needs renewed consent. Q29's behavior-specific check applies only if reliable behavior tracking is introduced later. | 3.3–3.4 |
| Q31–Q32 | The one-month correction labeled Q32 concerned dismissal. Suppress for one complete month, replacing three. Duration settings are deferred. Recalibration retains its separate one-additional-month rule. | 3.3–3.4 |
| Q33–Q36 | Show persistent underuse and evidence. Omit proposed amounts, the 15% formula, aggregate reductions and claims of savings. Offer spending changes or Budget review for persistent excess. Never assume affordability. | 3.1, 3.6–3.7, 4.5, 4.7 |
| Q37–Q38 | Up to three habits, with access to all. Only a Complete Month can be acknowledged. Acknowledgement is optional, never establishes coverage and requires no action on findings. Keep prior acknowledgement when material results change. | 3.2, 4.6 |

### Screens and visual approval

| Questions | Final direction and rationale | Tasks |
| --- | --- | --- |
| Q39–Q42 | Adaptive summary, one vertical scroll, stable section order. Change emphasis for catch-up, reviewed, updated and setup states. Omit irrelevant empty sections and avoid essential carousels. | 4.5 |
| Q43–Q48 | Full Findings and Category screens, sheets for short decisions. Month picker and current-month shortcut. Reports replaces Profile in the floating bar. Keep detached right-side Add and recovery. The initial centered Import proposal was rejected. | 4.1–4.5 |
| Q49–Q53 | Restrained status colors, textual cues, light and dark palettes. Three explorations informed the choice. Preserve the approved dashboard grouping where it differs from the earlier card-reduction suggestion. | 4.1 |
| Q54–Q58 | Concept C wins over the hybrid. Retain the utilization ring, teal brand, near-black dark canvas, neutral summary, Category colors and icons, habit sparklines with peso change and period. | 4.1, 4.5 |
| Q59–Q62 | Revision 3 spacing supersedes the denser first dashboard. Keep the largest overrun prominent, calculated bars proportional and sections distinct. | 4.1, 4.5 |
| Q63–Q66 | First visit, incomplete, multiple habits, healthy and reviewed join the normal review. Give habit rows room to wrap. Prioritize acknowledgement over the secondary report link. Extend this language to supporting screens. | 4.4–4.6 |
| Q67–Q70 | Manrope Medium and Semibold supersede Outfit in the redesign and the earlier Inter recommendation. Use the approved HTML rather than extrapolating from the type specimen. | 4.1 |
| Q71–Q75 | Expand severity groups initially. Expand evidence inline with one relevant action, retain findings after review and preserve filter and expansion on return. | 4.5 |
| Q76–Q82 | Largest purchases first, frequency and average next, then historical comparison and relevant actions. Six months by default, twelve or year-to-date optionally. Mark excess. Include healthy Categories. Merchant ranking and subcategory behavior analysis are deferred. | 3.5, 4.5 |
| Q83–Q91 | One ongoing habit per Category per Space. No custom descriptions. Use Ongoing, Suggested and History. Confirm acceptance and stopping. Distinguish resolution, recalibration, discontinuation and pre-acceptance dismissal. Chart baseline and progress. | 3.3–3.4, 4.6, 4.9 |

### Accounts, planning and reports

| Questions | Final direction and rationale | Tasks |
| --- | --- | --- |
| Q92–Q95 | Identify individual Financial Accounts, including two cards of the same format. Confirm applicability dates during import. Cash contributes to actuals without requiring coverage. | 2.1–2.4 |
| Q96–Q100 | Month sheet, tappable coverage badge, per-gap confirmation, Updated reviews and catch-up. Open the latest completion without forcing a backlog sequence. | 3.2, 4.4, 4.8 |
| Q101–Q106 | Settings owns account management. Require a reason and allow revocation. Older gaps remain visible without blocking later independent reviews. Scale import feedback to the change. | 2.3, 4.4 |
| Q107–Q110 | [Budget](specs/scheduled-budgets/spec.md) emphasizes planning. Default to current month unless entered from a historical result. Combine due amounts and collapse upcoming payments. Link to the common forecast. | 4.3, 5.2 |
| Q111–Q113 | One Category and Budget form. Equal recurring amounts per selected month, one-time adjustments for differences. Collapse advanced warning and exemption controls. | 1.3, 4.3 |
| Q114–Q117 | Support one occurrence or effective recurring changes. Explicit historical impact preview, cross-year moves and skipping. Preserve history. | 1.2–1.3, 4.3 |
| Q118–Q119 | No bulk editing and no independent spending ceiling. The sum of applicable allocations is the only overall Budget. | 1.2, 4.3 |
| Q120–Q127 | Sort by allocation descending within groups, omit repetitive monthly subtitles, label exceptions. Combine and restore independently with impact confirmation. No manual sorting. Share the forecast. | 1.2, 4.3, 5.2 |
| Q128–Q133 | [Reports](specs/annual-reports/spec.md) uses calendar years, three views, four Category sorts, aligned amounts and horizontal bars. Month links preserve report context. | 5.1–5.3 |
| Q134–Q138 | Defer year-over-year comparisons, seasonal inference, CSV and arbitrary ranges. No income, disposable cash, savings-rate or net-worth claims. | 5.1–5.3 |

### Decision boundaries

| Reference | Status and implementation consequence |
| --- | --- |
| Q139 | Approved. Clean starts for development and testing replace legacy compatibility work. Preserve existing data until a specific reset is explicitly authorized. Tasks 1.1, 1.4 and 6.3. |
| Q140 | Approved. Retain Expenses and Statement Import workflows. Integrate Financial Account identification, statement coverage, Exceptional Expenses, post-import assessments and mandatory Category Budgets. Defer broader functional redesign. Tasks 2.4–2.5, 3.6, 4.4, 4.7 and 4.10. |
| Q141 | Approved. Apply the complete shared visual system across the application, including existing screens, in both themes. Tasks 4.1 and 4.10. |
| Q142 | Approved. The design addresses the original discovery objective. Task 6.4 must report actual usability results separately from this design sign-off. |
| Q143 | No separately numbered Q143 appears in the available discussion. The subsequent explicit approval of prototype fidelity is captured below under its own reference. |
| UI approval | Binding for every UI task. Follow the [prototype matrix and acceptance process](#ui-fidelity-and-acceptance), including both themes, actual native screenshot comparisons and material deviation review. |
