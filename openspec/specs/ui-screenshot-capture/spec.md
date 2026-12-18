# ui-screenshot-capture Specification

## Purpose

Collect verifiable Android emulator screenshots across screen states and display settings while preserving the local environment.

## Requirements

### Requirement: Select a capture matrix
The CLI SHALL capture one or more registered scenarios on one selected Android emulator in light, dark or both themes with optional width in dp and font scale. It MUST reject invalid selections and unsupported targets before mutation.

#### Scenario: Capture enlarged text
- **WHEN** Spending and Categories are requested in both themes at 360dp and font scale 1.3
- **THEN** four distinct captures are requested in scenario order with light before dark and each successful result confirms the effective settings

#### Scenario: Ambiguous target
- **WHEN** multiple emulators are available without an explicit selection
- **THEN** the command fails with guidance to select a serial and leaves devices unchanged

### Requirement: Accept only verified fixture frames
The CLI MUST wait for the requested scenario, theme and display settings to be ready within a bounded timeout. It SHALL reject stale frames, foreground loss and unexpected exits.

#### Scenario: Stale or unrelated screen
- **WHEN** the previous scenario remains visible until timeout or Android returns to the launcher during capture
- **THEN** no image for that request is saved and the result identifies the failure

### Requirement: Local review evidence
The CLI SHALL keep each run in a separate Git-ignored local directory with full PNGs, thumbnails, a labeled contact sheet for successful images and a JSON manifest. JSON mode SHALL report per-request outcomes, device, effective settings, artifact paths and cleanup status. Any failed capture, artifact generation or cleanup MUST yield a nonzero exit.

#### Scenario: Partial run
- **WHEN** the first capture succeeds and the second times out
- **THEN** the first image remains available, the manifest identifies the failure and the command exits unsuccessfully

### Requirement: Restore the environment
The runner SHALL preserve original display overrides and unrelated resources, prevent concurrent changes on the same emulator and clean up owned resources on success, failure or cancellation. It SHALL provide an idempotent restore command for interrupted runs.

#### Scenario: Cancel with existing overrides
- **WHEN** a run changes a custom density and previously unset font scale and is interrupted normally
- **THEN** the custom density and absent override are restored and previously running services remain available

#### Scenario: Recover after forced termination
- **WHEN** a developer restores an interrupted run on its verified emulator
- **THEN** pending changes are undone and a second restore makes no changes

#### Scenario: Refuse unsafe recovery
- **WHEN** the device identity differs, another run owns the target or a setting has been changed independently
- **THEN** the runner reports the conflict without overwriting the conflicting state and preserves recovery information
