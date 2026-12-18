# Proposal

## Why

Checking Annual Reports required temporarily replacing the Expo entry point and manually driving an emulator. Enlarged text exposed word breaks that renderer tests missed. Developers need a repeatable way to reproduce these states and inspect them safely.

## What Changes

- List and launch named, fictional screen scenarios in development without signing in or editing the checkout.
- Capture Android emulator screenshots across themes and display settings through the existing CLI.
- Produce local review sheets and machine-readable results. Restore changed settings after failures and interruptions.

## Capabilities

### New Capabilities

- `native-ui-fixtures` — deterministic, isolated rendering of registered mobile screens.
- `ui-screenshot-capture` — Android emulator capture, evidence generation and recovery.

### Modified Capabilities

None.

## Impact

Affects mobile development startup, test fixtures, the repository CLI and local testing documentation. Uses Metro and ADB. No REST API, database or production navigation changes.
