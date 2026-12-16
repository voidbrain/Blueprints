# <a id="top"></a>🏗️ Blueprints backlog

Current work ledger, reviewed 15 December 2026 against main `d058780`. Harness 14.5.2 -> 14.6.1 reconciled (F-022, PR #62), no conflicts; B-002-T01 done on the same branch.
Generated from [record sources](work/records) and [steps](work/tasks) by `npm run work:build`: edit those, not this file. [Rules](BACKLOG-RULES.md) · [Archive](archive/README.md) · [Reconciliation log](archive/reconciliation-2026.md) · [Reading the records](#how-to-use-this-file).

<!-- totals:start -->
**Remaining effort:** 44 h agent + 3.75 h owner across 43 open steps of 11 features and 3 other records. Generated from the task files.
<!-- totals:end -->

## Work items

Bugs (B-) and features (F-) in one list, in work-queue order. Steps: `effort` = remaining agent time (🟢 up to 1 h · 🟡 4 h · 🔴 8 h · 🟣 more); `h` = agent hours, owner time apart; a step status is not the record's acceptance.

### <a id="b-003"></a>[🐞 B-003](#top)

**The nightly-copy launchd job F-003-T04 records as written is not on the Mac**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔶 P2 | 🟢 Small | 0.25 h | — | [F-003-T05](#f-003-t05) | 🤖 | — | — |

💻 **→** Next: B-003-T01 — Write the nightly-copy plist on the Mac and the files folder it names, with proof in the record (Planned).

| | |
|---|---|
| **Issue** | F-003-T04 is `implemented` and [#42](https://github.com/voidbrain/Blueprints/pull/42) states that the agent wrote `~/Library/LaunchAgents/io.voidbrain.blueprints-backup.plist` and that `plutil -lint` printed OK, but the file is not on the Mac. #42 changed only README.md, F-003 records and `test/backup-job.test.ts`; the plist lives outside the repository, so nothing in Git proves it was written, and the job that ran #42 may have written it in another home folder. The files folder the job names, `~/Library/Application Support/Blueprints/files`, does not exist either (not even `~/Library/Application Support/Blueprints`). The owner's F-003-T05 (step 2 lints that plist, step 3 loads it) and the restore drill F-003-T03 cannot start. |
| **Reproduce** | On the owner's Mac, 2026-12-15 (found by a restore-drill screen): ```bash ls -la ~/Library/LaunchAgents/io.voidbrain.blueprints-backup.plist "$HOME/Library/Application Support/Blueprints" ``` Prints `No such file or directory` for both. |
| **Check** | `plutil -lint ~/Library/LaunchAgents/io.voidbrain.blueprints-backup.plist` prints `OK` on the owner's Mac, its paths match README.md, "The nightly copy and the restore drill", and the files folder it names exists (or the record says who creates it and when), so F-003-T05 can run as written. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | PRs |
|---|---|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-003-t01"></a>B-003-T01 — Write the nightly-copy plist on the Mac and the files folder it names, with proof in the record | — | 0 h | 0.25 h | Planned | — | [F-003-T05](#f-003-t05) | designs-and-mcp | [PR #60](https://github.com/voidbrain/Blueprints/pull/60) recorded |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 0.25 h | 0 of 1 completed | | | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-003.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-003-T01: [PR #60](https://github.com/voidbrain/Blueprints/pull/60) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### <a id="b-001"></a>[🐞 B-001](#top)

**part_file names a path without the extension the files folder stores**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔶 P2 | 🟢 Small | 0.5 h | — | — | 🤖 | — | — |

💻 **→** Next: B-001-T01 — part&#95;file returns the stored path with its extension, failing test first (Implemented; verification pending).

| | |
|---|---|
| **Issue** | `part_file` (src/store.ts, `partFile`) returns each file's path as `<files-folder>/<sha256 hex>`, but F-003-T01's `src/files.ts` stores a file as `<sha256 hex>.<ext>`. A path from `part_file` names no file once files are uploaded through the store. |
| **Reproduce** | Upload a part file through `src/files.ts`, then call `part_file` for that part: the returned `path` lacks the `.<ext>` the files folder holds, so it does not exist. |
| **Check** | `part_file`'s path is the stored file's path, `<files-folder>/<sha256 hex>.<ext>`, with a test across `files.ts` and `part_file`; README's `part_file` line says so. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-001-t01"></a>B-001-T01 — part&#95;file returns the stored path with its extension, failing test first | — | 0 h | 0.5 h | Implemented; verification pending | designs-and-mcp | [PR #25](https://github.com/voidbrain/Blueprints/pull/25) recorded |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 0.5 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-001.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-001-T01: [PR #25](https://github.com/voidbrain/Blueprints/pull/25) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### <a id="f-013"></a>[✨ F-013](#top)

**Reconcile Harness v14.1.0 (hand-built UI baseline)**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔶 P2 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | Harness v14.1.0 (2026-12-14) is a minor: check:conventions can report hand-built UI the shared library's role map lists (conventions.uiRoles) and hold it to docs/ui-baseline.json, which every reconcile lowers; copied tools and procedure pages changed (procedure pages split by trigger, work:close outcome fix). This repository is on 14.0.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update and the adapted pages to reconcile |
| **Check** | check-harness --strict matches v14.1.0; checks and CI green |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-013-t01"></a>F-013-T01 — Copy the changed files from v14.1.0, carry the adapted diffs, move the stamp | — | 0 h | Completed | [PR #16](https://github.com/voidbrain/Blueprints/pull/16) Harness v14.1.0 reconcile |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-013.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-013-T01: [PR #16](https://github.com/voidbrain/Blueprints/pull/16) Harness v14.1.0 reconcile. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### <a id="f-004"></a>[✨ F-004](#top)

**The blueprint page: BOM editing, Markdown notes, drop zone and 3D preview from Bricks**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🔴 Large | 8 h agent + 0.25 h owner | `clay:F-008-T02`, `bricks:F-067-T01`, `bricks:F-067-T02`, `clay:F-002-T04`, `bricks:F-053-T02` | [F-005-T02](#f-005-t02), [F-006-T04](#f-006-t04) | 🤖 | ⏳ 🧑‍🔧 | — |

💻 **→** Next: F-004-T06 — An Angular app on 🧱 @voidbrain/bricks: the page shell, build, unit tests and axe in CI (Implemented; verification pending).

| | |
|---|---|
| **Issue** | The owner edits a blueprint today only as files; there is no page to edit the BOM, write notes, drop files or preview a part. |
| **Reproduce** | No page exists in this repository. |
| **Check** | An Angular page on 🧱 Bricks edits the BOM row by row or from a pasted spreadsheet, writes notes in Markdown, takes files through a Bricks drop zone and previews STL, 3MF and GLB with the Bricks 3D viewer, showing old and new previews before a replace; axe clean. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟡 Medium | <a id="f-004-t06"></a>F-004-T06 — An Angular app on 🧱 @voidbrain/bricks: the page shell, build, unit tests and axe in CI | 2 h | 0 h | 2 h | Implemented; verification pending | — | [F-004-T01](#f-004-t01) | app | 🤖 | [PR #28](https://github.com/voidbrain/Blueprints/pull/28) planned; [PR #45](https://github.com/voidbrain/Blueprints/pull/45) queue GBP: app |
| 🟡 Medium | <a id="f-004-t01"></a>F-004-T01 — BOM edited row by row or pasted from a spreadsheet; notes in Markdown | 2 h | 0 h | 2 h | Planned | [F-004-T06](#f-004-t06), `clay:F-008-T02`, `bricks:F-067-T01`, `bricks:F-067-T02` | [F-004-T02](#f-004-t02), [F-004-T04](#f-004-t04), [F-004-T05](#f-004-t05), [F-005-T02](#f-005-t02), [F-006-T04](#f-006-t04) | app | ⏳ 🤖 | [PR #28](https://github.com/voidbrain/Blueprints/pull/28) dependsOn recorded |
| 🟡 Medium | <a id="f-004-t02"></a>F-004-T02 — Drop zone and 3D preview from 🧱 Bricks; old and new preview before a replace | 1.5 h | 0 h | 1.5 h | Planned | [F-004-T01](#f-004-t01) | [F-004-T03](#f-004-t03) | app | ⏳ 🤖 | — |
| 🟢 Small | <a id="f-004-t03"></a>F-004-T03 — Owner: check the drop zone and the old and new preview before a replace | — | 0 h | 0 h agent + 0.25 h owner | Planned | [F-004-T02](#f-004-t02) | — | app | ⏳ 🧑‍🔧 | [PR #4](https://github.com/voidbrain/Blueprints/pull/4) split |
| 🟡 Medium | <a id="f-004-t04"></a>F-004-T04 — The blueprint's 🗿 Clay board on the page, saved in the blueprint's private folder | — | 0 h | 1.5 h | Planned | [F-004-T01](#f-004-t01), `clay:F-002-T04` | — | — | ⏳ 🤖 | [PR #6](https://github.com/voidbrain/Blueprints/pull/6) recorded |
| 🟢 Small | <a id="f-004-t05"></a>F-004-T05 — The blueprint page in 🧱 Bricks' Blueprint theme, light and dark, compared with its 🗿 Clay mock | — | 0 h | 1 h | Planned | [F-004-T01](#f-004-t01), `bricks:F-053-T02` | — | — | ⏳ 🤖 | [PR #6](https://github.com/voidbrain/Blueprints/pull/6) recorded |
| 🔴 Large | **Total** | 5.5 h (3 of 6 steps) | 0 h (0 of 6 steps recorded) | 8 h agent + 0.25 h owner | 0 of 6 completed | | | | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-004.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-004-T01: [PR #28](https://github.com/voidbrain/Blueprints/pull/28) dependsOn recorded · F-004-T03: [PR #4](https://github.com/voidbrain/Blueprints/pull/4) split · F-004-T04: [PR #6](https://github.com/voidbrain/Blueprints/pull/6) recorded · F-004-T05: [PR #6](https://github.com/voidbrain/Blueprints/pull/6) recorded · F-004-T06: [PR #28](https://github.com/voidbrain/Blueprints/pull/28) planned; [PR #45](https://github.com/voidbrain/Blueprints/pull/45) queue GBP: app. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-10 |
| Verification | Pending |
| Reviewed | 2026-12-10 |

</details>

---

### <a id="f-006"></a>[✨ F-006](#top)

**Code CAD: parametric part models written as code, exported for printing**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟡 Medium | 4 h | [F-004-T01](#f-004-t01), `bricks:F-043-T02` | [F-003-T06](#f-003-t06) | 🤖 | — | — |

💻 **→** Next: F-006-T02 — Change a part by its parameters: a new part revision, previewed beside the old one (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Owner 2026-12-10 in chat: "i'd approve 3D models: code CAD and Aerodynamics of the flying wing, just save Full airflow simulation". A blueprint's printed parts are drawn by hand in a CAD program today; a change (an arm 5 mm longer) means redrawing and re-exporting by hand, with no history of why. |
| **Reproduce** | Change one dimension of a printed part of AOS 5 v5.1: no model in the blueprint can be changed by a parameter, and the STL has no source. |
| **Check** | F-006-T01 a part written as a parametric build123d model in the blueprint, its parameters named, exporting STL, 3MF and STEP by hash into the files folder (F-003); T02 the agent changes a parameter on request and the new revision is a new part revision (part@rev), previewed beside the old one |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | PRs |
|---|---|---|---|---|---|---|---|---|---|
| 🟡 Medium | <a id="f-006-t02"></a>F-006-T02 — Change a part by its parameters: a new part revision, previewed beside the old one | — | 0 h | 2 h | Implemented; verification pending | — | [F-003-T06](#f-003-t06), [F-006-T04](#f-006-t04) | cad-and-analysis | [PR #3](https://github.com/voidbrain/Blueprints/pull/3) recorded; [PR #44](https://github.com/voidbrain/Blueprints/pull/44) implemented: reviseModel and runModelScript (library); the MCP write tool is F-003-T06, the side-by-side page F-006-T04 |
| 🟢 Small | <a id="f-006-t03"></a>F-006-T03 — Run the example model with build123d and check its exports | — | 0 h | 1 h | Implemented; verification pending | — | — | cad-and-analysis | [PR #33](https://github.com/voidbrain/Blueprints/pull/33) recorded |
| 🟢 Small | <a id="f-006-t04"></a>F-006-T04 — The page shows a parametric part's old and new revision side by side | — | 0 h | 1 h | Planned | [F-006-T02](#f-006-t02), [F-004-T01](#f-004-t01), `bricks:F-043-T02` | — | cad-and-analysis | — |
| 🟡 Medium | **Total** | — | 0 h (0 of 4 steps recorded) | 4 h | 1 of 4 completed | | | | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-006-t01"></a>F-006-T01 — A parametric part as code: build123d model, named parameters, STL, 3MF and STEP exported by hash | — | 0 h | Completed | [PR #3](https://github.com/voidbrain/Blueprints/pull/3) recorded; [PR #29](https://github.com/voidbrain/Blueprints/pull/29) implemented; started by a NERV API job, stewarded; the example's run is F-006-T03 |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-006.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-006-T01: [PR #3](https://github.com/voidbrain/Blueprints/pull/3) recorded; [PR #29](https://github.com/voidbrain/Blueprints/pull/29) implemented; started by a NERV API job, stewarded; the example's run is F-006-T03 · F-006-T02: [PR #3](https://github.com/voidbrain/Blueprints/pull/3) recorded; [PR #44](https://github.com/voidbrain/Blueprints/pull/44) implemented: reviseModel and runModelScript (library); the MCP write tool is F-003-T06, the side-by-side page F-006-T04 · F-006-T03: [PR #33](https://github.com/voidbrain/Blueprints/pull/33) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-10 |
| Verification | Pending |
| Reviewed | 2026-12-10 |

</details>

---

### <a id="b-002"></a>[🐞 B-002](#top)

**check-conventions reports the public API re-exported by src/index.ts as unused**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0.5 h | — | — | 🤖 | — | — |

💻 **→** Next: B-002-T01 — Report the false positive to the harness template and reconcile the fixed tool (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Since F-004-T06 adopted the harness Angular stack, `node tools/check-conventions.mjs` reports four public functions of src/files.ts as exported but never used: uploadFile, uploadModel, unlinkFile and purgeFile. All four are public API: src/index.ts re-exports src/files.ts with `export *` and test/index.test.ts asserts them. The check counts a name's uses in the app folders only (tools/check-conventions.mjs:171-188), so library API that only tests call always looks unused: a defect of the harness tool, copied byte for byte, so it is fixed in the template first. Until then src/ is left out of `conventions.sourceDirs` and the CI step stays blocking for web/src. |
| **Reproduce** | With `"sourceDirs": ["web/src", "src"]` in .harness.json, `node tools/check-conventions.mjs` exits 1 and names uploadFile (src/files.ts:132), uploadModel (:192), unlinkFile (:240) and purgeFile (:272). |
| **Check** | With src back in conventions.sourceDirs, check-conventions passes on main with the star re-export unchanged. |

**Steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="b-002-t01"></a>B-002-T01 — Report the false positive to the harness template and reconcile the fixed tool | — | 0 h | 0.5 h | Implemented; verification pending | app | [PR #45](https://github.com/voidbrain/Blueprints/pull/45) recorded; [PR #59](https://github.com/voidbrain/Blueprints/pull/59) fix waits on a harness release carrying B-182; [PR #61](https://github.com/voidbrain/Blueprints/pull/61) queue Q3: skipped, waits on a reconcile to Harness v14.6.1; [PR #62](https://github.com/voidbrain/Blueprints/pull/62) src/index.ts declared public API, after the F-022 reconcile |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 0.5 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/B-002.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: B-002-T01: [PR #45](https://github.com/voidbrain/Blueprints/pull/45) recorded; [PR #59](https://github.com/voidbrain/Blueprints/pull/59) fix waits on a harness release carrying B-182; [PR #61](https://github.com/voidbrain/Blueprints/pull/61) queue Q3: skipped, waits on a reconcile to Harness v14.6.1; [PR #62](https://github.com/voidbrain/Blueprints/pull/62) src/index.ts declared public API, after the F-022 reconcile. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### <a id="f-014"></a>[✨ F-014](#top)

**Reconcile Harness 14.1.0 -> 14.2.0**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | Harness v14.2.0 (2026-12-14) is a minor: the copied docs/agents/skills.md gains "Adopted external skills" (modern-web-guidance pinned to 1.0.4, telemetry off) and tools/behaviour.mjs a grader fix. This repository is on 14.1.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.2.0; checks and CI green |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-014-t01"></a>F-014-T01 — Copy the changed files from v14.2.0 and move the stamp | — | 0 h | Completed | [PR #19](https://github.com/voidbrain/Blueprints/pull/19) Harness v14.2.0 reconcile |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-014.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-014-T01: [PR #19](https://github.com/voidbrain/Blueprints/pull/19) Harness v14.2.0 reconcile. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### <a id="f-015"></a>[✨ F-015](#top)

**Reconcile Harness 14.2.0 -> 14.2.1**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0 h | — | — | — | — | — |

💻 **→** Next: all steps closed; verify and close the record.

| | |
|---|---|
| **Issue** | Harness v14.2.1 (2026-12-14) is a patch: the copied tools/work-items.mjs makes work:pr refuse a record ID of a JSON record unless --all-steps (B-175; a wrong call named 56 steps in one PR), tools/verification.mjs gains a JSDoc block, docs/agents/pull-requests.md names the step form. This repository is on 14.2.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.2.1; checks and CI green |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | PRs |
|---|---|---|---|---|---|---|
| — | **Total** | — | 0 h (0 of 1 steps recorded) | 0 h | 1 of 1 completed | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-015-t01"></a>F-015-T01 — Copy the changed files from v14.2.1 and move the stamp | — | 0 h | Completed | [PR #27](https://github.com/voidbrain/Blueprints/pull/27) recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-015.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-015-T01: [PR #27](https://github.com/voidbrain/Blueprints/pull/27) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### <a id="f-020"></a>[✨ F-020](#top)

**Plausible-range warnings for aero inputs (mass, CG)**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 1 h | — | — | 🤖 | — | — |

💻 **→** Next: F-020-T01 — Warn on implausible aero inputs: mass against wing loading, CG against the reference chord (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Review of #56 (coordinator, 2026-12-15): aero/inputs.json accepts any positive mass and CG, so a typo (365 kg, CG in mm) runs AVL and writes a note without a hint. |
| **Reproduce** | Set massKg to 365 or cgXm to 167 in a version's aero/inputs.json and run node src/aero-cli.ts: it runs and the validator accepts the result. |
| **Check** | The validator or the command warns (does not fail) when the mass or the CG is outside a plausible range for the model's reference area and chord |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-020-t01"></a>F-020-T01 — Warn on implausible aero inputs: mass against wing loading, CG against the reference chord | — | 0 h | 1 h | Implemented; verification pending | cad-and-analysis | [PR #56](https://github.com/voidbrain/Blueprints/pull/56) recorded; [PR #58](https://github.com/voidbrain/Blueprints/pull/58) implemented |
| 🟢 Small | **Total** | — | 0 h (0 of 1 steps recorded) | 1 h | 0 of 1 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-020.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-020-T01: [PR #56](https://github.com/voidbrain/Blueprints/pull/56) recorded; [PR #58](https://github.com/voidbrain/Blueprints/pull/58) implemented. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### <a id="f-022"></a>[✨ F-022](#top)

**Reconcile Harness 14.5.2 -> 14.6.1**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🟢 Small | 0.5 h | — | — | 🤖 | — | — |

💻 **→** Next: F-022-T01 — Copy the changed files from v14.6.1 and move the stamp (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Harness v14.5.3, v14.5.4, v14.6.0 and v14.6.1 (2026-12-15): copied tools read git and gh output over 1 MiB (B-188), record notes and style guide entries are one file each (B-189), parallel-work splits out parallel-work-tasks.md (F-148), and merge-when-green reruns a gate that failed on an unstarted job (B-191). This repository is on 14.5.2, and B-002-T01 needs the check-conventions fix these releases carry. |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update and the adapted files to reconcile by hand |
| **Check** | check-harness --strict matches v14.6.1; checks and CI green |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Areas | PRs |
|---|---|---|---|---|---|---|---|
| 🟢 Small | <a id="f-022-t01"></a>F-022-T01 — Copy the changed files from v14.6.1 and move the stamp | — | 0 h | 0.25 h | Implemented; verification pending | maintenance | [PR #62](https://github.com/voidbrain/Blueprints/pull/62) harness 14.6.1 reconcile |
| 🟢 Small | <a id="f-022-t02"></a>F-022-T02 — Reconcile the adapted files by hand from the v14.5.2..v14.6.1 diff | — | 0 h | 0.25 h | Implemented; verification pending | maintenance | [PR #62](https://github.com/voidbrain/Blueprints/pull/62) adapted files reconciled |
| 🟢 Small | **Total** | — | 0 h (0 of 2 steps recorded) | 0.5 h | 0 of 2 completed | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-022.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-022-T01: [PR #62](https://github.com/voidbrain/Blueprints/pull/62) harness 14.6.1 reconcile · F-022-T02: [PR #62](https://github.com/voidbrain/Blueprints/pull/62) adapted files reconciled. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### <a id="f-001"></a>[✨ F-001](#top)

**Repository, data store and format: code and data repositories, harness, schemas and validator, AOS 5 v5.1 as the first blueprint**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟡 Medium | 3 h agent + 0.5 h owner | — | — | 🤖 | 🧑‍🔧 | — |

💻 **→** Next: F-001-T04 — AOS 5 v5.1 as the first blueprint: the agent derives the model's BOM by reading 🚁 FPVBuddy's 3 drones and enters it here (Implemented; verification pending).

| | |
|---|---|
| **Issue** | The F-027-T05 evaluation (coordinator `docs/ideas/blueprints.md`, 2026-12-10) recommends one public repository for the code and one private repository for the blueprint text, with big files outside Git in a folder on the Mac named by SHA-256. There is no folder format, schema or validator yet, and no blueprint. |
| **Reproduce** | Before this record: voidbrain/Blueprints and voidbrain/blueprints-data held only an initial commit; no format, schema, validator or blueprint exists. |
| **Check** | Both repositories exist (code public, data private); this repository has the harness, Node 24 TypeScript, CI and a README with 🏗️; schemas and a validator for blueprint, version, BOM, parts by revision and files by hash pass tests with invented data; AOS 5 v5.1 is the first blueprint in the private data repository and validates. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-001-t04"></a>F-001-T04 — AOS 5 v5.1 as the first blueprint: the agent derives the model's BOM by reading 🚁 FPVBuddy's 3 drones and enters it here | 1 h | 0 h | 1 h | Implemented; verification pending | — | [F-001-T08](#f-001-t08), [F-001-T10](#f-001-t10) | designs-and-mcp | 🤖 | [PR #30](https://github.com/voidbrain/Blueprints/pull/30) owner answers 2026-12-14 recorded; [PR #31](https://github.com/voidbrain/Blueprints/pull/31) owner answers 2026-12-14 recorded; [PR #36](https://github.com/voidbrain/Blueprints/pull/36) files may be empty; AOS 5 v5.1 BOM data in blueprints-data#5 |
| 🟢 Small | <a id="f-001-t05"></a>F-001-T05 — Owner: upload the AOS 5 mounting technical drawing (an image) | — | 0 h | 0 h agent + 0.25 h owner | Planned | — | [F-001-T08](#f-001-t08) | designs-and-mcp | [🧑‍🔧](work/records/F-001.md) | [PR #4](https://github.com/voidbrain/Blueprints/pull/4) split; [PR #30](https://github.com/voidbrain/Blueprints/pull/30) owner answers 2026-12-14 recorded |
| 🟢 Small | <a id="f-001-t07"></a>F-001-T07 — Give blueprints-data a format and validation check in CI (JSON schema plus Prettier) | — | 0 h | 1 h | Implemented; verification pending | — | — | designs-and-mcp | 🤖 | [PR #18](https://github.com/voidbrain/Blueprints/pull/18) recorded; [PR #25](https://github.com/voidbrain/Blueprints/pull/25) recorded |
| 🟢 Small | <a id="f-001-t09"></a>F-001-T09 — Owner: hand over the folder of STLs printed for the AOS 5 v5.1 drones | — | 0 h | 0 h agent + 0.25 h owner | Planned | — | [F-001-T10](#f-001-t10) | designs-and-mcp | [🧑‍🔧](work/records/F-001.md) | [PR #32](https://github.com/voidbrain/Blueprints/pull/32) recorded |
| 🟢 Small | <a id="f-001-t08"></a>F-001-T08 — Store the AOS 5 mounting drawing by hash, link it to version 5.1 and add its screws, standoffs, straps and wires to the BOM | 0.5 h | 0 h | 0.5 h | Planned | [F-001-T04](#f-001-t04), [F-001-T05](#f-001-t05) | — | designs-and-mcp | ⏳ 🤖 | [PR #30](https://github.com/voidbrain/Blueprints/pull/30) owner answers 2026-12-14 recorded; [PR #31](https://github.com/voidbrain/Blueprints/pull/31) owner answers 2026-12-14 recorded |
| 🟢 Small | <a id="f-001-t10"></a>F-001-T10 — Store the owner's STLs by hash as AOS 5 v5.1's printed TPU parts and link them to version 5.1 | 0.5 h | 0 h | 0.5 h | Planned | [F-001-T04](#f-001-t04), [F-001-T09](#f-001-t09) | — | designs-and-mcp | ⏳ 🤖 | [PR #32](https://github.com/voidbrain/Blueprints/pull/32) recorded |
| 🟡 Medium | **Total** | 5.5 h (6 of 10 steps) | 0 h (0 of 10 steps recorded) | 3 h agent + 0.5 h owner | 4 of 10 completed | | | | | |

<details><summary>Done steps (4)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-001-t01"></a>F-001-T01 — 🧑 Owner: create the public code repository and the private data repository, or let the agent create them | 0 h | 0 h | Completed | — |
| — | <a id="f-001-t02"></a>F-001-T02 — Harness, Node 24 TypeScript, CI, README with the icon 🏗️ | 1.5 h | 0 h | Completed | [PR #1](https://github.com/voidbrain/Blueprints/pull/1) Harness v12.9.2, Node 24 TypeScript scaffold and the plan |
| — | <a id="f-001-t03"></a>F-001-T03 — Schemas and a validator for blueprint, version, BOM, parts by revision and files by hash; tests with invented data | 2 h | 0 h | Completed | [PR #20](https://github.com/voidbrain/Blueprints/pull/20) implemented; awaiting CI; [PR #34](https://github.com/voidbrain/Blueprints/pull/34) closing sweep 2026-12-14 |
| — | <a id="f-001-t06"></a>F-001-T06 — Reconcile to Harness 13.1.1 with built backlog views | — | 0 h | Completed | [PR #7](https://github.com/voidbrain/Blueprints/pull/7) Harness reconcile to 13.1.1 |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-001.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-001-T02: [PR #1](https://github.com/voidbrain/Blueprints/pull/1) Harness v12.9.2, Node 24 TypeScript scaffold and the plan · F-001-T03: [PR #20](https://github.com/voidbrain/Blueprints/pull/20) implemented; awaiting CI; [PR #34](https://github.com/voidbrain/Blueprints/pull/34) closing sweep 2026-12-14 · F-001-T04: [PR #30](https://github.com/voidbrain/Blueprints/pull/30) owner answers 2026-12-14 recorded; [PR #31](https://github.com/voidbrain/Blueprints/pull/31) owner answers 2026-12-14 recorded; [PR #36](https://github.com/voidbrain/Blueprints/pull/36) files may be empty; AOS 5 v5.1 BOM data in blueprints-data#5 · F-001-T05: [PR #4](https://github.com/voidbrain/Blueprints/pull/4) split; [PR #30](https://github.com/voidbrain/Blueprints/pull/30) owner answers 2026-12-14 recorded · F-001-T06: [PR #7](https://github.com/voidbrain/Blueprints/pull/7) Harness reconcile to 13.1.1 · F-001-T07: [PR #18](https://github.com/voidbrain/Blueprints/pull/18) recorded; [PR #25](https://github.com/voidbrain/Blueprints/pull/25) recorded · F-001-T08: [PR #30](https://github.com/voidbrain/Blueprints/pull/30) owner answers 2026-12-14 recorded; [PR #31](https://github.com/voidbrain/Blueprints/pull/31) owner answers 2026-12-14 recorded · F-001-T09: [PR #32](https://github.com/voidbrain/Blueprints/pull/32) recorded · F-001-T10: [PR #32](https://github.com/voidbrain/Blueprints/pull/32) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-10 |
| Verification | Pending |
| Reviewed | 2026-12-10 |

</details>

---

### <a id="f-003"></a>[✨ F-003](#top)

**The files folder: files by SHA-256, never overwritten, gated writes and a nightly checked copy**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟡 Medium | 3.75 h agent + 0.75 h owner | [B-003-T01](#b-003-t01), [F-006-T02](#f-006-t02) | — | 🤖 | ⏳ 🧑‍🔧 | — |

💻 **→** Next: F-003-T02 — Nightly copy to the off-host folders, checked by hash; restore drill (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Part files (STL, 3MF, STEP, GLB, PDFs, photos) need a home outside Git that never loses or silently replaces a file, and a backup the owner can restore. |
| **Reproduce** | No files folder, write tool or backup exists. |
| **Check** | Files are stored as `<sha256>.<ext>` and never overwritten; upload and unlink write tools are gated by approval; a purge happens only on an owner card; a nightly copy goes to the off-host folder, checked by hash, and a restore drill passes. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟡 Medium | <a id="f-003-t02"></a>F-003-T02 — Nightly copy to the off-host folders, checked by hash; restore drill | 1.5 h | 0 h | 1.5 h | Implemented; verification pending | — | [F-003-T03](#f-003-t03), [F-003-T04](#f-003-t04) | designs-and-mcp | 🤖 | [PR #24](https://github.com/voidbrain/Blueprints/pull/24) |
| 🟢 Small | <a id="f-003-t04"></a>F-003-T04 — Write the launchd job for the nightly copy to iCloud Drive (NERV-backups/blueprints), not loaded | 0.25 h | 0 h | 0.25 h | Implemented; verification pending | [F-003-T02](#f-003-t02) | [F-003-T05](#f-003-t05) | designs-and-mcp | 🤖 | [PR #30](https://github.com/voidbrain/Blueprints/pull/30) owner answers 2026-12-14 recorded; [PR #42](https://github.com/voidbrain/Blueprints/pull/42) implemented: job written and linted, not loaded |
| 🟢 Small | <a id="f-003-t05"></a>F-003-T05 — Owner: turn on iCloud Drive on this Mac if needed, then load the nightly copy | — | 0 h | 0 h agent + 0.25 h owner | Planned | [F-003-T04](#f-003-t04), [B-003-T01](#b-003-t01) | [F-003-T03](#f-003-t03) | designs-and-mcp | ⏳ 🧑‍🔧 | [PR #30](https://github.com/voidbrain/Blueprints/pull/30) owner answers 2026-12-14 recorded; [PR #31](https://github.com/voidbrain/Blueprints/pull/31) owner answers 2026-12-14 recorded |
| 🟢 Small | <a id="f-003-t03"></a>F-003-T03 — Owner: run the restore drill from the off-host copy | — | 0 h | 0 h agent + 0.5 h owner | Planned | [F-003-T02](#f-003-t02), [F-003-T05](#f-003-t05) | — | designs-and-mcp | ⏳ 🧑‍🔧 | [PR #4](https://github.com/voidbrain/Blueprints/pull/4) split |
| 🟡 Medium | <a id="f-003-t06"></a>F-003-T06 — MCP write tools for upload, unlink, purge and revise&#95;model, each with an approval card | — | 0 h | 2 h | Planned | [F-006-T02](#f-006-t02) | — | designs-and-mcp | ⏳ 🤖 | — |
| 🟡 Medium | **Total** | 3.75 h (3 of 6 steps) | 0 h (0 of 6 steps recorded) | 3.75 h agent + 0.75 h owner | 1 of 6 completed | | | | | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-003-t01"></a>F-003-T01 — Files by SHA-256, never overwritten; upload and unlink write tools gated by approval; purge only on an owner card | 2 h | 0 h | Completed | [PR #22](https://github.com/voidbrain/Blueprints/pull/22) implemented; started by a NERV API job |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-003.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-003-T01: [PR #22](https://github.com/voidbrain/Blueprints/pull/22) implemented; started by a NERV API job · F-003-T02: [PR #24](https://github.com/voidbrain/Blueprints/pull/24) · F-003-T03: [PR #4](https://github.com/voidbrain/Blueprints/pull/4) split · F-003-T04: [PR #30](https://github.com/voidbrain/Blueprints/pull/30) owner answers 2026-12-14 recorded; [PR #42](https://github.com/voidbrain/Blueprints/pull/42) implemented: job written and linted, not loaded · F-003-T05: [PR #30](https://github.com/voidbrain/Blueprints/pull/30) owner answers 2026-12-14 recorded; [PR #31](https://github.com/voidbrain/Blueprints/pull/31) owner answers 2026-12-14 recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-10 |
| Verification | Pending |
| Reviewed | 2026-12-10 |

</details>

---

### <a id="f-002"></a>[✨ F-002](#top)

**Read tools over MCP: blueprint_lookup, part_file and bom_check**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🔴 Large | 7.5 h | — | — | 🤖 | — | — |

💻 **→** Next: F-002-T02 — bom&#95;check against 🚁 FPVBuddy's list&#95;spares; returns the one inbox item's text for 𖣂 NERV to deliver (Implemented; verification pending).

| | |
|---|---|
| **Issue** | 𖣂 NERV prints a part by chat ("print Smoke's left bottom foot") and 🚁 FPVBuddy draws a drone from its blueprint, but nothing answers which file, count, side, material and profile belong to a part, or what a BOM still lacks. |
| **Reproduce** | No MCP server or read tool exists in this repository. |
| **Check** | An MCP server on the Mac, like FPVBuddy's, offers `blueprint_lookup` and `part_file` (part, side, position, count, material, profile name) with validated inputs and outputs, and a read-only `bom_check` against 🚁 FPVBuddy's `list_spares` that returns the text of one inbox item with what is missing, which 𖣂 NERV delivers (nerv:F-159-T07); tests across tool and store with invented data and a fake FPVBuddy server. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | PRs |
|---|---|---|---|---|---|---|---|---|---|
| 🟡 Medium | <a id="f-002-t02"></a>F-002-T02 — bom&#95;check against 🚁 FPVBuddy's list&#95;spares; returns the one inbox item's text for 𖣂 NERV to deliver | 1.5 h | 0 h | 1.5 h | Implemented; verification pending | — | [F-002-T03](#f-002-t03) | designs-and-mcp | [PR #25](https://github.com/voidbrain/Blueprints/pull/25) recorded; [PR #35](https://github.com/voidbrain/Blueprints/pull/35) implemented; reworked after NERV job coding-f-002-t02-561b3b1a |
| 🟡 Medium | <a id="f-002-t03"></a>F-002-T03 — Gauntlet cases for blueprint&#95;lookup and bom&#95;check (blueprints-v1), Italian and English | — | 0 h | 2 h | Implemented; verification pending | [F-002-T02](#f-002-t02) | — | designs-and-mcp | [PR #9](https://github.com/voidbrain/Blueprints/pull/9) 2026-12-13 gap review proposals 10, 12; [PR #43](https://github.com/voidbrain/Blueprints/pull/43) implemented; pack, snapshot and CI step |
| 🟡 Medium | <a id="f-002-t04"></a>F-002-T04 — part&#95;file returns the part side and print profile name, and a way for NERV to get the file | — | 0 h | 4 h | Implemented; verification pending | — | — | designs-and-mcp | [PR #52](https://github.com/voidbrain/Blueprints/pull/52) recorded |
| 🔴 Large | **Total** | 3.5 h (2 of 4 steps) | 0 h (0 of 4 steps recorded) | 7.5 h | 1 of 4 completed | | | | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-002-t01"></a>F-002-T01 — blueprint&#95;lookup and part&#95;file (part, side, position, count, material, profile name) | 2 h | 0 h | Completed | [PR #21](https://github.com/voidbrain/Blueprints/pull/21) implemented; started by a NERV API job |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-002.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-002-T01: [PR #21](https://github.com/voidbrain/Blueprints/pull/21) implemented; started by a NERV API job · F-002-T02: [PR #25](https://github.com/voidbrain/Blueprints/pull/25) recorded; [PR #35](https://github.com/voidbrain/Blueprints/pull/35) implemented; reworked after NERV job coding-f-002-t02-561b3b1a · F-002-T03: [PR #9](https://github.com/voidbrain/Blueprints/pull/9) 2026-12-13 gap review proposals 10, 12; [PR #43](https://github.com/voidbrain/Blueprints/pull/43) implemented; pack, snapshot and CI step · F-002-T04: [PR #52](https://github.com/voidbrain/Blueprints/pull/52) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-10 |
| Verification | Pending |
| Reviewed | 2026-12-10 |

</details>

---

### <a id="f-005"></a>[✨ F-005](#top)

**Wiring and top view: wiring.json, layout.json, the DIYFPV import and the blueprint_drawing tool**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🔴 Large | 4.5 h agent + 0.5 h owner | [F-004-T01](#f-004-t01) | — | 🤖 | ⏳ 🧑‍🔧 | — |

💻 **→** Next: F-005-T01 — wiring.json and layout.json (stacks, positions m1 to m4); DIYFPV import of the AOS 5 v5.1 build (Planned).

| | |
|---|---|
| **Issue** | The blueprint supplies the drawing for a build's view (owner 2026-12-03): parts, pads, wires and positions. None of it is stored yet, and the AOS 5 v5.1 wiring exists only on the owner's DIYFPV build page. |
| **Reproduce** | No `wiring.json`, `layout.json`, import or `blueprint_drawing` tool exists. |
| **Check** | `wiring.json` (parts, pads with labels, wires pad to pad) and `layout.json` (positions, stacks, motors m1 to m4 in Betaflight order) validate; the AOS 5 v5.1 build is imported from DIYFPV into the private data repository; `blueprint_drawing` returns both; the page shows the wiring and top views. |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟡 Medium | <a id="f-005-t01"></a>F-005-T01 — wiring.json and layout.json (stacks, positions m1 to m4); DIYFPV import of the AOS 5 v5.1 build | 2.5 h | 0 h | 2.5 h | Planned | — | [F-005-T02](#f-005-t02), [F-005-T03](#f-005-t03) | app | 🤖 | [PR #23](https://github.com/voidbrain/Blueprints/pull/23) schemas part, aircraft convention; the DIYFPV import is still open; [PR #48](https://github.com/voidbrain/Blueprints/pull/48) DIYFPV export and terms checked; the import waits on the owner's saved build page |
| 🟡 Medium | <a id="f-005-t02"></a>F-005-T02 — blueprint&#95;drawing read tool and the wiring and top views on the page | 2 h | 0 h | 2 h | Planned | [F-005-T01](#f-005-t01), [F-004-T01](#f-004-t01) | [F-005-T04](#f-005-t04) | app | ⏳ 🤖 | — |
| 🟢 Small | <a id="f-005-t03"></a>F-005-T03 — Owner: check the DIYFPV import of the AOS 5 v5.1 build (stacks, positions m1 to m4) | — | 0 h | 0 h agent + 0.25 h owner | Planned | [F-005-T01](#f-005-t01) | — | app | ⏳ 🧑‍🔧 | [PR #4](https://github.com/voidbrain/Blueprints/pull/4) split |
| 🟢 Small | <a id="f-005-t04"></a>F-005-T04 — Owner: check the wiring and top views on the page | — | 0 h | 0 h agent + 0.25 h owner | Planned | [F-005-T02](#f-005-t02) | — | app | ⏳ 🧑‍🔧 | [PR #4](https://github.com/voidbrain/Blueprints/pull/4) split |
| 🔴 Large | **Total** | 4.5 h (2 of 4 steps) | 0 h (0 of 4 steps recorded) | 4.5 h agent + 0.5 h owner | 0 of 4 completed | | | | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-005.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-005-T01: [PR #23](https://github.com/voidbrain/Blueprints/pull/23) schemas part, aircraft convention; the DIYFPV import is still open; [PR #48](https://github.com/voidbrain/Blueprints/pull/48) DIYFPV export and terms checked; the import waits on the owner's saved build page · F-005-T03: [PR #4](https://github.com/voidbrain/Blueprints/pull/4) split · F-005-T04: [PR #4](https://github.com/voidbrain/Blueprints/pull/4) split. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-10 |
| Verification | Pending |
| Reviewed | 2026-12-10 |

</details>

---

### <a id="f-007"></a>[✨ F-007](#top)

**Flying wing aerodynamics: polars, coefficients and stability from a vortex-lattice model**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🟡 Implemented | 🔹 P3 | 🔴 Large | 5 h | — | — | 🤖 | — | — |

💻 **→** Next: F-007-T01 — The flying wing as a vortex-lattice model (AVL or XFLR5), planform and airfoils from the blueprint (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Owner 2026-12-10 in chat: "i'd approve 3D models: code CAD and Aerodynamics of the flying wing, just save Full airflow simulation". The flying wing idea (coordinator docs/ideas/solar-patrol-wing.md) has numbers from estimates only: no lift and drag polars, no stability margin, no coefficient a design change can be checked against. |
| **Reproduce** | Ask for the flying wing's CL, CD, CM and static margin at cruise: no model or tool in the solution answers. |
| **Check** | F-007-T01 the flying wing's planform and airfoils as an AVL or XFLR5 model in the blueprint (open tools, run on the Mac); T02 polars, coefficients, neutral point and static margin saved as the blueprint's notes, rerun on each version; full airflow simulation (CFD) is not here: saved as an idea |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | PRs |
|---|---|---|---|---|---|---|---|---|---|
| 🟡 Medium | <a id="f-007-t01"></a>F-007-T01 — The flying wing as a vortex-lattice model (AVL or XFLR5), planform and airfoils from the blueprint | — | 0 h | 3 h | Implemented; verification pending | — | [F-007-T02](#f-007-t02) | cad-and-analysis | [PR #3](https://github.com/voidbrain/Blueprints/pull/3) recorded; [PR #45](https://github.com/voidbrain/Blueprints/pull/45) queue GBP: skipped; [PR #49](https://github.com/voidbrain/Blueprints/pull/49) queue BH: implemented (model in blueprints-data#7) |
| 🟡 Medium | <a id="f-007-t02"></a>F-007-T02 — Flying wing results: polars, coefficients, neutral point and static margin in the blueprint's notes, rerun per version | — | 0 h | 2 h | Implemented; verification pending | [F-007-T01](#f-007-t01) | — | cad-and-analysis | [PR #3](https://github.com/voidbrain/Blueprints/pull/3) recorded; [PR #56](https://github.com/voidbrain/Blueprints/pull/56) queue BL3: implemented (results in blueprints-data#8) |
| 🔴 Large | **Total** | — | 0 h (0 of 2 steps recorded) | 5 h | 0 of 2 completed | | | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-007.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-007-T01: [PR #3](https://github.com/voidbrain/Blueprints/pull/3) recorded; [PR #45](https://github.com/voidbrain/Blueprints/pull/45) queue GBP: skipped; [PR #49](https://github.com/voidbrain/Blueprints/pull/49) queue BH: implemented (model in blueprints-data#7) · F-007-T02: [PR #3](https://github.com/voidbrain/Blueprints/pull/3) recorded; [PR #56](https://github.com/voidbrain/Blueprints/pull/56) queue BL3: implemented (results in blueprints-data#8). — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-10 |
| Verification | Pending |
| Reviewed | 2026-12-10 |

</details>

---

### <a id="f-008"></a>[✨ F-008](#top)

**Milled parts: carbon plates cut on the Cubiko CNC**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🔴 Large | 5.5 h agent + 0.5 h owner | — | — | 🤖 | 🧑‍🔧 | ⏳ 🤔 |

💻 **→** Next: F-008-T01 — A part's process (printed or milled): a milled revision names its cut file by hash; machine, tool and milling profiles as blueprints-data's data (Implemented; verification pending).

| | |
|---|---|
| **Issue** | Owner 2026-12-10 in chat: "do you see cubiko cnc in backlog?", then "yes" to a Blueprints record. Carbon plates are milled on a Genmitsu Cubiko; the machine file, the tool library and five versions of the owner's carbon milling workflow live in a loose folder on the Mac (~/Projects/cnc), outside any blueprint; a part cannot say it is milled, and its cut file has no place. |
| **Reproduce** | Look for the AOS 5 camera plate's cut file, the Cubiko's settings or the 2 mm carbon milling steps in a blueprint: none is there. |
| **Check** | F-008-T01 a part says how it is made (printed or milled); a milled part's revision names its cut file (DXF or SVG) by hash; the machine and tool profiles and the milling workflow are data in blueprints-data; T02 the owner OKs each file moved from ~/Projects/cnc; T03 a code-CAD plate (F-006) exports its DXF with the drill and cut steps named from the workflow |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟡 Medium | <a id="f-008-t01"></a>F-008-T01 — A part's process (printed or milled): a milled revision names its cut file by hash; machine, tool and milling profiles as blueprints-data's data | — | 0 h | 2 h | Implemented; verification pending | — | [F-008-T02](#f-008-t02), [F-008-T03](#f-008-t03), [F-008-T04](#f-008-t04), [F-008-T06](#f-008-t06) | designs-and-mcp | 🤖 | [PR #26](https://github.com/voidbrain/Blueprints/pull/26) implemented; started by a NERV API job, reworked by a steward |
| 🟡 Medium | <a id="f-008-t03"></a>F-008-T03 — A code-CAD carbon plate exports its DXF for the Cubiko, the drill and cut steps from the workflow | — | 0 h | 2 h | Implemented; verification pending | [F-008-T01](#f-008-t01) | — | cad-and-analysis | 🤖 | [PR #5](https://github.com/voidbrain/Blueprints/pull/5) recorded; [PR #45](https://github.com/voidbrain/Blueprints/pull/45) queue GBP: plate DXF |
| 🟢 Small | <a id="f-008-t04"></a>F-008-T04 — A BOM row of kind printed names a printed part only | — | 0 h | 0.5 h | Implemented; verification pending | [F-008-T01](#f-008-t01) | — | designs-and-mcp | 🤖 | — |
| 🟢 Small | <a id="f-008-t05"></a>F-008-T05 — Owner: finish the own 5" frame in Fusion 360 and its carbon cutting tests on the Cubiko | — | 0 h | 0 h | Planned | — | [F-008-T06](#f-008-t06) | designs-and-mcp | [🧑‍🔧](work/records/F-008.md) | [PR #30](https://github.com/voidbrain/Blueprints/pull/30) owner answers 2026-12-14 recorded |
| 🟢 Small | <a id="f-008-t02"></a>F-008-T02 — Owner: OK each file from ~/Projects/cnc moved into blueprints-data | — | 0 h | 0 h agent + 0.5 h owner | Planned | [F-008-T01](#f-008-t01) | — | designs-and-mcp | ⏳ 🤔 | [PR #5](https://github.com/voidbrain/Blueprints/pull/5) recorded |
| 🟢 Small | <a id="f-008-t06"></a>F-008-T06 — Import the owner's own 5" frame from Fusion 360 (STEP, DXF) as a new blueprint with milled plates | 1 h | 0 h | 1 h | Planned | [F-008-T01](#f-008-t01), [F-008-T05](#f-008-t05) | — | designs-and-mcp | ⏳ 🤖 | [PR #30](https://github.com/voidbrain/Blueprints/pull/30) owner answers 2026-12-14 recorded |
| 🔴 Large | **Total** | 1 h (1 of 6 steps) | 0 h (0 of 6 steps recorded) | 5.5 h agent + 0.5 h owner | 0 of 6 completed | | | | | |

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-008.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-008-T01: [PR #26](https://github.com/voidbrain/Blueprints/pull/26) implemented; started by a NERV API job, reworked by a steward · F-008-T02: [PR #5](https://github.com/voidbrain/Blueprints/pull/5) recorded · F-008-T03: [PR #5](https://github.com/voidbrain/Blueprints/pull/5) recorded; [PR #45](https://github.com/voidbrain/Blueprints/pull/45) queue GBP: plate DXF · F-008-T05: [PR #30](https://github.com/voidbrain/Blueprints/pull/30) owner answers 2026-12-14 recorded · F-008-T06: [PR #30](https://github.com/voidbrain/Blueprints/pull/30) owner answers 2026-12-14 recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-10 |
| Verification | Pending |
| Reviewed | 2026-12-10 |

</details>

---

### <a id="f-009"></a>[✨ F-009](#top)

**First fixed-wing draft blueprint: Gremlin 640 mm plank, two owner decisions open**

| Status | Priority | Effort | Remaining | Depends on | Unlocks | Agent | Procedures | Decisions |
|---|---|---|---|---|---|:---:|:---:|:---:|
| 🔴 Open | 🔹 P3 | 🟢 Small | 1.25 h owner | — | — | — | ⏳ 🧑‍🔧 | 🤔 |

🧑 **→** Next: [🤔](work/records/F-009.md#decision-gremlin-choices) F-009-T02 — Owner: pick the motor model and DJI O3 or O4 Pro (Planned).

| | |
|---|---|
| **Issue** | Owner 2026-12-14 in chat, on the first fixed-wing build: "can be a good draft." The design (a 640 mm FPV plank printed in LW-PLA, Stage 1 of the coordinator idea docs/ideas/solar-patrol-wing.md) had no blueprint; its parts, physics estimates and open choices lived only in chat. |
| **Reproduce** | Look for the 640 mm plank's parts list, power estimates or open choices in blueprints-data: none is there before 2026-12-14. |
| **Check** | F-009-T01 the draft (v0.1: parts list, physics estimates marked as estimates, bench and CG checks before first flight) is in the private blueprints-data under blueprints/gremlin-640; T02 the owner picks the motor model and DJI O3 or O4 Pro (firmware and board answered 2026-12-14), and v0.1 records the answers; T03 the first mission flight on ArduPlane, after the maiden flight |

**Feature steps**

| Effort | Step | Estimate | Actual | Remaining | Status | Depends on | Unlocks | Areas | Who | PRs |
|---|---|---|---|---|---|---|---|---|:---:|---|
| 🟢 Small | <a id="f-009-t02"></a>F-009-T02 — Owner: pick the motor model and DJI O3 or O4 Pro | — | 0 h | 0 h agent + 0.25 h owner | Planned | — | [F-009-T03](#f-009-t03) | designs-and-mcp | [🤔](work/records/F-009.md#decision-gremlin-choices) | [PR #10](https://github.com/voidbrain/Blueprints/pull/10) recorded; [PR #11](https://github.com/voidbrain/Blueprints/pull/11) board choice note; [PR #17](https://github.com/voidbrain/Blueprints/pull/17) firmware and board answer |
| 🟢 Small | <a id="f-009-t03"></a>F-009-T03 — Owner: fly the first ArduPlane mission, after the maiden flight | — | 0 h | 0 h agent + 1 h owner | Planned | [F-009-T02](#f-009-t02) | — | designs-and-mcp | ⏳ 🧑‍🔧 | [PR #17](https://github.com/voidbrain/Blueprints/pull/17) recorded |
| 🟢 Small | **Total** | — | 0 h (0 of 3 steps recorded) | 1.25 h owner | 1 of 3 completed | | | | | |

<details><summary>Done steps (1)</summary>

| Effort | Step | Estimate | Actual | Status | PRs |
|---|---|---|---|---|---|
| — | <a id="f-009-t01"></a>F-009-T01 — The draft blueprint gremlin-640 v0.1 in blueprints-data | — | 0 h | Completed | [PR #10](https://github.com/voidbrain/Blueprints/pull/10) recorded |

</details>

<details>
<summary>Next action, estimates and evidence</summary>

[Full notes & evidence](work/records/F-009.md)

| Field | Value |
|---|---|
| PR / evidence | Steps: F-009-T01: [PR #10](https://github.com/voidbrain/Blueprints/pull/10) recorded · F-009-T02: [PR #10](https://github.com/voidbrain/Blueprints/pull/10) recorded; [PR #11](https://github.com/voidbrain/Blueprints/pull/11) board choice note; [PR #17](https://github.com/voidbrain/Blueprints/pull/17) firmware and board answer · F-009-T03: [PR #17](https://github.com/voidbrain/Blueprints/pull/17) recorded. — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

## Other changes

None yet.

## How to use this file

| Status | Requirements | Next statuses and conditions | Priority cue |
|---|---|---|---|
| **🔴 Open** | Reproducible bug or agreed capability; scope and next action recorded. | - **Investigate** if cause/scope is uncertain<br>- **Implemented** when code is complete<br>- **Blocked** if a named dependency prevents progress<br>- **Closed** if cancelled/superseded, with reason. | Coloured |
| **🟠 Investigate** | Report and unanswered question recorded; next diagnostic identified. | - **Open** when scope/cause is established<br>- **Implemented** when fixed<br>- **Blocked** if evidence/dependency is unavailable<br>- **Closed** if duplicate/not reproducible after documented investigation, with reason. | Coloured |
| **🟡 Implemented** | Code exists; required verification remains pending. | - **Verified** when all acceptance checks pass (automated ones: the merged PR's green CI run)<br>- Open or Investigate if a check fails<br>- **Blocked** if a required check cannot proceed. | Coloured |
| **🟢 Verified** | All acceptance checks passed; date, method and evidence recorded, including human/device checks when required. | - **Closed** when no action remains and resolution is recorded<br>- **Open** or **Investigate** if new evidence invalidates verification. Do not leave completed items here indefinitely. | Coloured |
| **🟣 Blocked** | Specific blocker, affected work/check and resume condition recorded. | - Return to **Open**, **Investigate** or **Implemented** when unblocked<br>- **Verified** only after all checks pass<br>- **Closed** if cancelled/superseded, with reason. | Grey ◻️ |
| **🔵 Closed** | Resolution recorded and item archived. | - **Open** or **Investigate** if reopened by new evidence<br>Retain ID, original Opened date and historical closure record. | Grey ◻️ |

Follow [Backlog rules](BACKLOG-RULES.md) for updating records, reconciling PR/CI evidence, stale-state review, closure/archiving, human dependencies and table validation. Preserve stable IDs and existing user edits.

Each item shows its ID and title, a summary table (status with its colour, priority, effort size; with source-owned records also remaining time, Depends on, Unlocks and Procedures and Decisions, 🧑 where the record or one of its ready steps waits on that kind of human action, ⏳ before the face while that owner step still waits on earlier steps (B-156); an answered decision that outlives its record gets a page in [docs/decisions/](decisions/README.md)), the human or next action, and Issue / Reproduce / Check. Expand the closed details for next actions, estimate rationale, PR history, dates and verification. Effort, from the remaining agent hours (owner time apart): 🟢 Small ≤1 h · 🟡 Medium ≤4 h · 🔴 Large ≤8 h · 🟣 Very large more; work still estimated in days: 🟢 Small ≤1 day · 🟡 Medium 2–3 days · 🔴 Large ≥4 days. Status and verification evidence describe progress; effort is an estimate of work still required. A `---` line ends every item.
