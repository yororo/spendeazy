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

## Project checks

The `verify` command runs each project check. Each check writes a log under `.local/verify/runs/`.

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
