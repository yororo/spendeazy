# Task 4.10 mobile route review

The existing Expenses and Statement Import workflows retain their screens and actions. Task 4.10 applies the shared visual system. Q140 limits the functional integrations to Financial Account identification, statement coverage, Exceptional Expenses, post-import assessments and mandatory positive Category Budgets. [Decision register](design.md#decision-register), [Statement coverage contract](specs/statement-coverage/spec.md).

## Route inventory and visual comparison

The comparison uses sanitized production views on Android Pixel 10 at 411 dp in Light and Dark. Evidence lives under `.local/monthly-review/` as `routes-<state>-light.png` and `routes-<state>-dark.png`. Where the references illustrate components without an exact workflow mockup, compare their scale, spacing, surface, typography, actions and hierarchy. [Manrope theme gallery](../../../../docs/home-design/manrope.html), [Coverage scenarios](../../../../docs/home-design/coverage.html).

| Route or state | Closest approved component | Comparison |
| --- | --- | --- |
| Expenses tab, Deleted Expenses | Manrope neutral summary, Category rows, tabs, icon actions | `expenses` and `deleted-expenses`. Both themes captured without clipping. |
| Home Expenses, Statement Import Expenses | Manrope neutral summary and Category rows | Same browse view with a month or an import scope. Verified both themes with `home-expenses` and `import-expenses`. |
| Add | Manrope detached action and popover | `add`. Both themes checked without clipping. |
| Add Expense | Manrope fields, back/close control and primary action | `add-expense`. Both themes captured without clipping. |
| Expense detail | Manrope Category detail and action hierarchy | `expense-detail`. Both themes checked without clipping. Separate prior task evidence covers investigation drill-down. |
| Profile, Edit Profile, Account settings | Manrope typography, segmented controls, secondary actions and navigation | `profile`, `edit-profile` and `account-settings`. Both themes captured without clipping. |
| Sharing | Manrope cards, fields, actions and dialogs | `sharing`. Both themes captured without clipping. |
| Sign-in | Manrope typography and primary action | `sign-in`. Both themes captured without clipping. The signed-out entry retains its brand scene and provider authentication action. |
| Account deletion status in root gate | Manrope headings and status actions | `deletion-status`. Both themes checked without clipping. |
| Statement Import selection | Coverage import action and Manrope neutral surface | `import-selection`. Both themes captured without clipping. The system PDF picker remains native. |
| Statement Import account match and post-import assessment | Coverage account and catch-up examples | Prior task 4.4 evidence covers account selection and assessment. |
| Statement Import transaction review and confirmation | Coverage account rows and Manrope controls and chart hierarchy | `import-review` and `import-confirmation`. Both themes checked without clipping. |
| Statement Import recovery | Coverage recovery and Manrope action hierarchy | `import-recovery`. Both themes captured without clipping. |
| Statement Import History | Manrope rows and Coverage import identity | `import-history`. Empty state captured in both themes without clipping. |
| Statement Import detail | Coverage evidence cards and Manrope summary | `import-detail`. Both themes checked without clipping. |
| Home, Findings, Category Investigation, Spending Habits | Manrope Home and Findings scenarios | Previously reviewed in tasks 4.5–4.9. |
| Budget, Category editor, Financial Accounts, Statement Coverage | Budget and Coverage scenarios | Previously reviewed in tasks 4.3–4.4. |
| Reports and Annual report | Approved Spending, Categories and Forecast scenarios | Dedicated visual and interaction acceptance in tasks 5.2–5.3. |
| Root, app, auth and tab layouts | Manrope app shell and detached Add | Navigation containers and gates share the app theme. Task 4.2 covers tab behavior. |

## Regression checks

The mobile suite passed 320 tests. TypeScript checking passed.

| Q140 boundary | Existing automated coverage exercised |
| --- | --- |
| Financial Account identification | `review.test.ts` verifies explicit selection for same-format cards and preservation through same-user recovery. |
| Statement coverage | `confirmation-payload.test.ts` verifies the reviewed coverage allowlist and excludes passwords and raw statements. `coverage-details-view.test.mjs` verifies reason-required confirmation and evidence-scoped revocation. |
| Exceptional Expenses | `expense-api-client.test.ts` verifies marking and clearing against a revision token. The separate monthly-review API tests exercise the calculation effect. |
| Post-import assessments | `import-feedback-model.test.ts` checks catch-up order, cross-year dates, partial and updated results, and unchanged zero-Expense feedback. |
| Mandatory positive Category Budgets | `category-configuration-draft.test.ts` verifies positive funding for suggested and custom Categories. `review.test.ts` verifies that adding a Category restores the Transaction draft and makes it assignable. |

Expense filters, pagination, stale-space results, editing and import-scoped lists also passed the mobile suite. Import recovery passed password retry, temporary-file cleanup, preserved drafts, frozen retry payloads, receipt hydration, status uncertainty, and acknowledgment before leaving recovery. No material deviation was seen in the captured states. At 360 dp and 130% text, the Expense controls wrap to two lines. Import selection and recovery retain the main actions. See `expenses-narrow.png`, `import-narrow.png` and `retry-narrow.png`. The confirmation total moves below the ring when larger type needs more room. These fixtures exercise the views with fictional records, without calling external identity or PDF services.
