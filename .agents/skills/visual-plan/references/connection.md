# Connecting and publishing

This guidance applies when the user explicitly authorizes external publication
of a plan or recap. Local files are the default for both skills.

<!-- SHARED-CORE:connection START -->

- Confirm the approved destination and permitted audience before uploading
  content or assets. Use the narrowest permitted visibility. Publish private
  material only when the approved destination can enforce the requested access
  from creation. Remove secrets, personal data, and repository details outside
  the approved scope from the content, attachments, and metadata.
- Use `share-resource`, public visibility, or external posting only when the
  user's authorization covers that action and audience. Return the connector's
  absolute link directly to the user once authorized publication succeeds.
- Discover `plan` or `agent-native-plans` in the host's tool registry. Confirm
  that the connector points to the authorized destination before using it.
- If discovery or authentication fails, preserve the local artifact and report
  the blocker. Use the client's reconnect flow for the approved connector. For
  Codex, the installed approved CLI supports
  `reconnect <approved-plan-origin> --client codex`. In Claude Code, use
  `/mcp` and choose Authenticate/Reconnect for the approved entry. Reload the
  affected client session after reconnecting.

<!-- SHARED-CORE:connection END -->
