# Working in Spendeazy

One product, two independently built npm projects: a native mobile app and a REST API. This file owns repository policy; project `AGENTS.md` files add local guidance. Paths in project documents are relative to that project unless stated otherwise.

The [GLOSSARY](GLOSSARY.md) defines the ubiquitous language used throughout the app. Use these terminologies whenever appropriate for precision of language.

## Project status

Project is currently in **ACTIVE DEVELOPMENT** status which means requirements are constantly changing and there are plenty of experimentations. There are no actual users yet - only developers and testers. The priority is to test and iterate quickly; edge cases can be deprioritized. During code changes or design considerations, prefer the simpler approach that does not have major compromises. Overall, basic security discipline should not be compromised. 

## Running in Agent Cloud environments

- For **Codex Linux Cloud** - [Linux cloud validation](docs/agents/LINUX_CLOUD_VALIDATION.md)
- For **Cursor Cloud** -  [Cursor Cloud environment](docs/agents/CURSOR_CLOUD_ENVIRONMENT.md)

## Local development and testing

Refer to [LOCAL_TESTING.md](docs/testing/LOCAL_TESTING.md) for testing setup, running, and troubleshooting. This is used by both humans and AI agents.

The deterministic CLI at `scripts/cli.mjs` (also `npm run cli -- ...`) is the preferred way to operate the local environment. It works identically from PowerShell, Bash, and Linux:

- `node scripts/cli.mjs doctor` — preflight checks for tools, `.env.local` settings, and ports. Exit code `3` means a stop condition (missing secrets or an unrecognized process holding a port): stop and ask the user.
- `node scripts/cli.mjs stack status|up|down|restart|relaunch|logs|db-reset` — local stack lifecycle. `stack up` exits once healthy; add `--attach` for an interactive Expo session.
- `node scripts/cli.mjs verify` — CI-parity verification with a disposable PostgreSQL container and ten isolated databases. Use `--fast` for the inner loop, `--scope changed` to run only checks affected by the working tree, and `--json` for machine-readable results.

Use the unified deterministic CLI (`node scripts/cli.mjs` or `npm run cli --`) for preflight (`doctor`), local stack lifecycle (`stack status|up|down|restart|relaunch|logs|db-reset`), and CI-parity verification (`verify [--scope all|api|mobile|changed] [--fast] [--json]`).
