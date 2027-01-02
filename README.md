# 🏗️ Blueprints

Designs, builds and ideas in one place. A **blueprint** is a versioned design: its parts list (BOM), part files by revision, print profiles, wiring, a top-view layout and notes, for example AOS 5 v5.1. A **build** is a physical thing made from a blueprint (Smoke, Supernova and Butter are builds of AOS 5 v5.1); builds, their crashes and spares live in 🚁 FPVBuddy, which points each build at its blueprint. 𖣂 NERV reads blueprints through MCP read tools to print a part by chat or draw a drone.

This repository holds the **code**: the folder format, its schemas and validator, the MCP server (Node 24 TypeScript on the Mac, like FPVBuddy's) and a page built from 🧱 [Bricks](https://github.com/voidbrain/bricks) parts. The owner's blueprints are not here: their text lives in a private data repository and their big files (STL, 3MF, STEP, GLB, PDFs, photos) in a folder on the Mac, outside Git, named by SHA-256. Nothing private is ever copied into this public repository.

Status: working. The folder format and its validator, the MCP server's read and write tools, the files folder with its backup command, and the page for a blueprint's parts list, wiring, top view and notes are built and described below. What is still open is in the [backlog](https://github.com/voidbrain/Blueprints/blob/backlog-views/docs/BACKLOG.md).

## Run it

Node 24 or newer; the TypeScript sources run directly (no build step).

```bash
npm ci
npm test            # unit tests (node --test)
npm run coverage    # tests with coverage, then the table in docs/agents/coverage.md
npm run validate -- <data-folder>  # check a blueprint data folder (the private repository's CI runs this)
npm run check:fast  # format, lint, type check and the backlog and harness checks
```

The page (`web/`, Angular on 🧱 Bricks): a blueprint's parts list, edited row by row or pasted from a spreadsheet, its wiring and top view when the version has a `wiring.json` and a `layout.json`, and its notes in Markdown (the text in `version.json`, or the file it names there, such as `notes/draft.md`). When that file is missing the page says so and a save makes it; when it cannot be read only the notes are closed, and a save leaves it alone. The first picture of the version stands at the top and small beside the name in the list; the others open large. Each printed part opens in 3D, one at a time, from its STL, else its 3MF, else its GLB.

The two drawings are read only; the page places the parts itself, because the files hold no places. A wire picked by a press or with the keyboard is followed, with its two ends in words. A wire that joins plus and ground, or may, is marked and named under the drawing. What the board cannot draw is said in words under it: pads and parts with no wire, a bridge between two pads of one part, a name cut short, and every wire of a wiring too big for a board (more than 32 wired pads on a part). The top view shows which motor is where, with the distances in words; it is not to scale. A wrong wiring file is named on the page, and the rest still opens and saves.

```bash
npm run build:web   # production build in dist/web
npm run page -- <data-folder> [<port>]  # the page and its data on http://127.0.0.1:4340, until Ctrl-C
npm run app -- install <data-folder>    # the same page as an installed app, without a terminal (below)
npm run test:web    # Vitest specs
npm run test:axe    # axe on every main route of the build, and a save through it (needs build:web first and Chrome installed)
```

The page's service (`src/page-server.ts`) answers this Mac only (loopback address and Host, saves only from its own page). Of `images/` it serves only the pictures `images.json` names. Of the files folder it serves only the 3D files of the version's own printed parts, asked for by hash, read only, and only while the bytes still match that hash; a file that is missing or damaged is named on the page. The files folder is `~/NERV-files/blueprints`, or the one `BLUEPRINTS_FILES` names. **Save** writes the newest version's `bom.json` and `version.json` in the data folder; committing them there stays yours. It keeps what the page does not show (`positions`, `category`) unless the part is renamed, and then names each part FPVBuddy no longer counts. It writes nothing when any row is wrong and names the row and column, and refuses a version that changed since the page was opened. A bought row may have a price for one piece (`12.50 EUR`, `12,50 €`), the day it was seen, and a tick when it was checked; without the tick it is a guess. Above the table stand the totals of all bought parts and of what is not owned yet, each currency by itself, and in words which parts have no price, a guess, a price older than 90 days, or a price that belongs in FPVBuddy. A program from before prices existed refuses a `bom.json` that has one and writes nothing, so update the installed page and any MCP server before the first price is saved; a page still open from before the update saves without prices, and then each part keeps its price unless it was renamed, which the page says. The Owned box stands for the `owned` count beside it: it is ticked when the count covers the quantity. A paste may have Italian headings and words, a number for Owned is kept as the count, and a bought row may carry a category (`fpv`, `rc` or `other`, under `Category` or `Categoria`); a save checks and writes it into `bom.json`. A blueprint whose `id` differs from its folder is refused. An MCP server still running older code refuses a blueprint with the new fields (`supplier`, `link`, a printed row's `owned`): update and restart it before the first Save. A frozen version is shown (including each bought part's category), not edited.

### The page as an installed app

`npm run app -- install <data-folder>` (macOS) builds the page and puts a copy in `~/.blueprints`, which launchd starts under the label `com.voidbrain.blueprints` on http://127.0.0.1:4340. The copy needs no terminal, npm or checkout. It serves the data folder where it is and never moves or copies it. It does not start at login, nor again after a crash.

- `npm run app -- start`, `stop` and `uninstall`; without npm, `launchctl bootstrap gui/$(id -u) ~/.blueprints/agent.plist` and `launchctl bootout gui/$(id -u)/com.voidbrain.blueprints`. An uninstall removes `~/.blueprints` and leaves the data. The log is `~/.blueprints/logs/page.log`.
- Installing again updates it to this checkout's commit, in a folder beside the version before. If the new version does not answer, it is removed and the version before is put back, running if it ran. An install killed halfway leaves the version before in place: `npm run app -- start` starts it, and installing again works. An install is refused with changes not committed, with a port another program uses, with a data folder inside or around `~/.blueprints`, or when that folder holds something else; an uninstall is refused then too, and nothing is deleted.
- `app.json` names a `build` file, `src/app-build.ts`, with which 𖣂 NERV's Update button makes the next version: `<node> <version folder>/src/app-build.ts <new folder> <commit>`, with `HOME`, `PATH` (git, tar, npm and node) and `LANG` only. It takes that commit (40 characters) out of the checkout into a temporary folder, runs `npm ci` and the page's build there, and fills the new folder, which must be absent or empty. Of `app.json` only `version` and `source.commit` change. The checkout is only read, so a commit it does not have yet is an error; a build that fails says why, exits 1 and leaves no new folder. It starts and stops nothing.
- `GET /app/health` answers `{app, version, lastUse, busy}` and nothing of the data. Only the open page's own ping is a use: it asks when it opens and once a minute while its tab is visible. `busy` is true while a save comes in; a stop waits for that save. Edits not saved yet stay in the open tab, which says when the app has stopped and goes on once it runs again.
- The port is 4340, not 4320: NERV listens on 4320 on its tailnet address (ports are listed in NERV's app contract). While the app runs, give `npm run page` another port.

## The folder format

Under a data folder's root: `blueprints/<id>/blueprint.json`, `blueprints/<id>/v<version>/version.json` and `bom.json`, and one `parts/<id>/part.json` library for every blueprint. Schemas: `src/schemas.ts`; folder checks: `src/validate.ts`. A data folder needs at least one of `parts/` and `blueprints/`, so a wrong path fails.

- `blueprint.json` may carry a `description` and list its `versions` (the designer's ids, such as `5.1`); `version.json`'s `id` is that id, and its folder is `v<id>`. A version may name its motor `positions` (`m1`…`m4`).
- A BOM row is `{kind: "printed", part: "<id>@<revision>", qty, positions?, owned?}` or `{kind: "bought", model, qty, category?, owned?, supplier?, link?, price?}` (`category` is `fpv`, `rc` or `other`; `owned` is a count of 0 or more, not allowed on an `fpv` or `rc` row: owner 2026-12-10, Q3; `supplier` is a name and `link` an http or https address; `price` is what one piece costs, `{amount, currency, seen, basis}`, the amount with at most 2 decimals, the currency as three capital letters (`EUR`), `seen` the day somebody saw it (`2026-12-24`), `basis` `checked` or `guess`; all four or no price, never filled in by a program, and none on an `fpv` or `rc` row, whose price belongs in FPVBuddy); a printed row must name a part and revision that exist, and its positions must be the version's.
- A part may name its `side`, `left` or `right` (absent: no side), and its `aliases`: nicknames, each a lowercase word of 1 to 20 letters, none twice in the list and none shared by two parts of one blueprint (a pair's `left` and `right` part may share theirs when their ids differ only in the side, as `foot-left` and `foot-right`) or equal to another part's id or name: the folder check and a save refuse that, while a version that already has it opens with a warning naming both parts. A part's `revisions` count up from 1 with no gap; each may name its `material`, a printed part's revision its `printProfile` (the slicer profile's name), and lists `files` as `{sha256: "sha256:<64 hex>", name}`, `name` a plain file name, no hash twice.
- A part's `process` is `printed` (the default when absent) or `milled`. Every revision of a milled part names its `cutFile` (`{sha256, name}`, `name` ending `.dxf` or `.svg`); a printed part has none. The cut file's bytes live in the files folder, named by hash like any other. An upload to a milled part must be a DXF or SVG and becomes the new revision's cut file; unlink never removes a cut file, and a purge card lists the revisions whose cut file it is. A BOM row of kind `printed` must name a printed part; the folder check refuses one that names a milled part.
- A parametric part is written as code: a revision may carry `model` `{source: {sha256, name}, parameters: {<name>: <number>}}`, `source` a build123d model (`name` ending `.py`, bytes in the files folder), `parameters` its named dimensions in millimetres (names like Python variables: lowercase, digits, `_`; at least one). The revision's `files` must then include an STL, a 3MF and a STEP export. A milled part's model (a code-CAD carbon plate) exports its cut file instead: its `files` hold the DXF or SVG that is also its `cutFile`. Any revision may carry `notes`, free text such as a plate's drills and end mill. `examples/bracket.py` is an invented model that reads its parameters and writes the three exports (run with build123d 0.14.0; `examples/check_bracket.py` checks its exports). `examples/plate.py` is an invented milled plate that writes its DXF and prints its milling notes; `examples/check_plate.py` checks the outline, that every hole is a drill of the milling workflow (2 or 3 mm) and every window corner at least the 3 mm end mill's radius, and that parameters the workflow cannot cut are refused (both run in CI's `cad` job).
- Milling profiles are data too: `machines/<id>/machine.json` (`name`, `workAreaMm` x, y, z), `tools/<id>/tool.json` (`name`, `kind` `end-mill`, `drill` or `v-bit`, `diameterMm`) and `workflows/<id>/workflow.json` (`name`, `machine`, `material`, and `steps` of `{name, operation: "drill" | "cut", tool}`); a workflow must name a machine and tools that exist, and each `id` matches its folder.
- A version folder may also hold `wiring.json` and `layout.json` (the drawing a build view needs). `wiring.json` is `{schema, parts: [{id, name, pads: [{id, label}]}], wires: [{from, to}]}`; a wire end is `<part id>.<pad id>` and must name an existing pad, the two ends differ, and two pads are joined at most once (either way round), and may have a `kind`, what the wire carries (`plus`, `ground`, `signal` or `motor`); `parts` is not empty. The diagram is kept too, each field optional: a pad's `side` (`front` or `back`), its `x`, `y` in the part's drawing (x to the right, y down, as the source draws that side), and the `wireColor` and `awg` (a whole number above 0) of the wire soldered to it; a part's `connectors: [{id, kind, side, pads}]` list pads of that part on that side, left to right as the side is drawn, each pad in one connector at most; every pad of a connector has its `x`, and the list runs left to right (no pad left of the one before it). `layout.json` is `{schema, positions: [{id, x, y}], stacks: [{id, parts}]}`: `positions` are exactly `m1` to `m4` in Betaflight order (m1 rear right, m2 front right, m3 rear left, m4 front left), `x`, `y` in millimetres from the frame centre in the aircraft (flight-controller) convention, x forward, y right, z down (owner 2026-12-14; the top view stores no z), each motor in its own quadrant; a stack lists wiring part ids from the bottom up, and each must be in `wiring.json`, which a `layout.json` needs.
- A version folder may also hold `images/`: the design's pictures and `images.json`, `{schema: 1, images: [{file, text}]}`, the first one first, `text` saying what the picture shows. A file is a PNG, JPEG or WebP of at most 2 MB, named with letters, digits, `.`, `_` and `-`; the folder check refuses one that is missing, is a link, holds something else than its name says, or is not in the list. Large originals stay in the files folder. A frozen version may still get pictures: only its parts list is pinned.
- A version folder may also hold `evaluation.json`, what is known about whether it works: `{schema: 1, verdict, measured: [], assumed: [], stops: [], next?: {test, pass}, notNeeded?: []}`. `verdict` is one sentence, `measured` what somebody tested, `assumed` what nobody has, `stops` what would stop it, `next` the next test and the mark it must reach, `notNeeded` what the design does without (`pictures`, `models`, `wiring`, `prices`): the page's line of what is still missing leaves that out. The three lists are required and may be empty. Whoever designs writes it; no program computes it, and the page only shows it, above the parts list. A frozen version may still get one.
- The DIYFPV import: `node src/diyfpv-cli.ts <saved page.html> <version folder> [--motors <x>,<y>]` reads a DIYFPV builder page the owner saved (DIYFPV has no export, and its terms forbid reproducing its content, so the page stays in the owner's private folder) and writes `wiring.json`: a part per placement, named by its category (`motor-1` to `motor-4` when repeated), its pads with labels and diagram fields (the page's `wireColor` can hold what a pad does instead of a colour, that is never stored as a colour, and a wire whose two ends do the same gets its `kind` from it; when the pad names say otherwise or contradict each other, the kind is left out and the import says so, and `motor` counts only on a wire with a motor or a phase pad), its connectors (the page's ribbons, `connector-1` on, pads sorted left to right; a pad without a position is left out and named) and its wires; a wire to a pad the part lacks, to an unknown placement or with an end missing is skipped and named. The page's canvas is a wiring diagram, not the frame, so `layout.json` is written only with `--motors`, the frame's motor offsets in millimetres (m1 at (-x, y), a symmetric X), with no stacks. Both pass the validator before anything is written, and a symbolic link as the folder or a file to write is refused.
- A version folder may also hold `aero/`: a vortex-lattice model for [AVL](https://web.mit.edu/drela/Public/web/avl/) (`<name>.avl` with its airfoil and body `.dat` files), with a note in `notes/` saying where its numbers come from, and `aero/inputs.json` `{schema: 1, model, massKg, speedMs, cgXm, cd0, assumptions?}`: the model file, the mass, the cruise speed, the CG (X in the model's axes, metres), the profile drag added to every case, and which of them are assumed until measured (printed in the note as "Assumed until measured"). `node src/aero-cli.ts <version folder>` runs AVL (`avl` on PATH; each session stops after `AVL_TIMEOUT_MS`, default 120 s) and writes `notes/aero-results.md`: a summary line, the inputs, the trimmed cruise point with the neutral point and static margin, and CL, CD and CM over alpha from −4° to 12°. The note carries a hash of every file in `aero/` and its subfolders (CRLF read as LF in `.avl`, `.dat` and `.json`; a symlink is refused), and the validator fails when they differ: a change to the planform, the airfoils or the inputs needs a rerun.
- A version is `draft` or `frozen`. A frozen `version.json` carries `bomSha256`, the hash of `bom.json`'s bytes, and the validator fails when the BOM no longer matches (owner 2026-12-10, Q2).

## The MCP server

`node src/mcp.ts <data-folder> <files-folder> [<fpvbuddy-mcp-url>]` speaks MCP (JSON-RPC, one message per line) over stdio, with five read tools and four write tools; inputs and outputs are validated and a failure is a tool error:

- `blueprint_lookup {blueprint, version?}`: the version's printed parts (part id, name, revision, count, positions, material) and bought parts; the newest version when `version` is omitted. `warnings`, only when there are any, names two parts that one alias names; `part_file` has it too. A bought part has `price`, what one piece costs, when its row does; then `cost` gives the `totals` (`all`, `toBuy`) of each currency and names the parts in `withoutPrice`, `guesses`, `olderThan90Days` and `inFpvBuddy`. `evaluation` is the version's `evaluation.json`, when there is one; a wrong one is a warning.
- `part_file {blueprint, version?, part?, position?, bytesOf?}`: one printed part's `side` (`left`, `right` or `none`), `printProfile` (the revision's profile name, or `null`) and files, found by part id, name or alias (any case) and/or position `m1` to `m4`; each file's `path` is `<files-folder>/<sha256 hex>.<extension of the file's name>`, the stored file. More than one match is an error that names them.

  Getting the file (for 𖣂 NERV): `path` is on the Mac outside 𖣂 NERV's print library, so NERV cannot read it. `bytesOf` names one of the files (any case) and that file comes back with `base64`, its bytes; nothing else is read. The server speaks stdio and has no address, so a URL was not an option. A file larger than 20 MiB (20,971,520 bytes) is an error, `<name> is larger than 20971520 bytes, the most part_file returns`; a file whose bytes are not in the files folder is the error `<name> is not in the files folder`, and a name the revision does not list is an error that lists its files. Errors never name the machine path.
- `blueprint_drawing {blueprint, version?}`: the version's `wiring.json` and, when there is one, its `layout.json`, for a page that draws them: `{blueprint, version, wiring, layout?}`. Each wire has its `kind`: the stored one, else what the names at its two ends say (`src/drawing.ts`). The rules, never a guess: both ends must be able to mean the same kind and one of them must be certain, else the kind is `unsure`. Certain: plus is `5V`, `3V3`, `BAT`, `VBAT`, `VCC`, `VDD`, `+`, `B+`, `V+`; ground is `GND`, `GND2`, `GROUND`, `0V`, `-`, `B-`; signal is `RX`, `TX`, `R4`, `T4`, `SDA`, `SCL`, `CUR`, `TLM`, `SBUS`, `BZ-`, `BUZ`, `LED`, `RSSI`, `VID`, `SIG1`, and `M1` or `S1` on a flight controller (`fc`, `flight-controller`, `aio`); motor is `M1A` to `M9C`, and a lone `A` to `C`, `U` to `W` or `1` to `3` on a `motor`. Short, so only beside a certain one: `V` (plus, signal or motor), `VIN` (plus or signal), `G` (ground or signal), `DA`, `CL`, `R`, `T` (signal), `A` to `C`, `U`, `W`, a digit, `M1`, `S1` (signal or motor). `B-` beside a buzzer says nothing. When the imported page and the pad names disagree, `wiring.json` holds no kind, so the drawing shows what the names say: they are what the board prints; only the import's output mentions the disagreement. A wire that joins plus and ground also has `plusToGround`, whatever its kind: `certain` when both names say so (plus goes to ground: a short circuit), `possible` when one is a short name that can also mean something else (`5V` to `G`, `GND` to `V`) or when it joins two different batteries (`battery`, `battery-pack`, `lipo`, `pack` or `cell`, with a number or a letter), where - to + is a right joint in series (may join plus and ground: check before soldering). A version without `wiring.json` is an error.
- `sim_inputs {blueprint, version?}`: what a simulation needs, in SI units (metres, kilograms, radians, seconds), z up, x forward, y left: `{blueprint, version, units, bodies, joints, missing}`. A body is a parts-list row: `role` (`motor`, `wheel`, `inertial-sensor`, `distance-sensor`, `battery`), `massKg`, `centreOfMassM`, `inertiaKgM2` (about the centre of mass) and `mountM`. A printed part's mass and inertia are its model's volume and inertia (`model.massProperties` in `part.json`, written by a model run that exports `mass.json`, see `examples/bracket.py`) times the density of its material (PLA, PETG, ABS, ASA, TPU, nylon, PA12; `src/sim.ts`); a bought row says `massG`. Row fields `role` and `mountMm` (millimetres from the body origin) and, bought only, `massG` are optional. `joints.json` (optional, in the version folder) lists `{id, parent, child, axis, positionMm, limitsDeg: {min, max}, maxSpeedDegS, maxForceNm}`; parent and child are a printed row's part id or a bought row's model, and the validator refuses a joint that names none. Nothing is filled in: whatever the design does not say is listed in `missing`.
- `wiring_lookup {blueprint, version?, between?: [a, b], connectorsOf?, connector?, side?}`: the version's `wiring.json`, one question at a time. `between` gives every wire joining two parts, pad to pad, read from the first part to the second (`{part, pad, label, wireColor?, awg?}` at each end); `connectorsOf` gives a part's connectors, `{part, id, kind, side, pads: [{pad, label, wiredTo}]}`, pads left to right as that side is drawn, `side` (`front` or `back`) keeping one side and `connector` one connector (an unknown id is an error that lists the part's connectors); a part with no connector there comes back in `withoutConnector: [{part, side?, order, pads}]`, where `order` says plainly that the pads' left-to-right order is unknown. A part is named by id, name or category (`motor` for `motor-1` to `motor-4`), in any case; an unknown name is an error that lists the parts, and a version without `wiring.json` is an error. For the owner's "mostrami le connessioni tra fc e gps" and "l'alimentazione è il primo da sinistra nell'uart del fc?".
- `bom_check {blueprint, version?}`: what the version's bought rows still lack. A row with `category` `fpv` or `rc` is checked against 🚁 FPVBuddy's `list_spares` over MCP Streamable HTTP at `<fpvbuddy-mcp-url>` (new plus used spares; a model matches only by the same name, in any case, so a model spelled differently in FPVBuddy shows as missing); the address is FPVBuddy's tailnet one, `https://<tailnet-name>/fpvbuddy/mcp`, because FPVBuddy accepts only that name as Host (plain http is allowed only on this machine, for local servers without that check); rows of one model share its spares and are one entry of the answer, with what they need together; any other row against its `owned` count (0 when absent). FPVBuddy is asked only when such a row exists. Printed rows are not checked.

  The answer, the contract 𖣂 NERV reads (example: `test/fixtures/bom-check-answer.json`): `{blueprint, version, missing: [{model, need, have, source: "fpvbuddy" | "owned", price?}], inbox}`. `inbox` is the text of the one inbox item that says what is missing, or `null` when nothing is; NERV delivers it, Blueprints never sends anything itself.

The write tools (`src/mcp-writes.ts`) run the operations of [the files folder](#the-files-folder). Each is marked destructive (`destructiveHint: true`), so 𖣂 NERV grants it only as `irreversible` and the owner approves every call on a card before NERV makes it; the server trusts the client that started it, so a call that reaches it counts as that yes. Errors never name the machine's folders.

- `upload_file {part, name, base64, material?}`: `uploadFile`; the bytes as base64, at most 20 MiB.
- `unlink_file {part, revision, sha256}`: `unlinkFile`; the bytes stay.
- `purge_file {sha256, refers}`: `purgeFile`; `refers` is the `part@revision` list the owner's card showed, and when the files still naming the hash are not exactly that list nothing is deleted.
- `revise_model {part, changes}`: `reviseModel` with the interpreter named by `BLUEPRINTS_PYTHON` (without it the tool is an error); `changes` maps parameter names to numbers.

`evals/gauntlet/blueprints-v1.json` is the Gauntlet pack for `blueprint_lookup`, `bom_check` and, since pack version 1.1.0, `wiring_lookup` (`part_file` is 𖣂 NERV's): each case in Italian and English with the same expected decision, an unclear request expecting `{"action":"ask","need":"blueprint"}` and no call, a request that needs two calls expecting `{"action":"use-tools","calls":[…]}` in the order asked, regression and holdout splits (the holdouts are in a public repository, so contamination-exposed). `evals/gauntlet/tools.json` is the server's `tools/list`, and a test fails when it drifts. `npm run check:gauntlet` validates the pack with `@voidbrain/gauntlet-protocol` 0.11.1, vendored in `vendor/` because it is not on the npm registry (as in Grover).

## The files folder

`src/files.ts`. A part file is stored in the Mac files folder as `<sha256>.<ext>` and never overwritten. Each write takes an approval (`Store.approve`, a card the owner answers) and does nothing without a yes. A part whose `id` is not its folder's name is refused:

- `uploadFile`: stores the bytes under their hash and adds them as the part's next revision; a file with the same hash is kept as it is.
- `uploadModel`: stores a model's source and its STL, 3MF and STEP exports under their hashes and adds them, with the named parameters and optional `notes`, as the part's next revision (a changed parameter is a new revision). For a milled part the exports hold exactly one DXF or SVG, which becomes the revision's cut file. An unlink that would drop one of a model revision's three exports is refused.
- `reviseModel`: changes named parameters of the latest model revision on request ("arm 5 mm longer"): it checks the names and numbers, runs the stored source through a `RunModel` (`runModelScript(<python>)` runs it as `<python> model.py <out-folder> name=value ...`, the contract of `examples/bracket.py`) and adds the exports as the next revision through `uploadModel`, so the old revision and its files stay and the owner's approval card still comes first. The new revision keeps the `material`, the `printProfile` and the `notes` of the one before: nothing says they should go, so a note that names the old size is the reader's to correct. It runs the stored source the part's latest revision names (checked against its hash) with the interpreter given, before the approval card, which covers the new revision, not the run; a run times out after 10 minutes. The MCP write tool is `revise_model`; a page that shows both revisions side by side is still to come.
- `unlinkFile`: removes the reference from one revision only; the bytes stay, and a revision keeps at least one file.
- `purgeFile`: deletes the bytes for good, on an owner card that lists the `part@revision` entries still referring to the file; when that list changed while the card waited, nothing is deleted.

The MCP write tools that expose these are in [the MCP server](#the-mcp-server).

### The nightly copy and the restore drill

`src/backup.ts` and `src/backup-cli.ts` copy the files folder to the off-host folder chosen for 🚁 FPVBuddy (Q1b). Each source file is checked against the hash in its name before the copy, and each copy after it; a file already in the target is checked and never overwritten, so a damaged one is reported, not replaced. The command exits 1 and lists the problems when any check fails:

```bash
npm run backup -- backup <files-folder> <off-host-folder>    # the nightly copy
npm run backup -- restore <files-folder> <off-host-folder>   # the restore drill: off-host copy back to the files folder
```

Backup refuses an off-host folder that does not exist (a disk or share not mounted) instead of creating it; restore creates the files folder. Entries that are not stored files are listed as skipped.

The off-host folder is on the home backup drive, `<drive>/NERV-backups/blueprints/` (owner 2027-01-01). The copies are not encrypted: the files hold no personal data, and each copy is checked by its hash. A drive that is not connected is reported and nothing is created. The files folder is `~/NERV-files/blueprints/` (owner 2026-12-17; mode 700).

The nightly job below is loaded on the Mac (2027-01-01). It is `~/Library/LaunchAgents/io.voidbrain.blueprints-backup.plist`, with `/Users/<you>` replaced by the home folder and `<drive>` by the folder where the Mac shows the drive, checked with `plutil -lint`. To load it again after a change: `launchctl bootout gui/$(id -u)/io.voidbrain.blueprints-backup`, then `launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/io.voidbrain.blueprints-backup.plist`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>io.voidbrain.blueprints-backup</string>
  <key>WorkingDirectory</key><string>/Users/<you>/Projects/NERV/Blueprints</string>
  <key>ProgramArguments</key><array>
    <string>/opt/homebrew/bin/node</string><string>src/backup-cli.ts</string><string>backup</string>
    <string>/Users/<you>/NERV-files/blueprints</string>
    <string><drive>/NERV-backups/blueprints</string>
  </array>
  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>2</integer><key>Minute</key><integer>30</integer></dict>
  <key>StandardOutPath</key><string>/tmp/blueprints-backup.log</string>
  <key>StandardErrorPath</key><string>/tmp/blueprints-backup.log</string>
</dict></plist>
```

#### The restore drill

The restore drill is the owner's step. It reads the copy and writes only to a new folder. In Terminal on the Mac, with the home backup drive connected:

1. Paste the lines below. The second line takes the drive's folder from the nightly job. Expected: `restore: N copied, 0 already there and checked`, with N the number of files in the last line of `/tmp/blueprints-backup.log`, and no problem line.

   ```bash
   cd ~/Projects/NERV/Blueprints
   COPY="$(/usr/libexec/PlistBuddy -c 'Print :ProgramArguments:4' ~/Library/LaunchAgents/io.voidbrain.blueprints-backup.plist)"
   npm run backup -- restore ~/blueprints-drill "$COPY"
   ```

2. Paste `open ~/blueprints-drill` and open one of the files. Expected: it opens as the part, picture or document it is.
3. Put `~/blueprints-drill` in the Trash and tell the agent in a Blueprints session that the restore drill is done, with the line of step 1.

## Where things are

```
src/         the format's schemas and validator, the store and the MCP server
src/mcp.ts   the MCP server (stdio); src/store.ts the read tools it calls
src/page-server.ts  the page's local service; src/page.ts what the page shows and saves (src/pictures.ts, src/models.ts)
src/app-install.ts  the page as an installed app: install, start, stop, uninstall
src/app-build.ts    the installed app's build file: makes the next version from a commit
web/         the page: an Angular app on Bricks (web/src), its axe pass (web/e2e)
test/        node --test tests, with invented data only
docs/        backlog, rules, style guide, agent procedures, audits, archive
docs/work/   backlog record and step sources (docs/BACKLOG.md is built from them)
tools/       harness checks and tools (copied from the project harness)
.github/     CI and maintenance workflows, Dependabot
```

## Working on it

- [AGENTS.md](AGENTS.md): how to work in this repository (for people and coding agents), with per-area rules in [docs/agents/areas.md](docs/agents/areas.md).
- [docs/BACKLOG.md](https://github.com/voidbrain/Blueprints/blob/backlog-views/docs/BACKLOG.md): current bugs and features, with their status and next action ([rules](docs/BACKLOG-RULES.md)); built from `docs/work/` and published on the `backlog-views` branch, `npm run work:build` writes it locally.
- [docs/STYLE-GUIDE.md](docs/STYLE-GUIDE.md): how the product looks and talks.

## Licence

[MIT](LICENSE).
