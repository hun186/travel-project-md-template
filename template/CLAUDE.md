# Claude Code entry
@AGENTS.md

Use the shared context/ files as the only durable project memory. If imports are unavailable, explicitly read AGENTS.md. Do not store a second project state in vendor auto-memory. For a remote GD workspace, resolve files through the authorized connector; do not assume local files or write access.
For natural-language launch or workspace discovery, follow START.md. Persist durable changes to the authorized Google Drive Markdown workspace automatically and verify readback under AGENTS.md; never require the user to repeat the persistence instruction.
