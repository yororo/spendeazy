# Spendeazy

Spendeazy is a personal-finance application for recording positive Expenses, reviewing statement Transactions, and planning spending with Category Budgets. Financial data is separate within Personal and Shared Spaces.

## People and Spaces

**User**:
The authenticated person using Spendeazy, with one sign-in identity, a private Personal Space, and membership in at most one active Shared Space.
_Avoid_: API User, internal user, account holder

**Space**:
The separate financial context to which Expenses, Categories, Budgets, Category Rules and Committed Statement Imports belong.
_Avoid_: Account, ledger, workspace

**Personal Space**:
A Space accessible only to its User, whose financial data remains separate from Shared Spaces.
_Avoid_: Individual account, private account

**Shared Space**:
A Space created when an invitation is accepted, in which two Users have equal authority to manage shared financial data.
_Avoid_: Shared account, family account, household account

**Archived Shared Space**:
A former Shared Space preserved as read-only history for its surviving members after either leaves or deletes their identity. It does not count toward a User's active Shared Space limit and cannot be reopened.
_Avoid_: Deleted Space, abandoned account

**Shared Space Invitation**:
A pending offer to form a Shared Space, reviewed and explicitly accepted by a signed-in User who has its Invite Code.
_Avoid_: Account invitation, membership link

**Invite Code**:
A shareable code identifying a Shared Space Invitation; possession allows review, not automatic membership.
_Avoid_: Email invitation link, invitation token

**Deleted User**:
A former User whose identity and Personal financial data have been removed, while their contribution to retained Shared history is attributed to Deleted user. Registering again does not restore their former access or attribution.
_Avoid_: Former payer, anonymous member

## Expenses and history

**Expense**:
Positive spending recorded manually or saved by confirming an included statement Transaction, with a date, description and Category. An Expense belongs to one Space and is distinct from the parsed Transaction that may have produced it.
_Avoid_: Spending record, Transaction, Statement Entry

**Transaction**:
Parsed statement activity, including purchases, outgoing transfers, payments, refunds, credits and cash-ins. Reviewing a Transaction does not create an Expense; only included eligible spending becomes an Expense on confirmation.
_Avoid_: Expense, Statement Entry, saved Transaction

**Added By**:
The User who originally recorded an Expense manually or confirmed it through Statement Import. Attribution is unchanged by later edits and does not identify who paid.
_Avoid_: Owner, payer

**Financial Account**:
An individual card or wallet associated with a Space and its Statement Imports. Two cards from the same provider are separate Financial Accounts even when their statement formats match.
_Avoid_: Space, payment owner, provider

**Expense Activity**:
The retained record of an Expense's creation, changes and deletion, including who acted and when. Edits retain the values before and after the change; display names follow the current person and Category names.
_Avoid_: Budget history, bank activity

**Deleted Expense**:
An Expense removed from active lists and spending totals but retained with its Activity and original provenance for inspection. It cannot be restored at launch.
_Avoid_: Excluded Transaction, erased Expense

**Home**:
The starting view for a Space's monthly spending review. It defaults to the latest complete calendar month and allows review of other months, including the current month.
_Avoid_: Spending Overview, Overview page

**Spending Habit**:
A suggested or accepted change in spending for one Category in a Space. Each Category can have one ongoing commitment, shared by both members in a Shared Space.
_Avoid_: Budget Alert, daily task

**Habit Baseline**:
The Category's spending in the latest Complete Month available when a Spending Habit was accepted.
_Avoid_: Previous month

**Habit History**:
The record of commitments that ended because the objective was achieved (Resolved), a revised allocation held (Budget Adjusted), or the household stopped the commitment (Discontinued). A suggestion declined before acceptance is recorded separately as Dismissed.
_Avoid_: Completed habits

**Budget Recalibration**:
A return to within Budget explained by an increased allocation. Spending may still have risen.
_Avoid_: Spending reduction

**Appearance**:
The light or dark presentation selected through Light, Dark or System, with System following the device's appearance.
_Avoid_: Theme, selectable style

## Categories and planning

**Category**:
A Space-owned spending classification assigned to Expenses and used across analysis, budgeting and statement review. Every Category requires a Budget greater than ₱0.
_Avoid_: Tag, label, Budget Category

**Category Color**:
A Category's visual identifier, used consistently including for historical Expenses and retained when renamed. Multiple Categories may share a Category Color.
_Avoid_: Expense color, chart color

**Inactive Category**:
A Category retired from new Expense assignments, rule matching, planning and Budget checks while retaining its historical Expenses, Budget and Rules. Existing Expenses may be corrected without changing it, and its settings may be maintained before reactivation.
_Avoid_: Deleted Category, archived Category

**Default Category**:
A Category a User selects from the suggested catalog and activates with a positive Budget. Default describes its origin only; later catalog changes do not alter existing Spaces' Categories.
_Avoid_: System category, built-in category

**Budget**:
A positive amount assigned to a Category for each occurrence of its schedule, which can cover every month, one month each year or selected months each year. Each version has an effective date so historical reviews use the limit applicable at the time.
_Avoid_: Allowance, savings pot, Budget Category

**Reporting Period**:
The inclusive date range selected for Expense reporting, such as a six-month window, a calendar year or year to date. Budget checks apply to individual calendar months.
_Avoid_: Active month, Budget recurrence

**Scheduled Allocation**:
A single occurrence of a Budget in a calendar month. Occurrences falling in the same month count together for that Category but remain individually adjustable, movable, skippable and restorable without changing the recurring schedule.
_Avoid_: Annual limit, rollover

**Skipped Allocation**:
A scheduled occurrence intentionally omitted from the monthly plan. Any spending for that Category in the absence of another allocation is Unscheduled Spending.
_Avoid_: Zero Budget, Inactive Category

**Planned**:
The sum of Scheduled Allocations for the months included in a comparison.
_Avoid_: Prorated cap, historical Budget

**Over Budget**:
A Category whose actual Expenses exceed a positive allocation for the month. Spending exactly equal to the limit is not Over Budget.
_Avoid_: Above plan, projected breach

**Nearing Budget**:
A Category whose actual Expenses reach its warning threshold and remain below 100% of its allocated amount for the month. The threshold defaults to 90% and can vary by Category.
_Avoid_: Projected breach, Over Budget

**At Budget Limit**:
A Category whose actual Expenses equal its positive monthly allocation exactly.
_Avoid_: Over Budget, rounded-to-limit

**Budget Alert**:
A notice that recorded Expenses in a Space meet a condition that warrants attention for a Category's Budget in the applicable calendar month. It remains applicable while the condition holds, even after a User reviews it.
_Avoid_: Task, to-do, reminder

**Persistently Underused**:
A Category with spending below 50% of its allocation in each of at least two consecutive complete calendar months with positive allocations. Irregular Categories can be exempted.
_Avoid_: Savings, surplus cash

## Monthly review

**Financial Finding**:
A spending observation in a Space's monthly review, classified as Critical, Attention or Opportunity. Related evidence and any suggested Spending Habit belong to the same finding.
_Avoid_: Notification, Budget Alert

**Exceptional Expense**:
An Expense a User identifies as unusual. It counts toward actual spending and Budget comparisons but is excluded from behavioral pattern detection.
_Avoid_: Excluded Transaction

**Unscheduled Spending**:
Spending in a Category during a month with no Scheduled Allocation for that Category. It counts toward the month's actual spending and warrants review without a utilization percentage.
_Avoid_: Unbudgeted Expenses, Category overrun

**Expected Source**:
An individual Financial Account expected to contribute records to a Space from its coverage start month through its optional end month. Manual cash Expenses count toward spending without requiring statement coverage.
_Avoid_: Provider, Account

**Manual Coverage Confirmation**:
A User's acknowledgement that a specific gap in one Financial Account's statement coverage is accounted for. It remains distinct from coverage established by statement evidence.
_Avoid_: Verified statement

**Complete Month**:
A finished calendar month in a Space with full coverage across all Expected Sources, established through statements or explicit User confirmation.
_Avoid_: Fully categorized month

**Reviewed Month**:
A Complete Month whose results the household has explicitly acknowledged. Findings can remain open and recommendations are optional.
_Avoid_: Resolved month

**Updated Month**:
A previously Reviewed Month with material changes to its results since the last acknowledgement. The prior review remains part of its history.
_Avoid_: Incomplete Month

**Incomplete Month**:
A finished calendar month with a known gap in expected coverage.
_Avoid_: Unconfirmed Month

**Unconfirmed Month**:
A finished calendar month whose coverage cannot be established and has no known gap.
_Avoid_: Incomplete Month

**Month in Progress**:
The current calendar month, whose recorded spending is provisional.
_Avoid_: Complete Month

## Statement Import

**Statement Import**:
The Select file, Update and Confirm workflow that reviews supported statement Transactions and saves included eligible spending as Expenses.
_Avoid_: Upload, transaction import

**Committed Statement Import**:
The immutable provenance of a successfully confirmed Statement Import, including original evidence, confirmation totals, importer and destination Space. Later Expense edits or deletion do not rewrite that record.
_Avoid_: Parsed statement, review draft

**Supported Statement**:
A financial statement in a recognized provider and account format whose extracted activity can be compared with its control totals. A reconciliation warning does not prevent confirmation.
_Avoid_: Verified bank record, guaranteed-correct PDF

**Statement Type**:
The kind of Supported Statement: Credit Card or E-Wallet, distinct from its provider and account format.
_Avoid_: Provider, Account Type

**Transaction History Period**:
The inclusive date range covered by an E-Wallet statement's activity.
_Avoid_: Statement Date

**Unmapped Transaction**:
A parsed Transaction awaiting a Category assignment, including one whose applicable Rules identify different Categories. Every included Transaction must have an active Category before confirmation.
_Avoid_: Saved Uncategorized Expense, unknown Category

**Excluded Transaction**:
A parsed Transaction kept visible in review but omitted from confirmation's Expense count and totals. Automatically excluded payments, refunds, credits and cash-ins cannot become Expenses through review controls.
_Avoid_: Deleted Expense, ignored row

**Bulk Category Assignment**:
A manual assignment of one Category to multiple selected Transactions within an import draft. It is distinct from remembering a Category Rule for future imports.
_Avoid_: Bulk Rule, automatic merchant mapping

**Category Rule**:
A Space-owned association between a description pattern and a Category, evaluated using Exact or Contains matching during Statement Import. Matching ignores case, normalizes whitespace and excludes inactive Categories.
_Avoid_: Category mapping, remembered mapping

**Exact Rule**:
A Category Rule matching the entire normalized Transaction description, taking precedence over Contains Rules.
_Avoid_: Full-text rule

**Contains Rule**:
A Category Rule matching a normalized substring, including within a word, with punctuation remaining significant.
_Avoid_: Keyword rule, fuzzy rule

**Ambiguous Category Match**:
A match identifying multiple distinct Categories after Exact precedence is applied, leaving the Transaction Unmapped until manually assigned.
_Avoid_: Guessed Category, multiple matching rows

**Exact File Duplicate**:
A statement file whose content hash matches a Committed Statement Import in the destination Space. It is an overridable warning; an intentional reimport is distinct from retrying one confirmation.
_Avoid_: Forbidden statement, idempotent retry

**Probable Duplicate**:
A reviewed Transaction whose fingerprint matches another reviewed row or an imported Expense in the destination Space. It is an overridable review signal, not proof that the spending is identical.
_Avoid_: Proven duplicate, automatically removed Expense
