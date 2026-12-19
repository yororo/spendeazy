# Mobile agent guidance

This project is the native Android/iPhone client.

## Coding standards

Refer to [coding standards](CODING_STANDARDS.md).

## Validation

For mobile code changes, run `node scripts/cli.mjs verify --scope mobile` from the repository root. Report any checks that could not run.

For UI changes, inspect the affected screen on an available native target against the UX checklist and design tokens. Exercise changed interactions and animations. Report anything not visually verified.

## Expo and React Native APIs

Apply the [repository sharing policy](../AGENTS.md#external-sharing) to all Expo and EAS skills, including their feedback examples. A failed task or a useful skill does not authorize submitting feedback. Sanitize any authorized report and follow the [evaluation candidate procedure](.agents/skills/expo-skill-feedback/SKILL.md#eval-candidates-tasks-that-broke-the-model) for agent failures.

Expo changes between SDK releases. Before adding or changing Expo/EAS/React Native APIs, read the version matching `expo` in `package.json` at `https://docs.expo.dev/versions/v<major>.0.0/`. For other Expo topics, use the official `https://docs.expo.dev/llms.txt` index and follow its current documentation.

## Navigation and native builds

- Use Expo Router. Routes live in `src/app/`; place reusable components and logic elsewhere.
- If `ios/` and `android/` are absent, Expo generates them. Do not edit generated native projects by hand; use app config and config plugins.
- Follow the [manual runbook](../docs/testing/LOCAL_TESTING.md) for parser asset preparation, Android builds, Expo reload/rebuild decisions and physical iPhone setup. Expo Go is not the native validation target.
- Do not add browser scripts, web-specific platform files, `react-native-web`, or browser CI gates. The bundled parser's WebView is an internal native component, not a browser client.

## API and identity boundaries

Mobile documents describe API features by the exposed endpoints in the [OpenAPI contract](../api/docs/openapi.yaml), the source of truth for shipped API behavior. API source paths and code stay in the API project.

Document new `.env.example` settings in the [first-time setup guide](../docs/testing/LOCAL_TESTING.md#first-time-setup). Never use production financial data.

## Parser and privacy

PDF selection, unlocking, extraction, provider interpretation and Category Rule matching stay on-device. Do not upload statements/passwords or add remote parsing/Category Suggestions. Preserve selected engine stream order. Use fictional, sanitized fixtures in checked-in tests; keep private documents, passwords, raw text and financial screenshots out of Git and issue comments.

## Visual design

Read [UX_PRINCIPLES.md](design/UX_PRINCIPLES.md) before any UI or copy change, including animations.

Use the design tokens in [theme.ts](src/constants/theme.ts) as the source of truth for visual values. Follow [DESIGN_TOKEN.md](design/DESIGN_TOKEN.md) when applying them.

## Users

The [USER_PERSONA](USER_PERSONA.md) describes the target users of this application. Refer to it when challenging existing/future features and coming up with the UX design.
