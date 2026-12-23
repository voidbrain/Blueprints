# Blueprints area notes

Detailed rules and lessons for each part of the project, kept out of AGENTS.md so that file stays short. Read the section of the area you change before you change it; AGENTS.md applies to every task. Keep this file current like AGENTS.md: a change that alters a rule here updates it in the same PR.

## Format and validator

- Code: `src/` (plain TypeScript run by Node 24, no build step), tests in `test/*.test.ts` (`node --test`).
- The format follows the evaluation's worked example (coordinator `docs/ideas/blueprints.md`, "Evaluation (F-027-T05, 2026-12-10)"): one folder per blueprint, one subfolder per version, one `parts/` library for every blueprint; a BOM row names a printed part by `id@revision` and a bought part by its model; files by `sha256:` hash.
- A version is frozen once a build in 🚁 FPVBuddy points at it; a change makes a new version that reuses the unchanged parts (owner 2026-12-10, Q2).
- Tests and examples use invented data only, marked as invented; never the owner's blueprints, which live in the private `voidbrain/blueprints-data`.
- Verify: `npm test`, `npm run typecheck`, `npm run coverage`.

## MCP tools

- Code: `src/mcp.ts` (server and read tools), `src/mcp-writes.ts` (write tools). Each tool's input, output and errors are in the README, "The MCP server": a change to a tool updates it.
- Verify: `npm test`, `npm run check:gauntlet`.

## Page and installed app

- Code: `web/` ([Angular rules](angular.md)), `src/page-server.ts` (the page's service), `src/app-install.ts` and `src/app-cli.ts` (the installed app). How each behaves is in the README, "Run it".
- Verify: `npm run build:web && npm run test:web && npm run test:axe` (`test:axe` needs Chrome installed).

## Repository and harness

- Code: `tools/` (copied harness tools, byte-identical with the template: never edit one here), `.github/workflows/`, `docs/work/` (record and step sources), `.harness.json`.
- Verify: `npm run check:fast`, `npm run check:freshness`.
