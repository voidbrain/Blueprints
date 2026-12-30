# Blueprints: architecture

Moved out of AGENTS.md, word for word, so a session starts with less to read. Read it before you change code: its rules are as binding as AGENTS.md.

## About the project

- A **blueprint** is a versioned design (a parts list, part files by revision, print profiles, wiring, a top-view layout and notes), for example AOS 5 v5.1; a **build** made from it (Smoke, Supernova, Butter) lives in 🚁 FPVBuddy, never here. 𖣂 NERV reads blueprints over MCP read tools (`blueprint_lookup`, `part_file`, `blueprint_drawing`) to print a part or draw a drone. It is Node 24 native TypeScript (type stripping: `.ts` files run as they are, no build step), with an MCP server over stdio (`src/mcp.ts`) and a page for a blueprint's parts list and notes (`web/`, Angular on 🧱 Bricks), served on this Mac only by `src/page-server.ts`. Nothing is hosted or published; the page can also be installed as a local app that runs from its own copy in `~/.blueprints` (README, "The page as an installed app").

## Commands

```bash
npm run lint              # ESLint (typescript-eslint)
npm test                  # node --test on test/*.test.ts (quiet reporter; full report in .test-report.txt)
npm run typecheck         # tsc --noEmit on src/ and test/
npm run coverage          # test with coverage, then the table in docs/agents/coverage.md
npm run check:work        # record and step sources build the ledger
npm run check:fast        # pre-push bundle: format, lint, typecheck, backlog, work, queue, rules, tooling, maintenance <!-- project -->
npm run check:conventions # stack conventions (docs/agents/angular.md) and unused exports
npm run build:web && npm run test:web && npm run test:axe # the page (web/): build, Vitest specs, axe on the build (system Chrome) <!-- project -->
```

## Architecture

- `src/` is plain TypeScript run by Node 24 directly (`erasableSyntaxOnly`: no enums, namespaces or parameter properties); tests in `test/` run with `node --test`.
- A blueprint stores the drawing, never a build's state: a damaged part is a crash in 🚁 FPVBuddy, drawn on the blueprint's drawing by FPVBuddy's view.
- **Bricks first** for every UI part (drop zone, 3D viewer, pads and wires); a blueprint's free-form board (notes, images, sketches) is a 🗿 Clay board kept in the blueprint's private folder, never a board editor of Blueprints' own.

## Known pitfalls

- `docs/BACKLOG.md` is generated: edit the record and step sources in `docs/work/`, then `npm run work:build`.
