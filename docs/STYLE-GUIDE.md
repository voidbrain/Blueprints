# Blueprints style guide

How the product looks and talks, and how this repository's documents are written. Read it before changing UI (templates, component styles, global styles, user-facing text). The values live in code: Blueprints defines no tokens of its own; its page (F-004) will use 🧱 Bricks' tokens and themes (`@voidbrain/bricks`, its `docs/STYLE-GUIDE.md`). When this guide and the code disagree, the code is what ships: fix whichever is wrong and record the discrepancy in the backlog if it is not fixed in the same change.

Blueprints is the owner's workbench for designs: a blueprint's parts list, files, wiring and notes, read by people and by agents. The page (F-004) is an Angular app in `web/`, built from 🧱 Bricks parts in Bricks' look; Blueprints adds no art direction of its own. Since F-004-T01 the shell and the blueprint page ship, in Bricks' `plain` theme (`data-bx-theme` on `<html>` in `web/src/index.html`) until Bricks' Blueprint theme arrives (F-004-T05).

## Documentation ownership

This guide governs the application UI and repository writing; [Backlog rules](BACKLOG-RULES.md) govern tracking. Backlog status/priority emoji are documentation cues, not app icons. README describes capabilities; AGENTS directs implementation. User instructions take precedence.

## Content and voice

- **Voice:** short, direct, addressed to the user. No "we", no exclamation marks, no emoji in the UI.
- **Sentence case** for buttons, labels and hints. Capitals come from a text style, never typed.
- **Say what happened, then what to do.** "Could not load the stage. Check your connection and reload."
- Units and numbers: as Bricks' style guide says.

## Visual foundations

### Colour

Blueprints defines no colour token: every colour comes from Bricks' semantic and component tokens.

- Use tokens (`var(--…)`), never a new literal colour. A colour Bricks lacks is a Bricks token first (Bricks first), never a Blueprints token.
- Change fill and foreground as a pair, and check contrast (WCAG AA: 4.5:1 for text, 3:1 for large text and UI parts).

### Type

Bricks' type foundations; Blueprints loads no font.

### Spacing and layout

Bricks' spacing and layout foundations.

### Borders, radii, shadows

### States and motion

- Hover, active, selected, disabled and focus each have one treatment. Focus is always visible.
- Respect `prefers-reduced-motion`: decorative motion stops, essential motion shortens.

## Components

Each Blueprints component composed from Bricks parts gets one short entry here when it ships.

- **Shell** (`web/src/app/app.ts`): a header with the product name and one `main` landmark holding the routed page; spacing and border from Bricks tokens.
- **Blueprint page** (`web/src/app/blueprint-page.ts`): Bricks' `bx-empty-state` and the blueprints to open, each with its first picture small beside the name, until one is open; then `bx-status-row` (name, state and version, counts, Save), and a `bx-card` each for the pictures (the first one wide with its text, the others small; each opens large in a `bx-dialog`), the parts list (`bx-edit-table`) and the notes (`bx-markdown-editor`). Between the last two, a `bx-card` with the printed parts in 3D (below), and when the version has them: `bx-wiring-board` and `bx-board-card` (top view), read only, placed by `web/src/app/drawing-boards.ts` as `docs/design/wiring/` shows, in one column of hubs on a screen of 48rem or less. A quiet line under each says what it leaves out, and one says when a version has no printed parts. Under the header, one line (`web/src/app/missing.ts`) names what the design still lacks before somebody can build it; it is not there when nothing is missing. A frozen version shows a `bx-data-table` and the notes as text. What happened is one quiet line under the header; what must be corrected is a list there, naming row and column.

<!-- harness: one short entry per shared component: what it is for, its source file, its variants, what not to do. Each entry is a file of its own, docs/style-guide/entries/<slug>.md holding one list item (`npm run new -- style-entry --name N --text T`), so parallel PRs that add or change entries do not edit the same file; they show at the line below in name order, and `npm run new -- style-guide` prints the guide with them. Split a long one into docs/style-guide/<Component>.md. -->

Component entries live one per file in `docs/style-guide/entries/`; `npm run new -- style-guide` prints this guide with them in place of the line below.

<!-- style-entries -->

## UI families

<!-- harness: a project with UI. One row per family of drawn things: a step or item, a group of them, a panel, a side panel or dialog, a table, a chart, a status mark. Name the one shared part that draws it (the shared library's part first, else this project's), its sizes or variants, and any project-local exception with its reason (also in the work's record). The audit's code area reads this list; a shared library keeps its own list, which consuming projects point at. A project without UI deletes this section. -->

Blueprints draws every family with 🧱 Bricks parts; Bricks keeps the family list in its own style guide. No local exception yet.

| Family | Shared part | Sizes or variants | Local exception |
|---|---|---|---|
| Empty state | Bricks `bx-empty-state` (`@voidbrain/bricks/patterns`) | title and hint | none |
| Table | Bricks `bx-edit-table` to edit (`@voidbrain/bricks/components`), `bx-data-table` to read (`@voidbrain/bricks/patterns`) | one size each | none |
| Group of things | Bricks `bx-card` | with a heading | none |
| Picture | an `img` in a Bricks `bx-card`, `bx-button` and `bx-dialog` | wide, small, large | none; Bricks' `bx-photo-strip` is for adding and removing photos |
| 3D model | Bricks `bx-model-viewer` (`@voidbrain/bricks/model-viewer`, on `three`) | 28rem high, less on a low screen | none |
| Note in the page | Bricks `bx-alert` (`@voidbrain/bricks/components`) | `warn`, read politely: the service has stopped | none |

## Accessibility

- Every interactive element is reachable and operable by keyboard, with a visible focus and an accessible name.
- Colour never carries meaning alone. Text meets WCAG AA contrast on its real background.
- Images that carry meaning have alt text; decorative ones have `alt=""`.

## Assets

None in this repository. A blueprint's files (STL, 3MF, STEP, GLB, PDFs, photos) live outside Git in the Mac files folder, named by SHA-256 (F-003); the blueprint text lives in the private data repository. Neither ever enters this public repository (AGENTS.md, Privacy). Test fixtures are invented.

## Writing in this repository

- Plain English, short sentences, active voice. Say what is, not what might be.
- Name things as the code names them: files, functions, commands in backticks, linked when they are paths.
- Dates are absolute (`2026-10-29`), never "yesterday" or "last week".
- One owner per fact: link to it rather than restating it. AGENTS for how to work, the backlog for status, this guide for look and voice, README for what the product does.

## Errors in code

- A program says what it could not do. Never catch an error and drop it: answer it (show it, return it, throw it on) or leave a comment beside it that says why nothing is done. `check:rules` refuses a new one in JavaScript and TypeScript and counts those that stand; the list only gets shorter.

## Keeping it in step

A change that adds or alters a token, a text style, a shared component or the voice updates this guide in the same PR (a component: its entry file under `docs/style-guide/entries/`). A design doc that disagrees with the code becomes a backlog record.
