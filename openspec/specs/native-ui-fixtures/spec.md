# native-ui-fixtures Specification

## Purpose

Let developers reproduce mobile screen states with fictional data independently of authentication and backend availability.

## Requirements

### Requirement: Discover and preview scenarios
The CLI SHALL list stable scenario IDs and descriptions offline in text and JSON. Preview SHALL launch a registered scenario interactively in light or dark theme without editing tracked files.

#### Scenario: Discover available screens
- **WHEN** a developer lists scenarios without an emulator or API
- **THEN** the list includes Annual Report Spending, Categories and Forecast and examples of loading, empty and error states

#### Scenario: Inspect a production view
- **WHEN** a developer previews annual-report.spending in dark mode
- **THEN** the production Spending view renders in dark mode with working local interactions and no sign-in prompt

#### Scenario: Reject unknown input
- **WHEN** an unregistered ID or unsupported theme is supplied
- **THEN** the command fails before launching or changing the device and identifies the invalid input

### Requirement: Repeatable isolated state
Each launch SHALL start from fixed fictional data, time and initial selections. Fixtures SHALL neither access live accounts or APIs nor persist changes to normal app data or preferences.

#### Scenario: Replay after interaction
- **WHEN** a developer changes the selected year and relaunches the same fixture
- **THEN** the original year and totals return and normal app preferences remain unchanged

### Requirement: Development access only
Fixture rendering MUST require explicit development activation. Production builds MUST exclude fixture data and entry points.

#### Scenario: Ordinary startup
- **WHEN** a development build starts without fixture activation
- **THEN** normal authentication and routing apply

#### Scenario: Attempt activation in release
- **WHEN** a fixture request reaches a release build
- **THEN** the app cannot expose fixtures or bypass authentication
