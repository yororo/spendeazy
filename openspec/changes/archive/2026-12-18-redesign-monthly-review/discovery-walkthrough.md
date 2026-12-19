# Monthly Review discovery walkthrough

Task 6.4 remains open. Neither household member has completed an observed session. Ten-second recognition, review comprehension, review duration, Statement Import duration and total elapsed time are unmeasured for both members. Design approval and developer checks establish the intended flow and support session preparation. [Design and acceptance checks](design.md#prototype-interpretation-and-end-to-end-checks)

## Prior evidence

On the Android emulator, the Home fixture surfaced Food’s overrun while total spending stayed within Budget. The Findings fixture exposed the Critical filter and navigated through Food to the largest purchase. A separate native stack check preserved the expanded row and scroll position on return. Coverage fixtures showed a complete month alongside a gap, and the Reports fixture preserved the sorted list and detail scroll position on return. These developer checks used fictional data and separately mounted fixtures. [Native comparisons](native-comparisons.md)

## Session setup

Run the same tasks separately with each household member. Reset to the same fictional Shared Space and app state before each session. Give each member the same sanitized statement file and let them use the app without hints. Record any intervention and whether the task was already complete. Use coherent records within each scenario and reset between the baseline, missing-statement and revised-Budget scenarios. The approved prototypes provide reference screens. Use the signed-in app for the timed Statement Import, with the supplied file already available and a fixture that reaches a Complete Month when it is imported. [Home reference](../../../../docs/home-design/manrope.html) · [Review journey](../../../../docs/home-design/README.md)

| Task and neutral prompt | Evidence to record |
| --- | --- |
| Opening recognition. “Looking at this month, what stands out, how did the household do overall, and what are you working on?” | Start when the Complete Month Home is visible. Record which points the participant identifies within ten seconds and the elapsed time for all three. Expect Food ₱4,500 over, ₱56,000 spent against ₱60,000 with ₱4,000 under Budget, and the displayed Food commitment. |
| Findings and investigation. “What needs attention? What drove it, and did you buy more often or spend more per purchase?” | Identifies four Critical findings out of 15, filters to them, opens Food, and uses the purchase list and adjacent complete-month evidence to explain the change. Record whether the same month and filter are present on return. |
| Coverage and import. “Which month can you rely on? What would you do about the later month?” | Identifies January as Complete and February as Incomplete, explains the missing statement and its effect on trust, and imports the supplied file. Describes January’s ₱4,000 as historical unused allocation. |
| Recalibration. “What happened to spending after the Budget changed?” | Explains that ₱12,500 against ₱10,000 followed by ₱13,000 against ₱15,000 is ₱500 more spending and now within the revised Budget. Identifies the commitment’s recalibration. |
| Reports. “Open a month from the Category comparison, then return to where you started.” | Reaches the selected month and returns to the same year, Category, sort and scroll position. |
| Timed household review. “Use the available statement and tell me what happened, what information you can rely on, and what you would change.” | Explains the overall result, main overrun and supporting evidence, reliable coverage, and one reasonable response such as a habit or allocation decision. Record completion without assistance and whether review time is under five minutes. |

Reset to the missing-statement scenario for the timed household review. Record four timestamps from one clock. Total time starts when the task is given with Home and the file available. Import starts when the participant opens Statement Import and ends when the result is available to review, including file selection, processing, matching and confirmation. The post-import review ends when the participant finishes their explanation. Report the post-import review interval against the five-minute target, the import interval separately and total elapsed time from the task prompt. If a step stalls, record the last reached step and any assistance alongside elapsed time.

## Independent participant scorecard

Record observed answers, times and interventions in each member’s column.

| Measure | Member 1 | Member 2 |
| --- | --- | --- |
| Recognition within ten seconds, points identified and time | Unmeasured | Unmeasured |
| Findings, purchase evidence and return context | Unmeasured | Unmeasured |
| Coverage interpretation and Statement Import completion | Unmeasured | Unmeasured |
| Revised Budget and commitment explanation | Unmeasured | Unmeasured |
| Reports return context | Unmeasured | Unmeasured |
| Review explanation and assistance | Unmeasured | Unmeasured |
| Post-import review time and under-five-minute result | Unmeasured | Unmeasured |
| Statement Import time | Unmeasured | Unmeasured |
| Total elapsed time | Unmeasured | Unmeasured |
