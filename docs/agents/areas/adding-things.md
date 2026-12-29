# Blueprints: adding things

Moved out of AGENTS.md, word for word. Read it before you add one of these: its rules are as binding as AGENTS.md.

## Adding things

- **A format change** (a field of `blueprint.json`, `bom.json`, a part or a file reference): its schema and the validator first, with tests for valid and invalid invented data; then the docs that describe the format, in the same PR.
- **An MCP tool**: a validated input and output, a test across the tool and the store with invented data, and a line in the README; a write tool goes through an approval, as FPVBuddy's writes do.
- **A UI part Blueprints lacks**: a record in 🧱 Bricks first (Bricks first); the Blueprints step names it in `dependsOn` as `bricks:<STEP-ID>`.
- **A UI component or view**: first search the solution's shared UI library, 🧱 Bricks, and this project's own parts (the style guide's Components and UI families). Reuse or extend what exists, in the library first; a project-local copy needs its reason recorded: in the work's record, and in the UI families table.
