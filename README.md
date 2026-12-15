# Spendeazy

Spendeazy is a personal-finance app for Android and iPhone. 

## Local development

Follow [first-time setup](docs/testing/LOCAL_TESTING.md#first-time-setup), then run these commands from the repository root in PowerShell or Bash.

```sh
node scripts/cli.mjs doctor
node scripts/cli.mjs stack up
node scripts/cli.mjs stack status
```

When finished, run `node scripts/cli.mjs stack down`. For API-only startup, diagnostics and verification, see the [CLI reference](scripts/cli/README.md).

## Projects

| Project | Purpose | Guidance |
| --- | --- | --- |
| `mobile-app/` | Expo and React Native native client | [Mobile setup](docs/testing/LOCAL_TESTING.md), [agent guidance](mobile-app/AGENTS.md) |
| `api/` | NestJS REST API and PostgreSQL persistence | [API setup](api/README.md), [architecture](api/ARCHITECTURE.md) |
