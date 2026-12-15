# Reusable Linux cloud validation

For a new cloud checkout, follow [cloud setup](../testing/LOCAL_TESTING_CLOUD.md): run
`bash scripts/cli/cloud/bootstrap.sh`, `source scripts/cli/cloud/env.sh`, then `node scripts/cli.mjs cloud validate`.
Run these commands from the repository root. They use ignored local
tool/cache directories. Standard validation needs Docker and uses fresh disposable
databases; it does not need Clerk/Google credentials or an Android device.
Use the optional Android setup only for native work. Do not claim native UI or
Google sign-in passed based on unit tests or bundle export.
