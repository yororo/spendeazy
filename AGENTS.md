# Working in Spendeazy

One product, two independently built npm projects: a native mobile app and a REST API. This file owns repository policy; project `AGENTS.md` files add local guidance. Paths in project documents are relative to that project unless stated otherwise.

The [GLOSSARY](GLOSSARY.md) defines the ubiquitous language used throughout the app. Use these terminologies whenever appropriate for precision of language.

## Project status

Project is currently in **ACTIVE DEVELOPMENT** status which means requirements are constantly changing and there are plenty of experimentations. There are no actual users yet - only developers and testers. The priority is to test and iterate quickly; edge cases can be deprioritized. Overall, basic security discipline should not be compromised.

## Running in Agent Cloud environments

- For **Codex Linux Cloud** - [Linux cloud validation](docs/agents/LINUX_CLOUD_VALIDATION.md)
- For **Cursor Cloud** - [Cursor Cloud environment](docs/agents/CURSOR_CLOUD_ENVIRONMENT.md)

## Local development and testing

Refer to [LOCAL_TESTING.md](docs/testing/LOCAL_TESTING.md) for testing setup, running, and troubleshooting. This is used by both humans and AI agents.

The deterministic CLI at [scripts/cli](scripts/cli/README.md) is the preferred way to operate the local environment.

## Behavior

If my suggestion conflicts with what you see in the code or data, say so and explain why. If you're unsure, investigate before you answer. If you were wrong, name the exact mistake and fix it.
