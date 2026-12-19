# Spendeazy monthly review — product design specification

The household should be able to explain the most important overrun, its cause and a possible response in under five minutes after importing statements. The decisions here refine the [original discovery proposal](../home-screen-ux-proposal.md). Use these prototypes for visual intent. The [active Monthly Review specification](../../openspec/specs/monthly-review/spec.md) and [related specifications](../../openspec/specs/) govern current requirements. See the [HTTP contract](../../api/docs/openapi.yaml) for shipped endpoints.

## Review journey

| Starting point | Question | Next action |
| --- | --- | --- |
| [Home](manrope.html) | Which result can we trust? | Choose a month or inspect coverage |
| [Findings](findings.html) | What warrants attention? | Filter by importance and inspect one finding |
| [Category](findings.html?category=Food) | What changed? | Inspect purchases, frequency, average and historical allocations |
| [Habits](findings.html?manage#habits) | What did we agree to change? | Accept a commitment or inspect progress |
| [Budget](budget.html) | Does the plan still fit? | Preview an adjustment and its effective month |
| [Reports](budget.html?reports) | Is the household staying within plan? | Compare calendar months and [rank Categories](budget.html?categories) |

Every result belongs to the selected Space. Keep Personal and Shared Space records separate. Both members can contribute statements, manage commitments and acknowledge a shared review. Avoid attributing a shortfall to a particular member. Never describe unused allocation as cash available today.

[Review all six Home states in Manrope](manrope.html). The switcher displays full scrolling compositions in light and dark mode. The earlier images below show the layout before the typography change.

All six Manrope Home states are approved. Use Manrope Medium and Semibold throughout the app. See the [discovery findings](../home-screen-ux-proposal.md), [glossary](../../GLOSSARY.md) and [allocation decision](../adr/0007-scheduled-budget-allocations.md).

[Financial Findings](findings.html) is approved. Show all groups by default, preserve findings after review and offer one action per expanded row. [Food investigation](findings.html?category=Food) is approved with transaction detail, six-month, twelve-month and year-to-date history, and contrasting overrun segments. Use the same layout for [within-budget Categories](findings.html?category=Entertainment) from Reports and Budget. Merchant aggregation and spending behavior breakdowns are deferred. Use Category-level evidence for [habit progress](findings.html?habit=Food) when finer classification is unavailable. The sample data illustrates the design. Budget actions preview the allocation without editing it.

## Monthly review

[Budget management preview](budget.html) · Open the current month for planning or keep the month of a historical finding. The monthly total combines monthly and scheduled allocations due that month. Upcoming occurrences are excluded. Reports provides the annual forecast.

Create one Category and its positive Budget together. A schedule uses one amount per occurrence. Near-limit warnings default to 90%, overrun warnings are always on, and underuse detection defaults to monthly schedules only. Edit a single occurrence or the schedule from an effective month. Preview historical revisions before confirmation and flag affected reviewed results as Updated. Retain earlier versions. Bulk editing and a separate overall ceiling are deferred.

Open the latest Complete Month in the selected Space. Keep the Space and month visible and preserve both on return from investigation. Show the largest Category overrun even when total spending is within Budget. If total spending exceeds Budget, lead with the total excess. Keep the assessment surface neutral.

![Approved Home in light and dark themes](manrope-baseline.png)

Use one scrolling view with the assessment, habits, overruns ranked by pesos, optimization opportunities, reports and optional review action. Hide empty sections. The separate + opens Statement Import or manual Expense entry. Profile and settings move to the header.

Use Manrope 500 and 600, neutral summary surfaces and teal actions. Keep the dark background near black. Pair warning colors with labels, numbers or symbols. Keep the detached + to the right of Home, Expenses, Budget and Reports. Preserve import recovery. Use a utilization ring for complete results and calculated trend points for habits. Keep healthy Categories available through Reports.

### Findings and decisions

Generate financial facts with deterministic rules. Group an issue, its explanation and its associated suggestion into one finding. Show the total and critical counts. Keep all groups expanded initially. Dismissing a suggestion or acknowledging the month leaves the underlying evidence accessible.

| Importance | Trigger | Presentation |
| --- | --- | --- |
| Critical | Actual exceeds a positive monthly allocation or the overall plan | Rank Category overruns by excess pesos. Call out both the largest overrun and the overall result. |
| Attention | At least the configured threshold through 100% | Group near-limit Categories. Exactly 100% remains within Budget. Overall utilization alone does not trigger a warning. |
| Attention | Four consecutive complete months of rising spending | Show the increase and evidence period. |
| Attention | Spending outside the schedule | Include actual spending, omit percentage and offer to review the allocation. |
| Opportunity | Below 50% in at least two adjacent complete months with positive allocations | Show evidence and exemptions. Exactly 50% does not qualify. |

Show the largest purchases first. Compare counts and average amounts only against an adjacent complete month. Distinguish a change in spending from an allocation change. Users can identify an Exceptional Expense. Keep it in actuals and Budget checks while excluding it from behavior detection. A large one-off purchase alone cannot establish a habit.

### Annual comparison

The **Reports** tab opens **Spending**. The **Budget** tab opens monthly planning. Its **Annual forecast** shortcut opens **Forecast** in the same annual report, with Spending and Categories also available. The sample includes ten complete months, missing May coverage and a December in progress. Only complete months contribute to both sides of the spending comparison. The forecast includes all twelve months.

Default to the current calendar year. Preserve the year and Category across Spending and Forecast. Use horizontal bars with a marker for each month's effective allocation and a contrasting segment for excess. A missing month has no measured amount. Select a complete month to open its historical results or a gap to open statement coverage. Spending shows up to five Categories ranked by actual spending in the latest complete month. Returning restores the year, Category, filter and scroll position.

Categories shows actual, planned and peso variance for matched complete months. Default to highest spending. Offer largest overrun, largest unused allocation and alphabetical order. Selecting a Category opens its monthly comparison with access to the investigation. Avoid horizontal scrolling. January starts a fresh annual report while adjacent December comparisons and ongoing commitments remain available.

The approved Budget list sorts allocations largest first within each section. Show individual exceptions and preserve each payment when combining occurrences. Restoring one occurrence leaves other payments intact.

During setup, offer suggested Categories and activate only those selected with a positive Budget. Skip, move across years or adjust one occurrence without changing future ones. A skipped payment contributes no allocation. A move into an occupied month requires confirmation of the combined amount. Show both affected totals and retain the original schedule. Never automatically reallocate unused amounts.

## First visit and missing coverage

[Month and coverage preview](coverage.html) · Identify individual Financial Accounts during import. Offer an existing match or a new account with a masked identifier or nickname. Default coverage to the first imported month and allow an end month. Confirm individual gaps explicitly and preserve the source of confirmation. Cash remains in totals. Material changes flag an earlier review as Updated. After catch-up, default to the latest complete month and offer earlier reviews independently.

The six sample scenarios reset independently. Account matching and import completion are simulations. The November confirmation leaves recorded spending unchanged, while importing the missing statement adds Expenses.

The month picker and coverage design are approved. Require a reason for each manual confirmation. Revoking it reopens only the affected gap. Keep older gaps visible in the month picker and annual report without interrupting a later complete review.

In Settings, Financial Accounts supports renaming, coverage review, start-month correction, retirement and inspection of associated Statement Imports.

Show a full summary for newly completed months and a catch-up summary for several. Highlight changed findings when a reviewed month's results change materially. Otherwise give brief feedback about remaining gaps or an import that added nothing.

![First review and incomplete November](manrope-partial.png)

Identify Expected Sources during import. Allow explicit confirmation when coverage cannot be established. Partial results can show confirmed overruns. Withhold final assessments, habit evaluation and recommendations.

Use transaction dates, including statements crossing calendar months. Reassess all affected months after import. Resolve classifications and exclusions during import. Require a Category for each included Expense. A known gap means Incomplete. Insufficient evidence without a known gap means Unconfirmed. The current month remains In progress. With no complete month, lead with setup and import. With one complete month, show supported Budget comparisons and offer earlier imports.

## Multiple commitments

[Spending Habits preview](findings.html?manage#habits) · Track one ongoing commitment per Category in a Space. The Category Budget defines success. Personalized descriptions are deferred. Accept a suggestion from a confirmation sheet or dismiss it for one complete month. Confirm discontinuation for the whole household and retain the baseline, progress and end date in History. This interactive sample resets on reload.

![Three of five habits in both themes](manrope-habits.png)

Show up to three habits, prioritizing worsening commitments, meaningful improvements and then significant new suggestions. Keep suggestions distinct from commitments. Suppress dismissed suggestions for one complete month. Show underused allocations with their evidence period. Specific recommended amounts and combined reductions are deferred.

Suggest a Category commitment after two adjacent complete overruns or three overruns in six fully covered months. Keep the first identification month. Acceptance establishes a baseline using the latest complete month. Show progress from that baseline and from the adjacent prior complete month. An ongoing habit can improve, worsen, stay unchanged, await assessment or reflect recalibration.

One qualifying complete month within Budget normally resolves the commitment. When a higher allocation explains the result, monitor one additional complete month within the revised plan before recording Budget adjusted. Preserve separate Resolved, Budget adjusted, Discontinued and Dismissed outcomes. A recurring pattern can prompt a new suggestion without automatically reopening a past commitment.

## Healthy and reviewed months

![Healthy November and a later return after December has ended](manrope-reviewed.png)

Coverage and review are independent. Acknowledging a review leaves findings intact. Flag material changes after review. The December reminder illustrates a January return after December has ended.

The images illustrate layout. Calculate ring angles, bar lengths and trend points from actual data. Validate legibility on narrow screens and test the ten-second recognition task with both household members.

## Scope and validation

Defer year-over-year comparisons, arbitrary report ranges, automatic seasonality analysis, CSV export, income-based metrics, merchant aggregation, behavioral breakdowns, custom commitments, bulk Budget editing, allocation recommendations, spouse reminders, masking and dashboard customization.

The browser prototypes use illustrative scenarios and reset on reload. They do not persist shared data or import files. Annual reports use 2026 sample data. Month links show concise review summaries, with a full November example. Detailed transaction investigations cover selected Categories. Separate screens illustrate different household situations and do not form one synchronized ledger.

Test with both household members independently. Within ten seconds, each should distinguish Food's ₱4,500 overrun from the ₱4,000 overall remainder. Verify that each can identify the reliable month, import a missing statement, investigate a purchase, explain habit progress after a Budget change and return to the selected report. Measure review time separately from import time. These are acceptance targets, not observed usability results.

### Spending Habits and acknowledgement on mobile

Open **Spending habits** from a complete monthly review on Home. Home shows at most three priority rows and links to the full list. Use **Ongoing** for dated progress and monthly Budget markers, **Suggested** for evidence and the next assessment, and **History** for past commitments and dismissed suggestions.

- To accept a suggestion, open it and choose **Start working on this**. To start from a finding, expand a Category finding and choose **Work on this habit**, then confirm. The latest Complete Month provides the baseline.
- Choose **Dismiss suggestion** to hide that suggestion for one Complete Month. Its finding remains available. Open an ongoing commitment and choose **Stop working on this habit**, then **Confirm discontinuation**, to retain its progress in History as Discontinued.
- A commitment in a Shared Space applies to both members. Complete Months provide the baseline and subsequent assessments. History shows Resolved, Budget adjusted and Discontinued commitments separately from dismissed suggestions.
- Choose **Mark [month] as reviewed** on Home when coverage is complete, then confirm. This optional action records the current review revision for the Space. If the report changes materially, Home shows the previous review date and offers acknowledgement of the updated results.
