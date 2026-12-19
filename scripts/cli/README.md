# Spendeazy CLI

This tool starts the local stack. It also runs the same checks as CI.

Use Node 24.11.1. Run every command from the repository root. You need Docker for `stack` and for the `api:postgres` check.

```bash
node scripts/cli.mjs <command>
npm run cli -- <command>
```

Add `--help` after a command to print its options. Use `node scripts/cli.mjs` directly with `--json` for automation. Logs and help are plain text.

## doctor

`doctor` checks Node, Docker, Android tools, `.env.local` files, and ports.

```bash
node scripts/cli.mjs doctor
node scripts/cli.mjs doctor --scope api
```

`--scope` accepts `all`, `api`, or `mobile`. The default is `all`.

## stack

`stack` controls PostgreSQL, the API, the Android emulator, and Metro.

- `status` shows each service. Check `ready` in JSON for the last recorded target. A successful inspection can report a stopped stack.
- `up` starts the services. The command waits until each service is ready.
- `down` stops tracked processes and Compose PostgreSQL. It preserves data. A failed stop returns exit 1 and lists errors.
- `restart api` stops the API and starts it again.
- `restart metro` stops Metro and starts it again.
- `relaunch` runs `adb reverse` and opens the app.
- `logs <name>` prints the latest lines from one service log.
- `db-reset --yes` deletes the manual database and creates it again.

`up` options:

- `--target api` starts PostgreSQL and the API only.
- `--target mobile` is the default. It also starts the emulator and Metro. New emulator processes cold boot without loading or saving snapshots. Existing AVD data stays on disk.
- `--rebuild` builds the Android app before Metro starts.
- `--attach` keeps Expo in this terminal. Press Ctrl+C to stop Expo. The tool then stops the API and the emulator. PostgreSQL stays running.

`down` options:

- `--keep-db` leaves PostgreSQL running. Both shutdown modes stop the managed emulator, API and Metro.

`restart` options:

- `--migrate` runs API migrations before the API starts.
- `--prepare` builds the parser assets before Metro starts.
- `--rebuild` builds the Android app before Metro starts.

`logs` accepts `api`, `metro`, `emulator`, or `postgres`. `--tail N` sets how many lines to print. The default is 80.

`db-reset` runs migrations after it creates the database. End the Clerk session on the device. Then start a Clerk session again.

### Recovery

Run lifecycle commands one at a time. After an interrupted or failed startup, inspect `stack status` and use `stack down` for cleanup. PostgreSQL can remain running after startup fails.

If a PID cannot be verified (including state from older CLI versions), check the process and close it yourself if you recognize it. Retry shutdown. Close external emulators separately.

The CLI retries a timed-out ADB device query once (15 seconds per attempt). If ADB still times out, run a full `stack down` and check `adb devices -l` on the host. Wait for an offline device to reconnect or disappear before retrying. Use `stack logs metro` to check bundling. Service readiness does not confirm that a screen rendered or sign-in succeeded.

### Testing CLI changes

Run `node scripts/cli.mjs verify --only cli:unit` for isolated tests. For a live check, complete [local setup](../../docs/testing/LOCAL_TESTING.md#first-time-setup) and start from a stopped stack. These commands run migrations on the local development database. Check each result before continuing.

| Command from the repository root | Expected result |
| --- | --- |
| `node scripts/cli.mjs doctor` | Exit 0. Resolve any failures first. |
| `node scripts/cli.mjs stack up --json` | `status.ready` is true. Record the API, emulator and Metro PIDs. |
| Repeat the same `up` command | All three PIDs stay the same. |
| `node scripts/cli.mjs stack down` twice | Both calls exit 0. |
| `node scripts/cli.mjs stack status --json` | `ready` is false, `stateFile` is null and all four services are stopped. |

## Native UI fixtures

Use fixtures to review production mobile views with fictional data and a fixed initial state. The CLI can list scenarios offline. Preview and capture require the mobile development dependencies, Android Debug Bridge (ADB) on `PATH`, a booted Android emulator and an installed Spendeazy development build. See [Android development build setup](../../docs/testing/LOCAL_TESTING.md#4-metro-and-app). The fixture session uses its own Metro port and runs independently of PostgreSQL, the API and Clerk.

```bash
node scripts/cli.mjs ui list --json
node scripts/cli.mjs ui preview --scenario annual-report.spending --theme dark
node scripts/cli.mjs ui capture --scenario annual-report.spending --scenario annual-report.categories --theme both --width 360 --font-scale 1.3 --json
node scripts/cli.mjs ui restore --serial emulator-5554
```

Use `--serial` to select a booted emulator when several are available. Preview stays interactive until Ctrl+C. Capture preserves scenario order and runs light before dark when you select `both`. The default theme is light. Omit `--width` and `--font-scale` to keep the emulator's current settings. Width is in dp and a font scale of `1.3` means 130% text.

Preview and capture force-stop the running Spendeazy app on the selected emulator before opening the fixture session. Save any in-progress work first, since a force-stop discards unsaved in-memory state. After the fixture session ends, use `node scripts/cli.mjs stack relaunch` if the normal stack is running, or follow [daily startup](../../docs/testing/LOCAL_TESTING.md#daily-startup) to start it.

Open the labeled `contact-sheet.png` in the reported `.local/ui/<run-id>/` directory to compare verified frames. Inspect the full PNG for labels, totals and text wrapping. `manifest.json` and `--json` output report request IDs, device and effective settings, outcomes, artifact paths relative to the run directory, and cleanup status. Successful images remain available when a later request fails. Capture exits nonzero if a frame, artifact or cleanup fails. Git ignores the evidence directory.

After a forced termination or failed cleanup, run `ui restore --serial <serial>` on the same emulator. A successful restore can be repeated. If the CLI reports an ownership or emulator-setting conflict, review the identified state before retrying. The recovery record is kept until cleanup succeeds.

To register an Annual Report scenario, add a stable ID and description to [catalog.json](../../mobile-app/src/dev/fixtures/catalog.json) and a matching typed factory to [scenarios.ts](../../mobile-app/src/dev/fixtures/scenarios.ts). Use fixed fictional data and local callbacks, and cover the initial state and replay in the fixture tests. Simulated navigation exercises local interactions and callback wiring. Use a signed-in development session to test real destinations and authenticated journeys.

## Project checks

Install root development dependencies with `npm ci --ignore-scripts` for documentation checks and CLI tests. The `verify` command runs each project check. Each check writes a log under `.local/verify/runs/`.

```bash
node scripts/cli.mjs verify
node scripts/cli.mjs verify --list
```

- `--scope all` runs every standard check. This is the default.
- `--scope api` runs the API checks only.
- `--scope mobile` runs the mobile checks only.
- `--scope changed` runs the checks that match the files you changed.
- `--fast` skips checks that need Docker.
- `--only <ids>` runs the named checks only.
- `--skip <ids>` does not run the named checks.
- `--serial` runs one check at a time.
- `--with-bundle` also runs the Android export check.
- `--with-migration-image` also runs the migration image check.

`<ids>` is a comma-separated list of check names. `verify --list` prints those names.

The `api:postgres` check starts a temporary PostgreSQL container. The command deletes that container when the check ends. This check does not use the manual database.

### Documentation and skills

Run `node scripts/cli.mjs verify --only docs:links,docs:skills` from the repository root. Both checks run in CI, including documentation-only changes, and in `--scope changed` when paths change. They include tracked and non-ignored new files. Stage new targets before committing.

- `docs:links` checks relative Markdown links and images, Markdown heading fragments and documented npm scripts. Historical transcripts and skill examples are exempt from script checks. External URLs and HTML application fragments are outside this check.
- `docs:skills` checks skill metadata, local resources, mirrored OpenSpec content and installation records. Lockfile checks validate provenance fields only. See [skill ownership and updates](../../docs/agents/SKILLS.md) for local adaptations and generated files.

## Cloud and CI

For Linux x86_64, follow the [cloud setup guide](../../docs/testing/LOCAL_TESTING_CLOUD.md).
Bash installs Node and sets up the current shell. After setup use
`node scripts/cli.mjs cloud validate` for isolated validation or
`node scripts/cli.mjs cloud android --accept-licenses` for optional Android tooling after reviewing the licenses.

Run `node scripts/cli.mjs ci release-gates` locally to check workflow requirements.
GitHub Actions uses `ci documentation-changes`, `ci release-plan` and `ci migrate-api`.
The migration command runs an Azure job with deployment credentials. For local migrations use `stack restart api --migrate`.

## Exit codes

- `0` means the command succeeded.
- `1` means a check failed or a runtime error occurred.
- `2` means the arguments are invalid or a local file has a wrong value.
- `3` means you must stop. A Clerk or Google value is missing, or another process holds a required port.

Do not stop a process that this tool does not own. Report exit code 3 and wait.

## Files

The tool writes stack state and service logs under `.local/stack/`. Git ignores `.local/`.
