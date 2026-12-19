# Working in Spendeazy

One product, two independently built npm projects: a native mobile app and a REST API. This file owns repository policy; project `AGENTS.md` files add local guidance. Paths in project documents are relative to that project unless stated otherwise.

Use the [glossary](GLOSSARY.md) for domain terminology.

## Where to start

Read the guidance for each affected project, including when starting at the repository root. For cross-project work, read both.

| Task | Guidance |
| --- | --- |
| API | [API instructions](api/AGENTS.md) and their task-specific references |
| Mobile | [Mobile instructions](mobile-app/AGENTS.md) |
| Expo or EAS | [Mobile Expo skill](mobile-app/.agents/skills/expo-overview/SKILL.md) and the relevant sibling skill if automatic discovery misses it |
| UI or copy | [UX principles](mobile-app/design/UX_PRINCIPLES.md), [design tokens](mobile-app/design/DESIGN_TOKEN.md) and applicable active specs |
| Domain or contract | [Active specifications](openspec/specs/), relevant [product decisions](docs/adr/) and [API decisions](api/docs/adr/) |

Active specs and applicable decisions describe intended behavior. Check the [generated OpenAPI contract](api/docs/openapi.yaml) for shipped endpoints and [migrations](api/src/database/migrations/) for database constraints. Follow supersession notes in decisions. Archived changes, proposals and testing logs provide historical context. Surface discrepancies before relying on a disputed requirement.

When a decision changes, link the superseding decision from the earlier ADR. Label proposals with their status and link to accepted requirements once available. Keep observed results in dated testing logs. After syncing or archiving OpenSpec changes, run `node scripts/cli.mjs verify --only docs:links,docs:skills` to catch moved references.

## Project status

Project is currently in **ACTIVE DEVELOPMENT** status which means requirements are constantly changing and there are plenty of experimentations. There are no actual users yet - only developers and testers. The priority is to test and iterate quickly; edge cases can be deprioritized. Overall, basic security discipline should not be compromised.

## Running in Agent Cloud environments

- For **Codex Linux Cloud** - [Linux cloud validation](docs/agents/LINUX_CLOUD_VALIDATION.md)
- For **Cursor Cloud** - [Cursor Cloud environment](docs/agents/CURSOR_CLOUD_ENVIRONMENT.md)

## Local development and testing

Refer to [LOCAL_TESTING.md](docs/testing/LOCAL_TESTING.md) for testing setup, running, and troubleshooting. This is used by both humans and AI agents.

Use the [CLI](scripts/cli/README.md#project-checks) from the repository root. Run `node scripts/cli.mjs verify --scope api` or `node scripts/cli.mjs verify --scope mobile` for the affected project. For cross-project changes, run `node scripts/cli.mjs verify` for all standard checks.

During iteration, `--scope changed` selects checks by changed paths and `--fast` skips Docker checks. Report failures and skipped checks separately from passes. Verify native UI changes on device as described in the mobile guidance.

## External sharing

Keep plans and recaps local by default. Publish, share externally, submit tool feedback or enable telemetry only with explicit user authorization for that action. Keep credentials, private statements and financial screenshots out of shared artifacts. Prefer reviewed, pinned tool versions over `@latest` examples in skills.

## Behavior

If my suggestion conflicts with what you see in the code or data, say so and explain why. If you're unsure, investigate before you answer. If you were wrong, name the exact mistake and fix it.
