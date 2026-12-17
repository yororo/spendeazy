# Monthly review native comparisons

Evidence uses fictional records on the Pixel 10 Android emulator. Paths below are relative to the local, ignored directory .local/monthly-review/. Component fixtures use the production theme provider and actual native controls. They do not exercise signed-in navigation.

## 2.4 Financial Account matching

Compared with docs/home-design/coverage.html#account. At 411 dp, match-light.png and match-dark.png show the statement, date range, ambiguity warning, selector and disabled review action. In match-options-dark.png both masked cards are distinct. Selecting the first and pressing Review transactions returned ID 1 (match-choice-dark.png). The native sheet requires an explicit choice instead of preselecting a card.

At 360 dp and 130% text, match-large-light.png, match-options-light.png and match-new-light.png show wrapped account dates and the new-card fields. The coverage start defaults to the November 2026 statement period. The screen scrolls below the fold.

Pending visual acceptance. The existing gradient, indigo controls and Outfit typography differ from the approved teal and Manrope system. Repeat after task 4.1.

## 2.5 Suggested Category setup

Compared with docs/home-design/budget.html. At 411 dp, category-dark.png and category-light.png show the shared funded form. Opening Suggestions (category-options-dark.png) and choosing Food (category-food-light.png) fills the name, color and icon. The amount stays empty with a 0.00 placeholder. No Category is created by selection.

Pending the shared theme, layout comparison with the approved Budget editor, enlarged text and a native return to import. The current form presents frequency options vertically and matching rules inline.

## Shared system recheck for 2.4, 2.5 and 4.1

Android Pixel 10, light and dark, using the files with matching -light.png and -dark.png suffixes.

- At 411 dp, account shows the approved neutral canvas, two bordered surfaces, date evidence, explicit Financial Account picker and vertically stacked actions. Compare coverage.html#account. Real provider identity replaces the sample label. Review transactions opens the established review flow. The prototype’s sample gap claim is withheld until coverage is verified. The initial font and palette deviation is resolved.
- At 411 dp, nav-recovery shows the normal detached Add action alongside the original tabs. At 360 dp and 130% text, recovery shows the separate retry action. Tab icons retain accessibility labels at enlarged type. Reports replaces Profile in 4.2.
- At 411 dp, setup and at 360 dp with 130% text, setup-large show the funded form. Fields and controls fit without horizontal scrolling. Scheduling layout and return navigation remain to check with the Budget editor.

## 4.1 and 4.2 Navigation

Compared against manrope.html#baseline and budget.html?reports. Android Pixel 10, 411 dp at normal type (space-light.png, space-dark.png), 360 dp at 130% type (nav-large-light.png, nav-large-dark.png). These replace the temporary selector in header-light.png and header-dark.png with the actual SpaceStatus component. The Shared Space selector, Profile, Home, Expenses, Budget, Reports and detached right-hand Add match the reference positions. At enlarged type four labeled accessibility targets use icons to avoid truncation. See recovery-light.png and recovery-dark.png for recovery treatment.

The actual Space menu opened (space-menu.png) and selected Personal (personal.png) using two fictional Spaces. Pressed Reports, Profile and the separate Add control (reports-press.png, profile-press.png, add-press.png). The fixture shows the callback destination and swaps the recovery state. These are component checks. The 22 focused tests additionally cover route dispatch, stale data rejection, draft protection and nested report context. Authenticated end-to-end navigation belongs to integrated validation.

Calculated relative-luminance contrast ratios for primary, supporting, action, warning, positive and negative text are 17.86, 6.67, 6.15, 6.21, 6.16, 6.41 on white and 17.51, 11.20, 12.12, 12.16, 12.75, 8.55 on the dark surface. No clipping in the sampled matching, funded Category and navigation controls. Full remaining route inventory belongs to 4.10.

## 4.3 Budget and 2.5 funded form

Compared Android Pixel 10 with budget.html. Paired files budget-{plan,create,edit,past,move,restore,combine}-{light,dark}.png show December planning, Category setup, November Food, confirmation, annual insurance, combined Tuition and the original January payment at 411 dp. The allocation card, descending amounts, distinct icon and color selectors, optional suggestions, collapsed advanced controls and historical warning follow the prototype. The fields use the Android keyboard. The original matching rules remain available in a collapsed section. No sample allocation is supplied.

At 360 dp and 130% text, budget-large-{create,edit,past}-{light,dark}.png show wrapped titles and readable full amounts. The form scrolls for remaining actions. November’s preview shows ₱4,500 over changing to ₱500 under.

Selected Move, advanced four months from February to June and confirmed the two-payment preview. See tuition-actions.png, tuition-move.png, tuition-preview.png, tuition-return.png and june.png. Reopened Tuition, selected January within the combined payment, restored and confirmed. See payment-selection.png, restore-actions.png, restore-preview.png and restore-result.png. Both original ₱30,000 payments remained in their own months. Native fixtures simulate persistence. Separate API allocation and PostgreSQL tests validate writes and Space isolation.

The final optional suggestion sheet appears in suggestions.png and suggestions-dark.png. Tapping Food changes the name, icon and color while leaving the amount blank (suggested-food.png). The import review test "returning with a new Category makes it assignable and retains the open Transaction draft" verifies the return path in state. The signed-in native import round trip remains part of the integrated check.

## 4.4 Accounts, coverage and import results

Android Pixel 10, 411 dp. Compared coverage.html with coverage-{settings,coverage,revocation,unconfirmed,summary,updated,noop}-{light,dark}.png and {picker,confirm}-{light,dark}.png. Masked account identities, date gaps, four state legend, year navigation, reason choices and catch-up order are present. November appears above October. The update names the prior amount. No-op feedback stays brief. Account Settings preserves linked import access.

The confirm action was disabled until a reason was selected. No activity completed the fourth account, and revoking the confirmation reopened November 16–30 (confirmed.png, revoked.png, revocation-result.png). At 360 dp with 130% text, coverage-large-{settings,coverage,summary}-{light,dark}.png show account dates and amounts wrapping inside the cards. Scroll to reach lower actions. After process restart, current gaps can be displayed but the prior in-memory comparison is unavailable.

## 4.5 Home, Findings and investigation

Compared Android Pixel 10 at 411 dp against manrope.html and findings.html. The paired home-{baseline,first,partial,habits,healthy,reviewed,findings,critical,food,entertainment}-{light,dark}.png show the six states, filter, and investigations. First visit leads with import. Partial shows a proven overrun without a ring or acknowledgement. The complete example calls out Food even when total spending is within plan. The healthy screen omits empty findings. Reviewed retains history and shows the later gap. At 360 dp with 130% type, home-large-{baseline,first,partial,findings,food}-{light,dark}.png show wrapped labels and filters. The narrow fixture uses the final ₱56,000 example.

Tapped Critical (filter-four.png), expanded Food, opened Investigate, selected the largest purchase and returned (purchase-detail.png and purchase-return.png). Changed the six-month window to twelve and year-to-date (food-history.png, history-twelve.png, history-ytd.png). The uncovered June row stays explicit. Expansion amounts now use grouped pesos. A separate Expo Router stack with fictional responses preserved the scroll offset and expanded row on Android Back (stack-before.png, stack-detail.png, stack-after.png). Its generic purchase data tests navigation only.

## 4.6 Habit management and review

Android Pixel 10 at 411 dp. Compared findings.html?manage#habits and ?habit=Food with habit-{management,progress,suggestion,stop,history,initiation}-{light,dark}.png. The progress sheet distinguishes ₱2,500 less since baseline from ₱2,500 more since October, with dates and limits. The suggestion and initiation sheets explain the shared effect. The management list shows five habits while the corresponding Home fixture prioritizes three. See home-reviewed-{light,dark}.png for acknowledged results.

Opened Suggested and chose Pet care, then accepted (accept-open.png, accept-done.png). History separates commitments and dismissals (habit-history-list.png). At 360 dp and 130% type, habit-large-{progress,suggestion,stop}.png show wrapped labels and amounts. Confirming discontinuation put Food in History (habit-stopped.png). Dismissal, cancellation and priority ties are exercised by the component tests. Review persistence and duplicate acknowledgement are exercised separately through HTTP and PostgreSQL.

## 4.7 Investigation actions

Android Pixel 10 at 411 dp. Compared findings.html?category=Food and budget.html?category=Food against investigate-{investigation,purchase,imported,marked}-{light,dark}.png. The largest purchases appear first. Manual and imported purchase sheets distinguish excluding an amount from patterns from removing it from totals. At 360 dp with 130% text, purchase-large.png and imported-large.png fit both actions.

Marked Market Square exceptional. It remained first and the actual ₱14,500 and overrun ₱4,500 stayed unchanged (marked-actual.png). The six-month chart, gap, commitment and Budget link appear in budget-entry.png. Pressing Review Budget opened November Food at ₱10,000 (budget-dated.png). The HTTP tests exercise exclusion from pattern detection independently.

## 4.8 Coverage and review transitions

Compared manrope.html and coverage.html#picker at 411 dp on Android Pixel 10. Paired states-{setup,first-complete,older-gap,updated}-{light,dark}.png show first import guidance, plan-only comparison, an older gap and a revised result. The update now omits unchanged allocations. Checked the same controls at 360 dp and 130% text (first-narrow.png, picker-narrow.png).

Confirmed the revised review (review-confirm.png, review-again.png) despite an October gap, opened the picker, used This month and verified that December has no acknowledgement (month-open.png, month-now.png). Moved back to October and opened its badge (badge-fixed.png). All three reasons, disabled confirmation and revocation are covered by the renderer tests and the 4.4 sheet checks.

## 4.9 Habit lifecycle regression

Android Pixel 10, 411 dp. Compared findings.html?manage#habits and habit progress against lifecycle-{management,initiation,unchanged,skipped,stop,recurrence,history}-{light,dark}.png. The rising in-plan example requires an affirmative choice and supplies no text entry. The unchanged example includes both dates. November Tuition shows Awaiting assessment and no allocation instead of a reduction. Stop warns about both members. At 360 dp with 130% type (rise-large.png, unchanged-large.png, skip-large.png), labels and chart captions wrap.

Selected a returning Food suggestion and accepted it. The new commitment appears as awaiting assessment in reaccepted.png while retained-history.png still shows the October resolution.

## 5.2 Annual reports

Compared Spending, Categories and Budget Forecast with the approved budget prototype on the Pixel 10 Android emulator. Local screenshots in `.local/monthly-review/` use `reports-{spending,categories,forecast,food,prior-year}-{light,dark}.png` at 411dp. The fixture mounted the production report view with sanitized data and simulated detail and month destinations, without authentication.

The ten complete months show ₱644,300 spent against ₱657,500 planned. Forecast includes ₱801,000 across all twelve months. May is missing and December is in progress. The bars distinguish plan markers and excess in both themes. The latest complete month's five largest categories come from actual spending data.

At 360dp and 130% text, checked previous and next year, all four sort orders, and Alphabetical → Car insurance → January → back twice. The sorted list and detail scroll position survived the returns. The first sort attempt returned to the launcher, which did not recur after relaunch. Adjusted the bar label width and stacked category names above amounts with enlarged text. See `reports-large-{categories,spending,forecast}-dark.png` for the adjusted layout and `reports-large-{month,return,parent}.png` for navigation.

## 5.3 Report reconciliation and navigation

The two annual service tests compare each Category’s month statuses with Spending and reconcile actuals, allocations and variance. Three mobile tests cover the matching totals, Budget planning, the Forecast shortcut, Reports entry, year and Category selection, sorting and the route parameters for Food → November. The 5.2 light and dark captures and the enlarged-text return sequence above provide the native layout and scroll evidence. The route tests stub the router. Neither check establishes a signed-in round trip.
