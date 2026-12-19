# Review spending against scheduled monthly allocations

This decision supersedes the optional retrospective current Budget in the [mobile Expense decision](0004-mobile-expense-domain-and-contract.md). The [Scheduled Budgets specification](../../openspec/specs/scheduled-budgets/spec.md) defines schedule revisions, occurrence exceptions and warning settings.

The household needs one monthly comparison that accounts for predictable large payments such as annual insurance. Every Category requires a positive, effective-dated Budget scheduled every month, once a year or in selected months. Each occurrence contributes its full amount to the applicable month, avoiding artificial overruns from dividing annual bills by twelve and the need to reconcile separate annual and monthly limits.

Moving one occurrence changes the affected months without changing the recurring schedule. Spending outside the schedule counts toward actual spending and appears as Unscheduled Spending until the household moves an allocation or corrects the Expense.
