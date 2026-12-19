# Spendeazy home screen UX proposal

13 December 2026 · Mobile · Historical discovery proposal

For current requirements, see the [Monthly Review specification](../openspec/specs/monthly-review/spec.md). Use the [approved prototypes](home-design/README.md) for visual intent.

**When I come back after several weeks, what should we change about our spending?**

Home should answer that question using the latest complete calendar month. A parent returning to the app should be able to recognize an overspent category even when the household stayed under budget, understand what drove it and decide what to do in under five minutes.

This proposal draws on one primary user's interview. It describes the intended experience. The other household member's preferences and the usability of this proposal still need testing.

## Why the current experience falls short

Both spouses pay mainly by credit card and e-wallet. They expect to import statements from roughly four to six sources. Daily logging used to break down after a missed entry. Even with statements available, several expensive months passed before the family traced high bills to restaurant visits. One timely monthly review could have prompted a conversation sooner.

The current home screen leaves the user searching for overspending and reconstructing context after an absence. Their spreadsheet makes allocations and major spending categories easy to compare, but it only records budgets. Spendeazy should preserve that simplicity while doing the work of comparing actual expenses with those budgets.

The user wants to feel **informed, in control and accomplished**, in that order. Completing the month's records is an accomplishment even when spending exceeded the plan. Communicate both facts independently.

## What belongs on Home

The final interview established four priorities, in order. The user left the fifth open. Month, completeness and a concise assessment give these four answers context.

| Priority | Question | Essential information and next step |
| --- | --- | --- |
| 1. Spending habits | What are we trying to change? | State the behavior, why it was identified and whether it is ongoing or resolved. Distinguish suggestions from commitments the household accepted. Open the evidence or progress history. |
| 2. Overbudget categories | Where did we overspend? | State whether any category exceeded its budget and how many. Name the largest overrun and its peso amount. Reveal every affected category in descending order of pesos over budget. Open a category to diagnose it. |
| 3. Monthly totals | How did we do overall? | Give actual spending, total budget, pesos remaining or over, and a short assessment explaining the result. The total budget is the sum of that month's Category Budgets. |
| 4. Optimization opportunities | Which allocations deserve another look? | Identify recurring underuse, the affected categories and the evidence period. Explain any suggested new amount. The user decides whether to change the budget. |

**Recommended summary behavior.** Give the total number of findings and the number that are critical, with access to every finding on demand. For example, “15 findings. 4 categories over budget. Food had the largest overrun at ₱4,500.” Avoid repeating the same issue as separate findings for the overrun, its explanation and its associated habit. Keep healthy categories in the full category report.

**Supporting information on demand**

- Near-limit categories, previous-month changes, major contributors and the reasons behind suggested adjustments help explain the findings.
- Habit progress, the month first identified and resolved history help the household remember what worked.
- Monthly actual spending against each month's budget for the current year, plus year-to-date totals, help the user judge predictability. Offer the same monthly comparison for one category. Make the largest spending categories easy to find in the full report.
- The selected Space and reporting month must be clear. Keep Personal Space and Shared Space finances separate. In the Shared Space, describe household outcomes without attributing missing imports or overspending to either spouse.

## How a review should work

### Return after several weeks

Restore the latest complete month's results and identify any later months with missing statements. Keep current commitments dated and distinct from historical results. Allow month switching directly from Home. A previous month's unused allocation says nothing about how much is available to spend today.

### Import and finish a month

Keep importing available from main navigation. When a statement is missing, make import accessible from the affected month. Both spouses can contribute. Review uncertain transactions during import, allow inspection of automatic classifications, and handle corrections or exclusions there. Every included expense must have a category. Home needs no categorization queue.

After an import, reassess every affected calendar month. Confirm which months are complete. Immediately report category and overall overruns for newly completed months, evaluate active habits and explain supported changes. Let the user catch up on missed months or resume with the latest one.

### Investigate and decide

From an overrun, show the transactions contributing the most, then compare transaction count and average amount with the previous complete calendar month when adjacent data exists. Include spending, allocation, variance, utilization and the category's monthly history. Preserve the reporting month when returning to Home.

For example, food spending rose from ₱10,000 across 20 purchases to ₱14,500 across 25. Average purchase size rose from ₱500 to ₱580. Both frequency and purchase size increased. Call out restaurant visits only if the transactions support that explanation. The user can inspect the purchases before deciding what to change.

If overspending persists, present spending less and revisiting the allocation as possible responses. Keep editing in budget management. Never automatically redistribute unused budget, prescribe a purchase limit or require the user to act on a finding.

## Trust and reporting periods

| Situation | Expected experience |
| --- | --- |
| March 10, January complete, February missing a statement | Report January's results and flag February as incomplete. Identify affected months only. Keep a route to import. |
| User selects incomplete February | Mark figures as partial. Withhold assessment, recommendations and habit evaluation for February. Allow inspection of available records. |
| No complete month yet | Explain what remains incomplete and how to import. Avoid conclusions based on absent spending. |
| First complete month | Report supported comparisons against budget. Explain what more history will enable and offer earlier imports as optional. |
| Missing months in the year | Show gaps. Compare year-to-date actuals and budgets over the same complete months and state coverage. |
| January follows a complete December | Begin the new annual overview. Preserve previous-month comparisons, ongoing habits and supporting history across the year boundary. |
| Healthy month | Retain the usual financial facts, give brief reassurance and recognize improved habits and consecutive months within budget. |

Use transaction dates across statement boundaries. A statement spanning January 15 to February 14 contributes to both months. Categorizing every included transaction does not establish that all statements arrived.

**Proposed safeguard.** A complete month requires coverage of the full month across expected sources in the selected Space. If coverage cannot be established, report it as unconfirmed. Validate whether statement metadata can establish coverage before introducing any manual confirmation. Never treat missing months as zero spending or evidence of improvement.

## Rules for interpreting results

Use concise, factual language. The assessment describes spending against the household plan. It cannot establish affordability, available cash or long-term financial security.

| Interview scenario | Assessment and reason |
| --- | --- |
| Overall spending at 90%, no category concerns reported | Good. All categories were within budget. |
| Two categories near their limits, or spending rising for four consecutive months | Warning. Identify the categories or the observed trend. |
| One or more categories over, total within budget | Bad. Name the overrun even if other categories offset it. |
| Overall budget exceeded | Very bad. State the total excess and number of categories over. |
| Several persistently underused allocations | Opportunity to optimize. Identify the unused allocation and period. |

**Proposed interpretation.** Explain the most consequential result first. Preserve concurrent warnings and optimization findings. Treat the interview's “bad” and “very bad” as severity descriptions. Use factual wording such as “Food exceeded its budget by ₱4,500. Total spending was ₱4,000 under budget.”

- **Over budget** means actual spending exceeds the applicable budget. Rank by pesos over, and identify repeated or worsening overruns. A large one-month spike and a sustained smaller overrun both deserve attention.
- **Near limit** starts at 90% of a category's allocation by default, configurable per category, through 100%. Reaching the limit exactly is within budget. This threshold applies to categories. Overall utilization alone does not trigger the warning.
- **Underused** means below 50% for at least two consecutive complete months. Exactly 50% does not qualify. Allow irregular categories to be exempted. A single month at 25% can merit inspection but cannot establish persistent underuse.
- **Historical comparisons** should use the budget applicable each month. Preserve the difference between a change in spending and a change in allocation.

## Habit follow-through

1. Suggest a habit with its reason and first identified month. Let the user accept or dismiss it. Dismissing a suggestion leaves the underlying spending facts intact.
2. For accepted habits, retain the commitment between visits. Evaluate automatically after the next relevant month is complete. Explain progress in pesos even when the category remains over budget.
3. One complete month within budget normally resolves the habit. Acknowledge the improvement and retain the history. No daily check-ins are required.
4. If a higher budget explains the result, recognize recalibration separately and continue monitoring. For example, moving from ₱12,500 spent against ₱10,000 to ₱13,000 against ₱15,000 brought spending within plan while actual spending rose ₱500. Avoid claiming that spending fell.

## Scope and decisions to validate

Keep full transaction lists, merchant rankings, account and individual audits, import history and budget editing outside Home. Defer spouse reminders, amount masking and general home customization. Category warning thresholds and irregular-expense exemptions remain specific budgeting controls.

The following recommendations need validation before implementation.

- **Warning volume.** A household spending 90% overall may have many categories at 90%. Test whether grouping these cautions and allowing thresholds for predictable bills preserves the user's sense of a good month.
- **Trend and adjustment rules.** Four rising months is a confirmed example. Validate the minimum trend window, how much headroom to retain in suggested budgets and how to handle categories without a positive allocation.
- **Continuity.** Propose counting consecutive complete months with no category overruns. Gaps interrupt a verified run. Confirm when to close a habit after recalibration and whether both spouses share accepted habits.
- **Coverage.** Confirm how expected sources, accounts with no activity and overlapping statements can be recognized without recurring administrative work.

## How to test the proposal

Use a mobile prototype with the primary user after time away. Ask the other spouse to complete the same tasks independently. These are proposed acceptance checks, not measured results.

| Task | Evidence of success |
| --- | --- |
| Return to a month with ₱56,000 spent against ₱60,000 and food ₱4,500 over | Within ten seconds, the user can name the food problem, distinguish it from the overall result and recall what to work on. |
| Review January while February is incomplete | The user identifies the reliable month, can start importing and never interprets January's ₱4,000 remainder as today's spending allowance. |
| Investigate food spending | The user finds the largest contributing purchases and explains whether frequency, average amount or both changed. |
| Review 15 findings | The user can identify the critical count, access every finding and return to the same month without losing context. |
| Return after a budget increase | The user can distinguish a successful budget adjustment from a reduction in spending. |
| Complete a household review | In under five minutes with statements available, the user can explain performance, identify habits to change and decide whether to adjust an allocation without outside help. Measure import time separately as well as end-to-end time. |

The strongest signal of success is that the user can put the phone down and explain to their spouse what happened, what they plan to change and which information they can trust.
