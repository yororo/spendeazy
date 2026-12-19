# Default local workflow

This guidance is shared by `/visual-plan` and `/visual-recap`.

<!-- SHARED-CORE:local-files START -->

Store and validate plan and recap content locally by default. Do not send source,
diffs, rendered assets, or plan content to external services without the user's
explicit authorization. That also applies to external sharing and PR posting.

CLI examples below show subcommands. Run them with the installed, reviewed
Agent-Native CLI. If setup or an update is separately authorized, prefer a
reviewed, pinned package version where available. If no approved CLI is
available, use the bundled references, write the MDX locally, and report which
checks could not run. Avoid fetching a floating package release to complete a
routine plan or recap.

The local-files contract:

- **Read context locally.** Read source, diff, and stat context from local files
  and shell commands only. For recaps, the
  `recap collect-diff`, `scan`, and
  `build-prompt --local-files` helpers operate on local files. Keep generated diffs and
  prompts in the private artifact folder and redact sensitive values before adding excerpts.
- **Read the block catalog first.** Start with the bundled references. When a
  fresh schema is needed and network access is allowed, use a schema-only
  `get-plan-blocks` lookup or run
  `plan blocks --out plan-blocks.md` and read that
  file before authoring MDX; it calls the public no-auth `get-plan-blocks` route.
  Use `--format schema` when you need exact nested fields. If network access is
  unavailable, use the bundled `references/*.md` and rely on `plan local check` to
  catch invalid tags. Copy the catalog examples verbatim for the fields the
  registry table cannot encode: `checklist` items need `id` and `label`;
  `question-form` questions need `id`, `title`, and `mode`, and each option needs
  `id` and `label`; and `Code` / `AnnotatedCode` / `Diff` are whitespace-sensitive
  — encode multiline code as JSON string attributes such as `code={"const x =\n  y"}`
  (a static template literal is accepted only when it has no `${...}`
  interpolation). `plan local check` is a quick OFFLINE lint (a subset of the
  renderer schema), so a green `check` does not guarantee the plan renders.
  `plan local verify` also stays on-device: it uses the offline lint unless it
  can reach a Plan renderer on an explicit loopback `--app-url`.
- **Write a local MDX folder.** Use `.local/plans/<slug>/` or an appropriate temporary directory
  outside source control for private or scratch artifacts. Use `plans/<slug>/` only for
  repository-owned artifacts intended for source control. Keep credentials,
  personal data, and diagnostic captures out of tracked artifacts. The
  folder holds `plan.mdx`, optional `canvas.mdx`, optional `prototype.mdx`, and
  optional `.plan-state.json`. Set `localOnly: true` in the frontmatter/state and
  set `kind: "recap"` for recaps. Use that exact folder as
  `<plan-dir>` in every command below.
- **Check, then serve.** Run
  `plan local check --dir <plan-dir>` before any
  preview, then
  `plan local serve --dir <plan-dir> --kind <plan|recap> --open`
  (use `--kind plan` for plans, `--kind recap` for recaps). Prefer a local Plan
  app for sensitive content. The optional hosted viewer reads from this machine's
  loopback bridge and contacts the hosted origin. Use the local app or hand back
  the artifact path for fully offline work. Keep `.plan-url` and the token-bearing
  URL from stdout on this machine. Do not copy them into Git, chat, logs, issue
  trackers, PRs, or shared documents. On
  macOS `--open` prefers Chromium browsers; if Safari opens, switch to
  Chrome/Chromium because Safari can block the hosted HTTPS page from fetching the
  HTTP localhost bridge. If the Plan app itself is running locally with the same
  `PLAN_LOCAL_DIR`, the `/local-plans/<slug>` route is also valid. In a truly
  offline environment, hand off the `<plan-dir>` path after `plan local check` and
  note that interactive preview requires network access to the hosted Plan UI or a
  running local Plan app.
- **Headless verify.** Run
  `plan local verify --dir <plan-dir> --kind <plan|recap>`.
  It starts the bridge and checks the private-network preflight and JSON payload
  entirely on loopback. It never sends MDX or assets to a remote validation
  action. When `--app-url` points to a loopback Plan app, verify also validates
  against that local app's real renderer schema via `validate-local-plan-source`.
  A non-`ok` result with
  `validation.valid: false` lists the renderer's exact schema-path issues (e.g.
  `blocks[1].data.tabs[0]...`); fix those before handing off. If `validation.ran`
  is `false`, verify used the offline lint because the app URL was remote or the
  local Plan app was unavailable. Run a local Plan app and pass
  `--app-url http://localhost:8096` for the authoritative check. If the browser hangs on
  "Loading plan", fetch the `bridgeUrl` from the verify/serve JSON to read the
  concrete validation error.
- **Never call hosted tools for that plan/recap.** Do not call
  `create-visual-plan`, `create-ui-plan`, `create-prototype-plan`,
  `create-plan-design`, `create-visual-recap`, `create-visual-questions`,
  `import-visual-plan-source`, `update-visual-plan`, `patch-visual-plan-source`,
  `get-plan-feedback`, `export-visual-plan`, `set-resource-visibility`, or any
  other hosted Plan tool — except the schema-only block-catalog lookup above.
- **Feedback is file/chat feedback.** Update the MDX files directly, rerun
  `plan local check`, and rerun `serve` or `verify` when that preview path is
  available. Give the user the checked `<plan-dir>` path. Hosted comments, sharing, screenshots, history, usage
  attachment, and publish/export receipts are unavailable until the user
  explicitly opts into publishing.

Local-files mode prevents plan/recap content from being uploaded to the
Agent-Native Plan server or database. It does not by itself make the coding agent's language model local;
for that stronger boundary the host agent/model must also be local or otherwise
approved by the user.

<!-- SHARED-CORE:local-files END -->
