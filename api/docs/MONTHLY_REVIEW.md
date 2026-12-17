# Monthly Review API examples

The routes below extend `/api/v1/users/me/spaces/{spaceId}/reporting/monthly-review`. Send the signed-in user's bearer token. Space membership is checked for every request. A Space the caller cannot read returns HTTP 404. Archived Spaces can be read, and explicit writes are rejected.

- `GET /months` returns month options newest first, including the current Manila calendar month. Use `latestCompleteMonth` for the default review when it is present. For example, August can be in progress, July incomplete and June complete, yielding `currentMonth: "2026-08"` and `latestCompleteMonth: "2026-06"`.
- `GET /2026-06` returns a revision, review status, coverage, Category facts and Findings. Recorded actual `"990.00"` against allocation `"1000.00"` yields variance `"-10.00"`. Incomplete coverage includes dated account gaps. An updated review includes the previous acknowledgement and the material differences under `changes`.
- `PUT /2026-06/acknowledgement` accepts `{"revision":"<64-character revision from the selected review>"}`. It returns the reviewed state when the revision still matches and the month is complete. A stale revision or partial month yields a conflict. A repeated acknowledgement of the current revision returns the same acknowledgement.
- `GET /2026-06/categories/8?window=12` loads Category investigation. History is chronological and carries coverage for each month. Selected-month Expenses are ordered by amount, largest first. Omit `window` for six months or use `window=ytd` for the selected month's year through that month.
- `GET /habits` returns ongoing commitments, available suggestions, history and dismissals. Use `POST /habits/accept` or `POST /habits/dismiss` with `{"categoryId":"8","month":"2026-06"}`, where the month is the suggestion's `firstIdentifiedMonth`. Use the same shape on `POST /habits/initiate` with the selected finding's month. `PUT /habits/12/discontinuation` with `{}` ends the identified commitment. Refresh the habit list after a write to obtain evaluated progress.

See the generated [OpenAPI contract](openapi.yaml) for response fields and errors.

Use the report's `assessment` to choose the lead result. When total spending is within plan and a Category overruns, `category-overrun` puts the largest peso excess first. When total spending exceeds the plan, use `total-exceeded`.
Incomplete coverage returns `provisional`.

Findings list Critical overruns by peso excess, then Attention findings for unscheduled spending, exact limits, the single grouped near-limit warning and rising spending, followed by underuse opportunities. Read `explanations` in
the same order as `categoryIds`. Keep any habit suggestion with the matching Category finding. A rising spending pattern requires four adjacent Complete Months and omits Exceptional Expenses. A Category's `comparison` carries separate recorded actuals, allocations, Expense counts and averages for the adjacent prior Complete Month. A coverage gap returns `null`.

Mark a recorded Expense from an authorized Space with `PATCH /api/v1/users/me/spaces/{spaceId}/expenses/{expenseId}` and
`{"exceptional":true,"expectedRevision":"3"}`. Use the current Expense revision and send `false` to clear the mark. Refresh the affected review and habits after the edit. An Exceptional Expense remains visible in investigation and counts toward spending and Budget variance. Habit evidence omits its amount. An Excluded Transaction is omitted during Statement Import confirmation and never becomes an Expense.
