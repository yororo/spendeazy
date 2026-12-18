# Tasks

## 1. Fixture runner

- [x] 1.1 Define the catalog, typed scenario factories and validated launch request. Test unique IDs, catalog coverage and invalid inputs.
- [x] 1.2 Add an opt-in development root with isolated providers and a request-specific readiness marker. Verify normal startup and release bundle exclusion.
- [x] 1.3 Register Spending, Categories, Forecast, loading, empty and error examples. Test replay after interaction, both themes and absence of live data access or persisted changes.

## 2. CLI and emulator lifecycle

- [x] 2.1 Add ui list, preview, capture and restore parsing, help and JSON output. Test offline listing, ordered matrix expansion and invalid arguments.
- [x] 2.2 Reuse Android discovery and process management for serial selection, exclusive ownership, isolated Metro startup and interactive preview. Test ambiguous targets and pre-existing services.
- [x] 2.3 Journal original settings and owned resources, apply and verify display overrides, and implement cleanup and explicit restore. Test cancellation, forced termination, conflicting state and repeated recovery.

## 3. Capture and evidence

- [x] 3.1 Verify readiness and foreground identity around each screenshot. Test timeouts, stale requests, activity restarts and launcher exits without retaining unrelated images.
- [x] 3.2 Generate local PNGs, thumbnails, contact sheet and manifest. Test separate runs, partial success, JSON output, Git exclusion and failure exit codes.

## 4. End-to-end verification and documentation

- [x] 4.1 Run CLI and mobile tests, type checks and lint. Repeat the Android capture matrix at default settings and 360dp with 130% text in both themes. Inspect labels and totals, confirm restore after interruption and verify the checkout and existing services remain unchanged.
- [x] 4.2 Document prerequisites, commands, scenario registration, evidence interpretation and recovery in scripts/cli/README.md and docs/testing/LOCAL_TESTING.md. Explain the limits of simulated navigation.
