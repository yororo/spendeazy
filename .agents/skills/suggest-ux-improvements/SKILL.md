---
name: suggest-ux-improvements
description: Propose evidence-based before-and-after improvements for Spendeazy screens, flows or components. Use for UX recommendations and selective approval. For a scored mobile audit use review-mobile-ui.
---

# Review Spendeazy UX

Review the requested elements for concrete improvements to the user's experience. Do not implement improvements until the user approves the presented proposals.

## Scope and evidence

Work from the active Spendeazy checkout. Resolve these paths from its repository root and read their current contents on every review:

- `mobile-app/design/UX_PRINCIPLES.md`: what to show and how to keep the experience simple.
- `mobile-app/design/DESIGN_TOKEN.md`: visual values, component recipes, source mappings, and approved adaptations.

Read applicable `AGENTS.md` guidance. Keep these documents as the maintained source of truth rather than copying them into this skill. If the checkout or required documents cannot be found, request their location rather than substitute generic design advice.

Identify the requested screens/components and the user task each supports. Inspect the current implementation, relevant shared components, theme values, and supplied screenshots or design evidence. Use supplied design files or approved prototypes when available. Check applicable active specifications before making visual claims. Respect documented approved adaptations and explicit superseding refinements instead of recommending a return to older mockups. If the two guidance documents conflict, identify the conflict and ask the user before recommending the affected choice.

Use available native visual/interaction evidence when practical, with fictional or sanitized data. Source inspection supports code-based findings but does not establish rendered appearance, contrast, focus behavior, or native accessibility acceptance. State the evidence used and material limitations. Do not invent observations from screenshots or code paths you have not inspected. Ask for missing scope only when it cannot reasonably be inferred.

## Judge improvements

Evaluate the relevant journey and states, including loading, empty, error, disabled, and destructive states where applicable. Consider next-action clarity, unnecessary decisions or taps, hierarchy, recovery, accessibility, and consistency with shared patterns. Assess light/dark themes, narrow screens, text scaling, keyboard/safe-area clearance, and modal focus/dismissal when relevant.

Explore alternatives that simplify the user task. Follow the current UX principles, accessibility requirements and semantic tokens. Preserve necessary warnings, confirmations and accessible names.

Recommend a change only when evidence connects the current behavior to a meaningful user benefit and the proposed treatment improves the tradeoff. Distinguish usability issues from personal aesthetic preferences. Do not manufacture findings, fill a quota, broaden the assignment, or propose extra controls/copy without a clear need. A documented pending native check alone is not a confirmed defect. Put material unanswered verification questions outside the recommendation table.

Rate impact by user benefit, not implementation effort:

- **High:** removes a task blocker, serious misunderstanding, inaccessible essential action, or substantial risk of an unintended action.
- **Med:** meaningfully improves a recurring interaction, discoverability, comprehension, or recovery while the task remains possible.
- **Low:** a smaller, evidenced improvement to scanning, clarity, or consistency with limited effect on task completion.

## Present for approval

Briefly identify the reviewed scope and evidence, then present only justified recommendations ordered by impact. Give proposals stable IDs for selective approval. Use this table:

| ID | Element | Before (current) | After (proposed change) | UX rationale and guidance | Impact |
| --- | --- | --- | --- | --- | --- |

Describe actual current behavior and a concrete replacement. Explain the benefit to the user's task and cite the relevant guidance section and implementation/design evidence with useful links. Use High, Med, or Low for impact. Note important tradeoffs or shared-component effects in the affected row. Consolidate duplicate findings across elements while naming the affected locations.

If no improvements are justified, say so plainly and identify the scope reviewed; omit the empty table and approval request. Distinguish that conclusion from insufficient evidence, and state material limits on the assessment. Do not suggest cosmetic churn as a fallback.

When proposals exist, ask which IDs the user approves, without starting implementation. Keep application code, design files, tokens, dependencies, and configuration unchanged during review. A request to review or suggest fixes, even if it mentions implementation, does not skip presenting proposals and obtaining approval first. If approval arrives later, implement only the approved scope under applicable repository guidance; new or materially changed proposals require approval before implementation.
