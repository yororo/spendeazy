# Design

## Context

Expo Router loads the root layout with Clerk, session state and statement extraction. AnnualReportView already accepts report data and callbacks. The CLI already selects ADB devices and tracks managed processes. Reuse those boundaries.

## Goals / Non-Goals

Give developers an interactive preview and a repeatable Android capture workflow. Exclude physical devices, iOS automation, pixel-diff baselines, signed-in journey testing and changes to the running backend.

## Decisions

### Separate the fixture session from app startup

Keep expo-router/entry. Use a dedicated development Metro session with an explicit fixture flag and a compile-time development guard. Select the fixture root before initializing live providers or importing side-effectful session modules. A normal launch follows the existing path. Verify the release bundle excludes the fixture registry. Avoid a public route that could bypass authentication.

Keep a small static catalog under mobile-app/src/dev/fixtures with stable IDs and descriptions readable by Node. Map IDs to typed factories on the mobile side and test one-to-one coverage. Recreate fictional data, callbacks, clock and in-memory theme on every launch. Render the production screen, safe area and theme components. Seed Spending, Categories, Forecast and representative loading, empty and error states. No arbitrary component paths or executable input.

### Extend the repository CLI

Use an installed development build and the existing Android tooling. Select one booted emulator, accepting an explicit serial. Reuse device discovery and process ownership checks from scripts/cli. Run fixture Metro on a separate available port and clean up only owned resources.

```sh
node scripts/cli.mjs ui list --json
node scripts/cli.mjs ui preview --scenario annual-report.spending --theme dark
node scripts/cli.mjs ui capture --scenario annual-report.spending --scenario annual-report.categories --theme both --width 360 --font-scale 1.3 --json
node scripts/cli.mjs ui restore --serial emulator-5554
```

Preview stays interactive until stopped. Capture expands repeated scenarios in order, light before dark. Default to light and unchanged display settings. Width is in dp. Compute density from current pixel width and verify the effective dimensions after Android reconfiguration.

### Verify each frame

Send a fresh request ID and validated selection through the development launch channel. Wait for a matching native test marker after layout, fonts and fixture assets settle. Verify the app is foregrounded and the marker matches before and after taking the screenshot. Discard unverified bytes in memory. Bound the wait and fail on unexpected exits. Fixed delays alone previously allowed launcher captures.

Write full PNGs, thumbnails, a labeled contact sheet and a JSON manifest under ignored .local/ui/<run-id>/. Record device, request, effective settings, outcome, relative paths and cleanup status. Keep partial successes identifiable. Reuse available image tooling or scope any new dependency to development.

### Recover safely

Lock by emulator identity before mutation. Atomically journal the original overrides, including absent values, and owned resources before changes. Restore in reverse order on exit or cancellation. Retain failed recovery records. On explicit restore verify device identity, process ownership and expected overrides before replay. Refuse conflicts and unrelated devices. Remove the journal only after verified cleanup.

## Risks / Trade-offs

Android may restart the activity on density changes. Apply settings before requesting each scenario. A hard kill can prevent automatic cleanup, so surface the recovery command on the next run. Fixture callbacks simulate destinations and cannot prove production navigation. Reviewers still inspect text and layout visually.
