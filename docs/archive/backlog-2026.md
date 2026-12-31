# Closed backlog — 2026

Closed records, moved from the [active backlog](../BACKLOG.md) with their full history. Dated evidence, not current status.

<!-- archive-recap:start -->
## Weekly closure recaps

Closed records in this archive, grouped by closing date (Monday–Sunday). Links open the first section for that week; current status stays in the active backlog.

| Closing week | Features closed | Bugs closed |
|---|---:|---:|
| [2026-12-28 – 2027-01-03](#archive-week-2026-12-28) | 2 | 10 |
| [2026-12-21 – 2026-12-27](#archive-week-2026-12-21) | 2 | 7 |
| [2026-12-14 – 2026-12-20](#archive-week-2026-12-14) | 16 | 2 |
<!-- archive-recap:end -->

<a id="archive-week-2026-12-14"></a>
## Closed 2026-12-14

### F-010

**Reconcile to 🦺 Harness 13.2.0**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-14: Merged in #12 on green CI; check-harness matched v13.2.0. Closed 2026-12-14 by the reconciliation sweep.

| | |
|---|---|
| **Issue** | Harness v13.2.0 (2026-12-14) changes copied tools (backlog-index tar from a file, merged-worktree warning, record-number clashes, work-items refusals) and three adapted backlog pages; this repository is on 13.1.1 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update and the adapted pages to reconcile |
| **Check** | check-harness matches v13.2.0; CI's work-items check step has GH_TOKEN; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: Merged in #12 on green CI; check-harness matched v13.2.0. Closed 2026-12-14 by the reconciliation sweep. 2026-12-13: opened; first step F-010-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-13 |
| Verification | Pending |
| Reviewed | 2026-12-13 |

</details>

---

### F-011

**Reconcile Harness v14.0.0 (archive check in CI)**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-14: Merged in #13 on green CI; check-harness matches v14.0.0. Closed 2026-12-14 by the reconciliation sweep.

| | |
|---|---|
| **Issue** | Harness v14.0.0 (2026-12-14, with 13.2.1) is a major: check:tooling fails while a project carrying tools/archive-recap.mjs has no check:archive-recap CI step; the archive check refuses interleaved record blocks; copied tools changed and adapted pages gain the UI-library bullet and UI families. This repository is on 13.2.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update and the adapted pages to reconcile |
| **Check** | check-harness matches v14.0.0; CI runs check:archive-recap; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: Merged in #13 on green CI; check-harness matches v14.0.0. Closed 2026-12-14 by the reconciliation sweep. 2026-12-14: opened; first step F-011-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### F-012

**First periodic reviews: token, architecture and skills**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-14: Merged in #14 on green CI; token, architecture and skills reports of 2026-12-14 in docs/reviews/. Closed 2026-12-14 by the reconciliation sweep.

| | |
|---|---|
| **Issue** | reviews.token, reviews.architecture and reviews.skills are set to 30 days in .harness.json (F-002-T03, #9) and none has run: check:freshness reports all three missing |
| **Reproduce** | npm run check:freshness lists Review token, architecture and skills as missing |
| **Check** | docs/reviews/token, docs/reviews/architecture and docs/reviews/skills each hold a dated report; check:freshness no longer lists them |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-14: Merged in #14 on green CI; token, architecture and skills reports of 2026-12-14 in docs/reviews/. Closed 2026-12-14 by the reconciliation sweep. 2026-12-14: opened; first step F-012-T01, PR #14.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

## Closed 2026-12-15

### F-016

**Reconcile Harness 14.2.1 -> 14.2.2**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-15: Closed 2026-12-15: #41 merged 2026-12-14 (d84560c) on green CI; main's .harness.json is on 14.2.2 and check-harness matched it until the 14.4.0 reconcile. Superseded by the next reconcile, which check:overlap flagged as alike.

| | |
|---|---|
| **Issue** | Harness v14.2.2 (2026-12-14) is a patch, released at agent speed: the copied tools/merge-when-green.mjs regenerates the archive recap in a merge train (B-177, which broke Bricks train #384) and, in an Angular project, tools/check-conventions.mjs skips files git ignores (B-176). This repository is on 14.2.1 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.2.2; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-15: Closed 2026-12-15: #41 merged 2026-12-14 (d84560c) on green CI; main's .harness.json is on 14.2.2 and check-harness matched it until the 14.4.0 reconcile. Superseded by the next reconcile, which check:overlap flagged as alike. 2026-12-14: opened; first step F-016-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### F-017

**Reconcile Harness 14.2.2 -> 14.4.0**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-15: #53 merged 2026-12-15 with every PR check green (2/2); main's .harness.json is at 14.4.0; main CI green on the merge commit 2d80281b.

| | |
|---|---|
| **Issue** | Harness v14.3.0 and v14.4.0 (2026-12-15) are agent-speed releases: the Claude Code guard refuses an unbriefed agent, a PR update and a manual merge (B-178, B-179); ci-status and check-freshness read optional mainWorkflows (F-146); merge-when-green reads a conflict again before the PR goes back (B-180); new.mjs skips IDs on unmerged pushed branches, about 5x faster (B-181); check-conventions treats a declared public API as used (B-182). This repository is on 14.2.2 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.4.0; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-15: #53 merged 2026-12-15 with every PR check green (2/2); main's .harness.json is at 14.4.0; main CI green on the merge commit 2d80281b. 2026-12-15: opened; first step F-017-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### F-018

**Reconcile Harness 14.4.0 -> 14.5.0**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-15: Closed 2026-12-15: #54 merged 2026-12-15; main's .harness.json is at 14.5.0 on the merge commit 9807962d.

| | |
|---|---|
| **Issue** | Harness v14.5.0 (2026-12-15) is a minor released at agent speed: agent lanes free their installs (parallel-work.md "Free the lane's disk", the brief rule in tools/new.mjs), a new tools/worktree-sweep.mjs (npm run worktree:sweep; --check-disk is the free-disk guard), tools/install-deps.mjs refuses below disk.minFreeGB of free disk, and tools/check-freshness.mjs lists other worktrees holding installs (F-147). This repository is on 14.4.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.5.0; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-15: Closed 2026-12-15: #54 merged 2026-12-15; main's .harness.json is at 14.5.0 on the merge commit 9807962d. 2026-12-15: opened; first step F-018-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### F-019

**Reconcile Harness 14.5.0 -> 14.5.1**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-15: Closed 2026-12-15: #55 merged 2026-12-15; main's .harness.json is at 14.5.1 on the merge commit ba4ccf75.

| | |
|---|---|
| **Issue** | Harness v14.5.1 (2026-12-15) is a patch released at agent speed: the lander (tools/merge-when-green.mjs) lands ready PRs within ten rounds even while other listed PRs keep getting new heads, and docs/agents/parallel-work-landing.md says so (B-184). This repository is on 14.5.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.5.1; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-15: Closed 2026-12-15: #55 merged 2026-12-15; main's .harness.json is at 14.5.1 on the merge commit ba4ccf75. 2026-12-15: opened; first step F-019-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### F-021

**Reconcile Harness 14.5.1 -> 14.5.2**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-15: merged in PR #57 (e444fbe), CI green on that main commit: the 14.5.2 reconcile is on main.

| | |
|---|---|
| **Issue** | Harness v14.5.2 (2026-12-15) is a patch released at agent speed: 15 copied tools (archive-recap, backlog-dependencies, backlog-queue, check-audits, code-map, friction, maintenance, new, overlap, reconcile-preview, task-claims, usage-launch, verification, work-items, work-usage) compared import.meta.url with argv[1] without realpath, so started through a symlinked path they printed nothing and exited 0; they now compare real paths (B-186). This repository is on 14.5.1 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.5.2; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-15: merged in PR #57 (e444fbe), CI green on that main commit: the 14.5.2 reconcile is on main. 2026-12-15: opened; first step F-021-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

## Closed 2026-12-16

### F-022

**Reconcile Harness 14.5.2 -> 14.6.1**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: merged in PR #62 (264abf7), CI green on that main commit: the 14.6.1 reconcile is on main.

| | |
|---|---|
| **Issue** | Harness v14.5.3, v14.5.4, v14.6.0 and v14.6.1 (2026-12-15): copied tools read git and gh output over 1 MiB (B-188), record notes and style guide entries are one file each (B-189), parallel-work splits out parallel-work-tasks.md (F-148), and merge-when-green reruns a gate that failed on an unstarted job (B-191). This repository is on 14.5.2, and B-002-T01 needs the check-conventions fix these releases carry. |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update and the adapted files to reconcile by hand |
| **Check** | check-harness --strict matches v14.6.1; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: merged in PR #62 (264abf7), CI green on that main commit: the 14.6.1 reconcile is on main. 2026-12-15: opened; first step F-022-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### B-001

**part_file names a path without the extension the files folder stores**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: B-001-T01 closed: #38 merged, test across uploadFile and part_file, README names the extension; main CI green.

| | |
|---|---|
| **Issue** | `part_file` (src/store.ts, `partFile`) returns each file's path as `<files-folder>/<sha256 hex>`, but F-003-T01's `src/files.ts` stores a file as `<sha256 hex>.<ext>`. A path from `part_file` names no file once files are uploaded through the store. |
| **Reproduce** | Upload a part file through `src/files.ts`, then call `part_file` for that part: the returned `path` lacks the `.<ext>` the files folder holds, so it does not exist. |
| **Check** | `part_file`'s path is the stored file's path, `<files-folder>/<sha256 hex>.<ext>`, with a test across `files.ts` and `part_file`; README's `part_file` line says so. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: B-001-T01 closed: #38 merged, test across uploadFile and part_file, README names the extension; main CI green. 2026-12-14: found while stewarding F-003-T02 (the backup copies `<hex>.<ext>` files); first step B-001-T01. 2026-12-14: B-001-T01 implemented in [#38](https://github.com/voidbrain/blueprints/pull/38): `part_file` returns `<files-folder>/<sha256 hex>.<ext>`, a test across `uploadFile` and `part_file` checks the file exists. The older `part_file` test expected the extensionless path (the bug), changed deliberately.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### B-002

**check-conventions reports the public API re-exported by src/index.ts as unused**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: B-002-T01 closed: #62 merged, check:conventions in CI without continue-on-error; main CI green.

| | |
|---|---|
| **Issue** | Since F-004-T06 adopted the harness Angular stack, `node tools/check-conventions.mjs` reports four public functions of src/files.ts as exported but never used: uploadFile, uploadModel, unlinkFile and purgeFile. All four are public API: src/index.ts re-exports src/files.ts with `export *` and test/index.test.ts asserts them. The check counts a name's uses in the app folders only (tools/check-conventions.mjs:171-188), so library API that only tests call always looks unused: a defect of the harness tool, copied byte for byte, so it is fixed in the template first. Until then src/ is left out of `conventions.sourceDirs` and the CI step stays blocking for web/src. |
| **Reproduce** | With `"sourceDirs": ["web/src", "src"]` in .harness.json, `node tools/check-conventions.mjs` exits 1 and names uploadFile (src/files.ts:132), uploadModel (:192), unlinkFile (:240) and purgeFile (:272). |
| **Check** | With src back in conventions.sourceDirs, check-conventions passes on main with the star re-export unchanged. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: B-002-T01 closed: #62 merged, check:conventions in CI without continue-on-error; main CI green. 2026-12-15: opened in [#45](https://github.com/voidbrain/Blueprints/pull/45) (F-004-T06 adopted the Angular stack); first step B-002-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### F-002

**Read tools over MCP: blueprint_lookup, part_file and bom_check**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: F-002-T01..T04 closed: #21, #35, #43, #52 merged; test/bom.test.ts, test/mcp.test.ts, gauntlet pack in CI; main CI green.

| | |
|---|---|
| **Issue** | 𖣂 NERV prints a part by chat ("print Smoke's left bottom foot") and 🚁 FPVBuddy draws a drone from its blueprint, but nothing answers which file, count, side, material and profile belong to a part, or what a BOM still lacks. |
| **Reproduce** | No MCP server or read tool exists in this repository. |
| **Check** | An MCP server on the Mac, like FPVBuddy's, offers `blueprint_lookup` and `part_file` (part, side, position, count, material, profile name) with validated inputs and outputs, and a read-only `bom_check` against 🚁 FPVBuddy's `list_spares` that returns the text of one inbox item with what is missing, which 𖣂 NERV delivers (nerv:F-159-T07); tests across tool and store with invented data and a fake FPVBuddy server. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: F-002-T01..T04 closed: #21, #35, #43, #52 merged; test/bom.test.ts, test/mcp.test.ts, gauntlet pack in CI; main CI green. - 2026-12-15 F-002-T04 implemented (queue HC, branch `queue/hc-1215`, PR [#52](https://github.com/voidbrain/Blueprints/pull/52); tests committed first in 1f20f62, failing): the format gains `side` (`left` or `right`, absent for none) on `part.json` and `printProfile` on a printed part's revision (refused on a milled one); `part_file` answers `side` (`none` when absent) and `printProfile` (`null` when absent). For the file, `bytesOf` names one file and its bytes come back as `base64`, at most 20 MiB; the stdio server has no address, so no URL. Assumptions, cheap to undo while no data uses them: side lives on the part (a left and a right foot are two parts), the profile on the revision beside `material`; uploads do not carry a profile over to a new revision, as they do not carry the material. README "The folder format" and "The MCP server" say it. Consumer: nerv:F-121-T05. - 2026-12-15 F-002-T04 planned (PR [#51](https://github.com/voidbrain/Blueprints/pull/51)): NERV F-121-T05 (found 2026-12-15, NERV branch `queue/nx-1215`, ba25a1971) needs `part_file` to return the part's side and print profile name, and the file itself reachable from NERV (bytes or a stable URL, a design note in the step), because `path` lies outside NERV's print library. F-002-T01 is closed without them. - 2026-12-10: planned from the evaluation's table; nothing started. - 2026-12-10 Q3 ("blueprints all yes"): no new inventory for now; drone parts are checked against FPVBuddy's spares, other parts carry an "owned" count on the BOM row. - 2026-12-10 Q5 ("blueprints all yes"): printing stays in NERV, the file to print comes from the blueprint (`part_file`), and the owner enters the AOS 5 parts here (F-001-T04) instead of in NERV. - 2026-12-14 F-002-T02 (NERV API job coding-f-002-t02-561b3b1a, branch `coding/f-002-t02-561b3b1a`, no PR): needs rework; the job's assumed contracts do not hold. 🚁 FPVBuddy's `list_spares` returns `componentModel`, `newCount`, `usedCount` (FPVBuddy docs/mcp-tools.md), not `{model, qty}`; FPVBuddy's MCP server is Streamable HTTP (`127.0.0.1:8787/mcp`), not a stdio command; 𖣂 NERV has no `inbox_add` MCP tool, and nerv:F-159-T06 registers `bom_check` as a read tool. Kept from the job: the `category` and `owned` BOM fields. Proposed: `bom_check` stays read-only, reads `list_spares` over HTTP, and returns the missing rows with the one inbox item's text; NERV delivers that item (a NERV step, to record with nerv:F-159). - 2026-12-14 F-002-T02 reworked as proposed above: `bom_check` reads `list_spares` over Streamable HTTP (the server's third argument, https or http on this machine), counts new plus used spares (an assumption, cheap to undo), and answers `{blueprint, version, missing, inbox}` with `inbox` the item's text or `null`; the contract is in README, "The MCP server", and `test/fixtures/bom-check-answer.json`. NERV's delivery is nerv:F-159-T07. The job branch `coding/f-002-t02-561b3b1a` is superseded. Review (fresh context, design-reviewer, both sides): the answer is read with a byte bound while it streams and one time limit covers the three requests; README says FPVBuddy accepts only its tailnet name as Host, so the address is its https tailnet one, and that models match by name only. On the NERV side the text is now queued as a notice outside the daily brief (nerv:F-159-T07). - 2026-12-14 F-002-T03 ([#43](https://github.com/voidbrain/Blueprints/pull/43)): `evals/gauntlet/blueprints-v1.json` (12 cases, Italian and English twins, regression and holdout) validates in CI with gauntlet-protocol 0.11.1 vendored (not on npm). That release has no json-match grader and no `--tools` flag: ask cases expect `{action: ask, need: blueprint}`, and a test checks the pack against `evals/gauntlet/tools.json`, which it keeps equal to the server's tools/list. When the pinned release has both, switch the ask cases to json-match and run `gauntlet validate --tools`.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-10 |
| Verification | Pending |
| Reviewed | 2026-12-10 |

</details>

---

### F-007

**Flying wing aerodynamics: polars, coefficients and stability from a vortex-lattice model**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: F-007-T01, T02 closed: #49, #56 merged; AVL model and results in blueprints-data#7, #8, CI green.

| | |
|---|---|
| **Issue** | Owner 2026-12-10 in chat: "i'd approve 3D models: code CAD and Aerodynamics of the flying wing, just save Full airflow simulation". The flying wing idea (coordinator docs/ideas/solar-patrol-wing.md) has numbers from estimates only: no lift and drag polars, no stability margin, no coefficient a design change can be checked against. |
| **Reproduce** | Ask for the flying wing's CL, CD, CM and static margin at cruise: no model or tool in the solution answers. |
| **Check** | F-007-T01 the flying wing's planform and airfoils as an AVL or XFLR5 model in the blueprint (open tools, run on the Mac); T02 polars, coefficients, neutral point and static margin saved as the blueprint's notes, rerun on each version; full airflow simulation (CFD) is not here: saved as an idea |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: F-007-T01, T02 closed: #49, #56 merged; AVL model and results in blueprints-data#7, #8, CI green. 2026-12-15 (queue BL3, branch `queue/bl3-1215`, [#56](https://github.com/voidbrain/Blueprints/pull/56)): F-007-T02 implemented. `node src/aero-cli.ts <version folder>` runs AVL on the version's `aero/` model with `aero/inputs.json` (mass, cruise speed, CG, CD0) and writes `notes/aero-results.md`: one summary line, the inputs, the trimmed cruise point with the neutral point and static margin, and CL, CD and CM over alpha. The note carries a hash of every file in `aero/` and the validator fails when they differ, so a version that changes the planform, the airfoils or the inputs must be rerun. The Gremlin 640 v0.1 results are in voidbrain/blueprints-data [#8](https://github.com/voidbrain/blueprints-data/pull/8), which lands before this PR (its CI runs the validator from main); the numbers stay in that private repository. Assumptions, cheap to undo, named in its `aero-model.md`: mass, cruise speed and CD0 from the draft's estimates, and the CG placed for about a 7% margin until the built plane's CG is measured (then rerun). Full airflow simulation (CFD) stays an idea, as the owner said on 2026-12-10. Review fixes in the same PR: avl timeout, output cap and plain error messages; a hash stable across CRLF that covers subfolders and refuses symlinks; an optional `assumptions` line printed as "Assumed until measured". Plausible-range warnings for the inputs: F-020 (P3). 2026-12-15 (queue BH, branch `queue/bh-1215`, [#49](https://github.com/voidbrain/Blueprints/pull/49)): F-007-T01 implemented. AVL 3.40b built from MIT's source on the owner's Mac (gfortran, Homebrew `libx11`, Accelerate for LAPACK) and installed as `~/.local/bin/avl` (no Homebrew formula exists). The Gremlin 640 model is in voidbrain/blueprints-data [#7](https://github.com/voidbrain/blueprints-data/pull/7), `blueprints/gremlin-640/v0.1/aero/` with `notes/aero-model.md`: planform, four airfoil sections, elevons, fins and an equivalent round pod, measured by cuts through the designer's STL assembly (the Cults3D download on the Mac), and `build.py` that remakes them; nothing of the data or its results is in this public repository (blueprints-data's privacy rule). The blueprint's text had only the span and area estimate, so the STLs were the source; the measured area matches the draft's estimate. Check run: AVL loads the model with no warnings and gives a neutral point (values in the private note). Assumptions, cheap to undo: the canopy (not in the fuselage files) holds the pod's full height; `Xref` is a placeholder until T02 sets the measured CG. Next: F-007-T02. 2026-12-15, owner answer (chat, PR #47): "ok" = installing AVL or XFLR5 on the owner's Mac is approved; F-007-T01 is unblocked. 2026-12-15 (queue GBP, branch `queue/gbp-blueprints`, [#45](https://github.com/voidbrain/Blueprints/pull/45)): F-007-T01 skipped. It needs AVL or XFLR5 run on the Mac, and neither is installed (`which avl xflr5 xfoil` finds nothing); the queue's brief said to skip rather than install them. Starts once the owner OKs installing one (AVL is a small open command-line tool; XFLR5 a desktop app). 2026-12-10: opened; first step F-007-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-10 |
| Verification | Pending |
| Reviewed | 2026-12-10 |

</details>

---

### F-020

**Plausible-range warnings for aero inputs (mass, CG)**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: F-020-T01 closed: #58 merged, test/aero.test.ts warns on implausible mass or CG; main CI green.

| | |
|---|---|
| **Issue** | Review of #56 (coordinator, 2026-12-15): aero/inputs.json accepts any positive mass and CG, so a typo (365 kg, CG in mm) runs AVL and writes a note without a hint. |
| **Reproduce** | Set massKg to 365 or cgXm to 167 in a version's aero/inputs.json and run node src/aero-cli.ts: it runs and the validator accepts the result. |
| **Check** | The validator or the command warns (does not fail) when the mass or the CG is outside a plausible range for the model's reference area and chord |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: F-020-T01 closed: #58 merged, test/aero.test.ts warns on implausible mass or CG; main CI green. 2026-12-15 (queue BP, branch `queue/bp-1215`, [#58](https://github.com/voidbrain/Blueprints/pull/58)): F-020-T01 implemented. `node src/aero-cli.ts` prints a warning on stderr and still runs (exit 0, note written) when an input is outside a plausible range; it changes no input. A reference area or chord that is missing, not a number or not above 0 in the AVL header warns that the check cannot run. The thresholds come from forum and blog grade sources (RCUniverse, an RC design blog, Model Aviation), not from measured data, and are chosen wide to catch unit slips. Thresholds (`src/aero.ts`, `plausibilityWarnings`), set wide so they flag a unit slip (kg for g, mm for m) and never a real model: - **Mass against the reference area:** wing loading `massKg × 1000 / (Sref × 100)` outside 5-200 g/dm². Sources: sport RC models sit near 15-20 oz/ft², about 46-61 g/dm² ([RCUniverse, wing loading](https://www.rcuniverse.com/forum/12787570-post5.html); [Aircraft Design Toolbox, RC wing loading](https://aircraftdesigntoolbox.blogspot.com/2025/09/rc-airplane-wing-loading-how-to-choose.html)); gliders and light foam wings lower. The band is ten times below the low end and three times above the high end of that range. Checked before the AVL runs. - **CG against the reference chord:** static margin `(Xnp − cgXm) / Cref` outside 0-30%. Below 0 the neutral point is ahead of the CG (statically unstable); flying wings fly at about 5-10% and conventional layouts at 10-15% ([Model Aviation, "If it flies", 2009-08](https://library.modelaviation.com/article/if-it-flies-200908); [RCUniverse, delta static margin](https://www.rcuniverse.com/forum/aerodynamics-76/3467431-delta-static-margin.html)); 30% is twice the conventional high end. Checked after the cruise run, which gives the neutral point. The assumed inputs of #56 (blueprints-data, Gremlin 640 v0.1) are unchanged and raise no warning (wing loading and static margin both inside the bands). The validator does not warn: it has no warning channel, and the step allows the command alone. 2026-12-15: opened; first step F-020-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-15 |
| Verification | Pending |
| Reviewed | 2026-12-15 |

</details>

---

### F-023

**Reconcile Harness 14.6.1 -> 14.8.0**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: F-023-T01 closed: #65 merged, main CI green on 77b53e4, harness strict match v14.8.0.

| | |
|---|---|
| **Issue** | Harness v14.7.0 and v14.8.0 (2026-12-15/16): a newer push to a PR cancels its older CI run (F-149-T02), new.mjs record takes the number the live index reserves (F-150-T01), the lander reruns a gate with its dependants (B-192), records-json.md split out of records.md (F-148). This repository is on 14.6.1 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update and the adapted files to reconcile by hand |
| **Check** | check-harness --strict matches v14.8.0; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: F-023-T01 closed: #65 merged, main CI green on 77b53e4, harness strict match v14.8.0. 2026-12-16: opened; first step F-023-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-16 |
| Verification | Pending |
| Reviewed | 2026-12-16 |

</details>

---

### F-013

**Reconcile Harness v14.1.0 (hand-built UI baseline)**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-013-T01), each with its own dated evidence; PRs #16, merged on green CI.

| | |
|---|---|
| **Issue** | Harness v14.1.0 (2026-12-14) is a minor: check:conventions can report hand-built UI the shared library's role map lists (conventions.uiRoles) and hold it to docs/ui-baseline.json, which every reconcile lowers; copied tools and procedure pages changed (procedure pages split by trigger, work:close outcome fix). This repository is on 14.0.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update and the adapted pages to reconcile |
| **Check** | check-harness --strict matches v14.1.0; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-013-T01), each with its own dated evidence; PRs #16, merged on green CI. 2026-12-14: opened; first step F-013-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### F-014

**Reconcile Harness 14.1.0 -> 14.2.0**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-014-T01), each with its own dated evidence; PRs #19, merged on green CI.

| | |
|---|---|
| **Issue** | Harness v14.2.0 (2026-12-14) is a minor: the copied docs/agents/skills.md gains "Adopted external skills" (modern-web-guidance pinned to 1.0.4, telemetry off) and tools/behaviour.mjs a grader fix. This repository is on 14.1.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.2.0; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-014-T01), each with its own dated evidence; PRs #19, merged on green CI. 2026-12-14: opened; first step F-014-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

### F-015

**Reconcile Harness 14.2.0 -> 14.2.1**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-015-T01), each with its own dated evidence; PRs #27, merged on green CI.

| | |
|---|---|
| **Issue** | Harness v14.2.1 (2026-12-14) is a patch: the copied tools/work-items.mjs makes work:pr refuse a record ID of a JSON record unless --all-steps (B-175; a wrong call named 56 steps in one PR), tools/verification.mjs gains a JSDoc block, docs/agents/pull-requests.md names the step form. This repository is on 14.2.0 |
| **Reproduce** | node tools/check-harness.mjs lists the copied files to update |
| **Check** | check-harness --strict matches v14.2.1; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-16: Closing sweep 2026-12-16: every step closed (F-015-T01), each with its own dated evidence; PRs #27, merged on green CI. 2026-12-14: opened; first step F-015-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-14 |
| Verification | Pending |
| Reviewed | 2026-12-14 |

</details>

---

<a id="archive-week-2026-12-21"></a>
## Closed 2026-12-21

### B-005

**Scheduled freshness CI and every PR fail: audit evidence stale since the 2026-12-10 baseline**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P1 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-21: Closed 2026-12-21 (closing sweep): PR #75 merged 2026-12-20 on green CI; fresh full audit docs/audits/2026-12-20-full.md passes check:audits; scheduled Maintenance freshness run 50640796970 (2026-12-20) green after two failures (12-18, 12-19) that were this bug; PR CI green again on #73 and #74.

| | |
|---|---|
| **Issue** | check-audits (Scope-aware audit evidence) reports every area stale: the last report is docs/audits/2026-12-10-baseline.md, older than the 7-day limit. Scheduled CI on main and every PR (for example #74) fail on it, so nothing can land. |
| **Reproduce** | npm run check:audits on main, 2026-12-20 |
| **Check** | A fresh audit report under docs/audits passes check-audits; CI on main is green again |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-21: Closed 2026-12-21 (closing sweep): PR #75 merged 2026-12-20 on green CI; fresh full audit docs/audits/2026-12-20-full.md passes check:audits; scheduled Maintenance freshness run 50640796970 (2026-12-20) green after two failures (12-18, 12-19) that were this bug; PR CI green again on #73 and #74. 2026-12-20: opened; first step B-005-T01. - 2026-12-20: push CI on main stayed green (34a61f6, 2026-12-17); what failed was the scheduled Maintenance freshness run (since 2026-12-18) and every PR (audit finding 8).

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-20 |
| Verification | Pending |
| Reviewed | 2026-12-20 |

</details>

---

## Closed 2026-12-22

### B-006

**A temporary file left by a crash blocks storing the same bytes again**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-22: #76 merged, review APPROVE at d29f210; main 9f6524a CI green; storedName in src/files.ts matches only a plain extension.

| | |
|---|---|
| **Issue** | storedName in src/files.ts takes the first files-folder entry that starts with '<sha256 hex>.', so a '<hex>.<ext>.<pid>.tmp' left by a crash during writeAtomic (or a restore copy in src/backup.ts) counts as the stored file: putBytes then refuses every later upload_file or revise_model of those bytes ('does not match its hash'), and purge_file of that hash deletes the temporary file and reports the bytes purged. Found by the 2026-12-20 audit. |
| **Reproduce** | Files folder holding only '<hex>.stl.4242.tmp' with partial bytes; uploadFile of the bytes whose hash is <hex> fails with '<hex>.stl.4242.tmp in the files folder does not match its hash' (audit probe, 2026-12-20, main 34a61f6) |
| **Check** | storedName matches only '<64 hex>.<plain ext>' names; a test with a leftover '.tmp' next to no stored file uploads the bytes, and purge_file of a hash held only by a '.tmp' says the bytes are not in the files folder |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-22: #76 merged, review APPROVE at d29f210; main 9f6524a CI green; storedName in src/files.ts matches only a plain extension. 2026-12-20: opened; first step B-006-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-20 |
| Verification | 2026-12-22: CI on main 9f6524a runs test/files.test.ts (leftover .tmp cases) |
| Reviewed | 2026-12-20 |

</details>

---

### B-007

**unlinkFile writes the part it read before the approval, losing a revision added meanwhile**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-22: #77 merged, review APPROVE at 8a3b5fa; main 9f6524a CI green; unlinkFile re-reads the part after the approval.

| | |
|---|---|
| **Issue** | unlinkFile in src/files.ts reads part.json, awaits store.approve, then writes that copy back; uploadFile and uploadModel re-read after the approval and refuse when the part changed, unlinkFile does not. With an approval that waits (the files.ts contract: a card the owner answers), a revision added while the card is open is lost. Through src/mcp-writes.ts the approval resolves at once, so the MCP tools do not reach it today. Found by the 2026-12-20 audit. |
| **Reproduce** | Part with one revision of two files; unlinkFile with an approval held open; uploadFile adds revision 2; the approval resolves: part.json has 1 revision again (audit probe, 2026-12-20, main 34a61f6) |
| **Check** | unlinkFile re-reads the part after the approval and refuses when it changed, as uploadFile does; a test with a held approval and an upload in between keeps revision 2 |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-22: #77 merged, review APPROVE at 8a3b5fa; main 9f6524a CI green; unlinkFile re-reads the part after the approval. 2026-12-20: opened; first step B-007-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-20 |
| Verification | 2026-12-22: CI on main 9f6524a runs test/files.test.ts (unlink held open during an upload) |
| Reviewed | 2026-12-20 |

</details>

---

## Closed 2026-12-23

### B-008

**The blueprint page: a renamed part, an emptied list and a read-only folder**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-23: #106 merged on green CI, B-008-T01 closed.

| | |
|---|---|
| **Issue** | Found in the second review of #100. A part renamed in its row keeps its hidden category, so it is still checked against FPVBuddy as the old one; a printed part keeps the old part's motor positions. An emptied parts list is saved without a question. In a read-only folder Save answers that the service failed. |
| **Reproduce** | Rename an fpv part in its row and save: bom.json keeps category fpv. Remove every row and save: the file is empty at once. Make the version's folder read-only and save. |
| **Check** | A renamed part leaves the category and positions of the old one; saving an emptied list asks first; a read-only folder is named in plain words and nothing changes. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-23: #106 merged on green CI, B-008-T01 closed. 2026-12-22: opened; first step B-008-T01. 2026-12-22: 2026-12-22: B-008-T01 closed; replaces the closing bot's #104, which would also have closed F-025-T01 too early.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### B-010

**A pad's wireColor from the DIYFPV import holds what the wire carries, not its colour**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-23: #105 merged on green CI, B-010-T01 closed.

| | |
|---|---|
| **Issue** | Found 2026-12-22 while reading wire kinds (F-005-T07): a DIYFPV page's wireColor field can name a pad's function (words such as power or ground), not a colour. The import (F-026-T01) stores it as wireColor and wiring_lookup answers it as the wire's colour. |
| **Reproduce** | Import a page whose pad says wireColor ground, then ask wiring_lookup for the wires between two parts: the answer gives ground as the colour. |
| **Check** | A test with an invented page, committed failing first: a function word is no longer stored or answered as a colour, a real colour still is; where both ends give the same function, the import writes the wire's kind (F-005-T07: plus, ground, signal or motor); README.md says what the field holds. No wiring.json is in voidbrain/blueprints-data yet, so no stored data needs changing. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-23: #105 merged on green CI, B-010-T01 closed. 2026-12-22: opened; first step B-010-T01. 2026-12-22: 2026-12-22: B-010-T01 implemented on the F-005-T07 branch, one PR for both.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### B-011

**The left and the right part of a pair cannot share their nicknames**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-23: #105 merged on green CI, B-011-T01 closed.

| | |
|---|---|
| **Issue** | Found 2026-12-22 while adding the AOS 5 foot's nicknames (F-025-T01): the foot is a left and a right part, and the folder check refuses one alias on two parts of a blueprint, so piede or piedini can stand on neither both nor usefully on one. F-025-T01's own acceptance asks for them on the foot. |
| **Reproduce** | Give two parts of one blueprint, one side left and one side right, the alias piede and run npm run validate on the folder: alias piede is on both. |
| **Check** | A test committed failing first: a left and a right part may share an alias, any other two parts may not, a third part with it is refused beside both; part_file by a shared nickname names both parts and asks for the part or a position; README.md says it. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-23: #105 merged on green CI, B-011-T01 closed. 2026-12-22: opened; first step B-011-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### B-013

**README says what is built and which nightly step is still open**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-23: #110 merged on green CI, B-013-T01 closed.

| | |
|---|---|
| **Issue** | README.md says the code is empty and lists F-001 to F-005 as the plan, although the validator, store, MCP server, files folder and page are built; it calls the page a later one, and names F-003-T04 as the step that writes the nightly job file (B-003-T01 does). |
| **Reproduce** | Read README.md beside the code, npm and the step records on origin/main (2026-12-23); compare with src/, web/ and docs/work/tasks/. |
| **Check** | The status names what is built and links the backlog for the rest; the nightly paragraph names B-003-T01. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-23: #110 merged on green CI, B-013-T01 closed. 2026-12-22: opened; first step B-013-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### F-029

**Reconcile 🦺 Harness 14.8.1 to 14.13.0**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-23: #107 and #111 merged on green CI, check-harness --strict matched.

| | |
|---|---|
| **Issue** | 🦺 Harness 14.13.0 is out: a safer lander and sweep, claims recovered before they expire, records-only PRs that skip the heavy CI steps. Blueprints is on 14.8.1. |
| **Reproduce** | npm run check:freshness lists the template files changed since v14.8.1. |
| **Check** | check-harness --strict matches v14.13.0: every copied file byte-identical with the tag, adapted files carry the template diff with every project line kept; checks and CI green. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-23: #107 and #111 merged on green CI, check-harness --strict matched. 2026-12-22: opened; first step F-029-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### F-027

**A PR that changes only records skips the heavy CI steps**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-23: records-only CI run 51282884444 (#112) skipped the heavy steps with every check name reported; code PR #111 ran them all.

| | |
|---|---|
| **Issue** | CI runs every step on every PR (1.5 min, 2 jobs, median of eight runs on 2026-12-22), also when only records changed: the verification planner is off here. Owner 2026-12-22 in chat, about running only the tests a change needs: "shouldnt have been already ??", then "on on all". |
| **Reproduce** | Open a PR that changes only docs/work/**: every test step runs. |
| **Check** | A records-only PR skips the heavy steps, says so in the job summary and still reports every check under its own name; any other change, a train, a push to main and a failed plan run everything. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-23: records-only CI run 51282884444 (#112) skipped the heavy steps with every check name reported; code PR #111 ran them all. 2026-12-22: opened; first step F-027-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

<a id="archive-week-2026-12-28"></a>
## Closed 2026-12-30

### B-012

**A killed browser test leaves a copy of Chrome in the temporary folder on a Mac**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: every step read on main and closed. Test: web/e2e/browser-to-start.test.mjs. B-012-T01: web/e2e/browser-to-start.test.mjs:37-46: a Mac starts Playwright's own headless shell or none, never the installed Chrome; green in main run 52656056623 (d148a58a). The count of copies was taken on 2026-12-28 with two killed runs: 11 before, 11 after; B-012-T02: web/e2e/browser-to-start.test.mjs:29-50, green in main run 52656056623 (d148a58a). The last fallback to the installed Chrome was taken out on purpose by B-012-T01.

| | |
|---|---|
| **Issue** | At each start the installed Chrome on a Mac copies itself into the temporary folder, about 1,350 files, and removes the copy only when it closes by itself. The accessibility tests (web/e2e/axe.test.mjs) start it through Playwright (`channel: 'chrome'`). When the test ends normally the copy goes; when the browser is killed, for example a run stopped halfway, it stays. Most of the 16,604 copies found on the owner's Mac on 2026-12-22 more likely come from another repository's tests, which ended Chrome with a signal each time (nerv:B-559). |
| **Reproduce** | On a Mac, count the folders in `$(getconf DARWIN_USER_TEMP_DIR)../X/com.google.Chrome.code_sign_clone`, start Chrome through Playwright with `channel: 'chrome'`, kill it, count again: one more. Closed normally: none. Tried 2026-12-22 with Playwright 1.65.1, three normal ends and two kills. |
| **Check** | The same count after a killed run: no copy more. The tests still pass. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: every step read on main and closed. Test: web/e2e/browser-to-start.test.mjs. B-012-T01: web/e2e/browser-to-start.test.mjs:37-46: a Mac starts Playwright's own headless shell or none, never the installed Chrome; green in main run 52656056623 (d148a58a). The count of copies was taken on 2026-12-28 with two killed runs: 11 before, 11 after; B-012-T02: web/e2e/browser-to-start.test.mjs:29-50, green in main run 52656056623 (d148a58a). The last fallback to the installed Chrome was taken out on purpose by B-012-T01. 2026-12-22: opened; first step B-012-T01. 2026-12-28: B-012-T01 implemented: on a Mac the browser tests start Playwright's headless shell only, never the installed Chrome. Two killed runs left no copy more (11 before, 11 after).

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-22 |
| Verification | Pending |
| Reviewed | 2026-12-22 |

</details>

---

### B-014

**Agent rules describe the project as it is on main**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: Read against the Check on 2026-12-30: read on main 2026-12-26 by a reader who did not build it: the rules match main and the branch protection. No test: the fault was in the words of a page, which no test reads.

| | |
|---|---|
| **Issue** | AGENTS.md says main has no branch protection and calls the MCP server and the page planned; areas.md says src/ is empty; the MCP tools, the page and the installed app have no area, and two rules are written twice. |
| **Reproduce** | Read the lines named in the Issue at the commit before this fix, against the files, scripts, records and GitHub settings they describe (prompt audit, 2026-12-23). |
| **Check** | Each of these lines matches main and GitHub's branch protection; the MCP tools and the page have a row and a section; each repeated rule stands once. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: Read against the Check on 2026-12-30: read on main 2026-12-26 by a reader who did not build it: the rules match main and the branch protection. No test: the fault was in the words of a page, which no test reads. 2026-12-23: opened; first step B-014-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-23 |
| Verification | Pending |
| Reviewed | 2026-12-23 |

</details>

---

### B-015

**The file tests leave their temporary folders on the Mac**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: Read against the Check on 2026-12-30: #119 merged, read on main 2026-12-26 by a reader who did not build it: the test run removes the folders it makes, also when a test fails. Test: test/temp-folder.test.ts.

| | |
|---|---|
| **Issue** | `test/files.test.ts` (line 28) makes a `bp-files-` folder per test and never removes it. On 2026-12-23 the owner's Mac held 1,022 older than two days; every scan of its temporary folder is slow. |
| **Reproduce** | Count `bp-files-*` in the temporary folder, run the test file, count again. |
| **Check** | After the test run the temporary folder holds no new folder of ours, also when a test fails. NERV's way, one temporary folder for each test file's process (nerv:B-596), covers every file at once. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: Read against the Check on 2026-12-30: #119 merged, read on main 2026-12-26 by a reader who did not build it: the test run removes the folders it makes, also when a test fails. Test: test/temp-folder.test.ts. 2026-12-23: opened; first step B-015-T01. Fixed the same day.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-23 |
| Verification | Pending |
| Reviewed | 2026-12-23 |

</details>

---

### B-016

**The browser test of a half-typed number fails on a Mac**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: Read against the Check on 2026-12-30: #119 merged, read on main 2026-12-26 by a reader who did not build it: the test needs no caret and waits for each answer. Test: web/e2e/axe.test.mjs.

| | |
|---|---|
| **Issue** | "a half-typed number is not saved, and leaving with unsaved edits asks first" (`web/e2e/axe.test.mjs`) fails on a Mac. The page is right both times; the test has two faults: - It adds an "e" where its click put the caret, for the End key moves no caret on a Mac. Since Bricks 0.41.0 the field is narrower and the click lands between the digits of 24: that gives 2e4, a number, and the page saves 20000, as it should. - It goes Back again a few milliseconds after it answered "Leave without saving?". The browser reports a closed dialog a moment after hiding it, and Bricks' dialog takes that late report for the question just opened, which shuts (bricks:B-110). The page stays, as if the answer was Stay; no edit is lost. Seen on Bricks 0.40.0 when the test runs alone. |
| **Reproduce** | On a Mac, `npm run test:axe`: waits for "Qty, row 1: not a number". The second fault: the test alone, a new process each time; the events of a failed run are `showModal`, `close` of the earlier dialog while the new one is open, `history.go`. |
| **Check** | The test puts an "e" in place of the whole cell, and goes Back only after the close event. At least 20 runs in a row pass. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: Read against the Check on 2026-12-30: #119 merged, read on main 2026-12-26 by a reader who did not build it: the test needs no caret and waits for each answer. Test: web/e2e/axe.test.mjs. 2026-12-23: opened and fixed in the test, B-016-T01. The dialog itself is Bricks' to fix.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-23 |
| Verification | Pending |
| Reviewed | 2026-12-23 |

</details>

---

### B-017

**The page shows the name of the notes file instead of the notes**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: Read against the Check on 2026-12-30: #122 and #124 merged, read on main 2026-12-26 by a reader who did not build them: the page reads and saves the notes file; a missing or unreadable one is said. Test: test/page.test.ts.

| | |
|---|---|
| **Issue** | Owner 2026-12-24 in chat: "notes/draft.md Preview shows notes/draft.md". A version whose `version.json` names its notes file (`"notes": "notes/draft.md"`) shows that name as its notes. A save from the page would keep the name or write over it, never the file. |
| **Reproduce** | A version with `"notes": "notes/draft.md"` and that file beside it: open its page. |
| **Check** | The page shows the file's text, and Save writes it back into the file; `version.json` keeps the name. A name that leads outside the version's `notes` folder, or a link, is never opened. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: Read against the Check on 2026-12-30: #122 and #124 merged, read on main 2026-12-26 by a reader who did not build them: the page reads and saves the notes file; a missing or unreadable one is said. Test: test/page.test.ts. 2026-12-24: opened and fixed, B-017-T01. 2026-12-24: the review of #122 left two cases, B-017-T02: a missing notes file, and one that cannot be read. When nothing is written for a missing file, a save makes none, so the page goes on saying that it is missing.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-24 |
| Verification | Pending |
| Reviewed | 2026-12-24 |

</details>

---

### B-022

**A part file that names another part makes a write change the other part**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: Read against the Check on 2026-12-30: #132 and #133 merged on green CI, tests first: a write refuses a part whose id is not its folder. Test: test/files.test.ts.

| | |
|---|---|
| **Issue** | `readPart` in `src/files.ts` does not compare the `id` in `part.json` with its folder, and `writePart` saves to the folder of that `id`. With a part folder copied from another one and its `id` left as it was, `upload_file` for the copy writes over the original part's `part.json`: its newer revisions are gone from the file, and the answer says that all went well. `unlink_file` and `revise_model` read and write the same way (read in the code, not run). The folder check refuses such a folder, but no write runs it. A blueprint whose `id` is not its folder is refused already. |
| **Reproduce** | With invented parts: `parts/toy-arm/part.json` with three revisions, `parts/toy-arm-copy/part.json` with `"id": "toy-arm"` and one revision; call `upload_file` with `part: "toy-arm-copy"`. The answer names `toy-arm-copy`, revision 2; `toy-arm` now has two revisions instead of three and `toy-arm-copy` still has one (run on 9b7f036, 2026-12-27). |
| **Check** | Every write to a part refuses a part whose `id` is not its folder, names both, and leaves both files as they were, byte for byte. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: Read against the Check on 2026-12-30: #132 and #133 merged on green CI, tests first: a write refuses a part whose id is not its folder. Test: test/files.test.ts. 2026-12-27: opened; first step B-022-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-27 |
| Verification | Pending |
| Reviewed | 2026-12-27 |

</details>

---

### B-023

**bom_check counts the same spares again for each row of one model**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: Read against the Check on 2026-12-30: #132 and #133 merged on green CI, test first: rows of one model share its spares. Test: test/bom.test.ts.

| | |
|---|---|
| **Issue** | `bomCheck` in `src/bom.ts` compares each bought row alone with 🚁 FPVBuddy's stock. When a parts list has two `fpv` or `rc` rows of the same model, both are measured against the same spares, so the check can say that nothing is missing when some are. |
| **Reproduce** | An invented list with `Toy motor` 4 and `toy motor` 2, both `fpv`, and a local server that answers 4 new spares of `Toy motor`: `bom_check` answers `"missing":[],"inbox":null` (run on 9b7f036, 2026-12-27). Six are needed. |
| **Check** | Rows of one model, in any case and with spaces around it, share its spares: the example above says that two are missing. The answer keeps the shape of `test/fixtures/bom-check-answer.json`. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: Read against the Check on 2026-12-30: #132 and #133 merged on green CI, test first: rows of one model share its spares. Test: test/bom.test.ts. 2026-12-27: opened; first step B-023-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-27 |
| Verification | Pending |
| Reviewed | 2026-12-27 |

</details>

---

### B-024

**A changed model part loses its print profile and its notes**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: Read against the Check on 2026-12-30: #132 and #133 merged on green CI, test first: the print profile stays and what happens to the notes is decided. Test: test/revise.test.ts.

| | |
|---|---|
| **Issue** | `reviseModel` in `src/files.ts` gives the new revision the material of the one before, but not its `printProfile` nor its `notes`. `part_file` answers `printProfile: null` for a revision without one, so a print by chat no longer knows the profile. Nothing written says that they should go. |
| **Reproduce** | An invented printed part whose revision 1 has a model, `material`, `printProfile` and `notes`; `revise_model` with one changed parameter: revision 2 has the material only (run on 9b7f036, 2026-12-27). |
| **Check** | The new revision of a changed model keeps the profile and the notes, or the README says why not. For notes that speak of the old size, the step decides and writes the reason. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: Read against the Check on 2026-12-30: #132 and #133 merged on green CI, test first: the print profile stays and what happens to the notes is decided. Test: test/revise.test.ts. 2026-12-27: opened; first step B-024-T01. 2026-12-27: 2026-12-27, B-024-T01: a changed model keeps the print profile and the notes too, because nothing written says that they should go. The price of that choice: a note that names the old size stays until somebody corrects it. The README says so.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-27 |
| Verification | Pending |
| Reviewed | 2026-12-27 |

</details>

---

### B-025

**A purge deletes a file that a part began to use while the card waited**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: Read against the Check on 2026-12-30: #132 and #133 merged on green CI, test first: the list is read again after the yes. Test: test/files.test.ts.

| | |
|---|---|
| **Issue** | `purgeFile` in `src/files.ts` lists the revisions that use a file, asks, and deletes after the yes without looking again. A part that starts to use the file meanwhile loses its bytes. The other writes look again since B-007. Not reachable through the MCP tool today: it compares `refers` and approves in the same step. |
| **Reproduce** | A stored file that no part uses; start `purgeFile` with an approval that waits, add the same bytes to a part with `uploadFile`, then answer yes: `part.json` names the file and the file is gone (run on 9b7f036, 2026-12-27). |
| **Check** | After the yes the list is read again; when it is not the one on the card, nothing is deleted and the error says so. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: Read against the Check on 2026-12-30: #132 and #133 merged on green CI, test first: the list is read again after the yes. Test: test/files.test.ts. 2026-12-27: opened; first step B-025-T01.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-27 |
| Verification | Pending |
| Reviewed | 2026-12-27 |

</details>

---

### B-026

**The coverage table in docs/agents/coverage.md is older than the code**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: Read against the Check on 2026-12-30: #138 merged on green CI: the table is renewed and the record says how it stays current. No test: a saved table was old, and CI prints the live one on every pull request.

| | |
|---|---|
| **Issue** | The table lists 22 files and 97.3 % of lines. The tests with coverage give 29 files, 96.4 % of lines and 94.2 % of branches on 9b7f036. The audit of 2026-12-20 found the same and renewed it; seven files came since. CI prints the fresh table, but never says that the saved one is old. |
| **Reproduce** | `npm run test:coverage && node tools/coverage-table.mjs --check`, beside docs/agents/coverage.md (run 2026-12-27). |
| **Check** | The saved table shows the files of main. The step also says how it stays so, or that the saved table goes and CI's is the only one. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: Read against the Check on 2026-12-30: #138 merged on green CI: the table is renewed and the record says how it stays current. No test: a saved table was old, and CI prints the live one on every pull request. 2026-12-27: opened; first step B-026-T01. 2026-12-28: B-026-T01 implemented: the saved table renewed (30 files, 95.6 % of lines, 94.4 % of branches). The saved table stays, kept current as docs/agents/coverage-guide.md says: renewed in a PR that changes coverage on purpose and in audits only; CI's live table and drop warning cover the rest.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-27 |
| Verification | Pending |
| Reviewed | 2026-12-27 |

</details>

---

### F-031

**A design page with pictures, 3D models, prices and whether it can work**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P2 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-30: Read against the Check on 2026-12-30: #122, #124 to #129 merged, all six steps read on main 2026-12-26 by a reader who did not build them: pictures, printed parts, prices, evaluation, what is missing, the gallery.

| | |
|---|---|
| **Issue** | Owner 2026-12-24 in chat, looking at the page: "i see BILL OF MATERIALS and notes. no images / 3d model ? schema? fattibility evaluation? pricing?" The page has the parts list, the notes, and the wiring and top view, but those only for a version with a `wiring.json`. Pictures, models, prices and an evaluation are not shown, and a design's page does not say that they are missing. |
| **Reproduce** | Open any design without a `wiring.json`: a parts list and notes, nothing else. |
| **Check** | One page per design shows its pictures, its printed parts in 3D, its drawings, what it costs and what is known about whether it works. What a version does not have is said in one quiet line, not left out in silence. |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-30: Read against the Check on 2026-12-30: #122, #124 to #129 merged, all six steps read on main 2026-12-26 by a reader who did not build them: pictures, printed parts, prices, evaluation, what is missing, the gallery. 2026-12-24: opened. Adding or replacing files with a preview is F-004-T02; a board for sketches is F-004-T04; neither shows what is already stored. 2026-12-24, F-031-T01: the pictures are named in `images/images.json`, not in `version.json`, because the installed page refuses a field it does not know and would not open the version. Each is at most 2 MB, because the data folder is a Git repository. Bricks has no picture viewer (`bx-photo-strip` always has Remove and an upload box), so the page puts plain pictures in Bricks' card, button and dialog. 2026-12-24, F-031-T02: a part shows its STL, else its 3MF, else its GLB, because two kinds beside each other are the same part twice. `three` is a new dependency, the version Bricks' `bx-model-viewer` asks for; it loads with the first part that is opened. The service reads a file twice, once to check its hash and once to send it, so a damaged file is named instead of drawn. 2026-12-24, F-031-T03: a price is for one piece and is stored whole or not at all (amount, currency, day seen, checked or guess). A program from before prices refuses a list that has one, as it refuses every field it does not know, so nothing is dropped; a page left open over the update sends rows without prices, and the service then keeps each part's saved price. A price typed without the tick is a guess. Another amount or currency typed over a price takes its day and its tick away, because nobody saw that one yet. FPVBuddy has no price field yet, so the page only says that the price of its parts belongs there. 2026-12-24, F-031-T04: the evaluation is a file of its own, `evaluation.json` beside `version.json`, because the installed page refuses a field it does not know and would not open the version. Its three lists are required and may be empty, so nothing measured is said instead of forgotten. The page shows it and never writes it. 2026-12-24, F-031-T05: one line under the header says what a design still lacks, instead of a quiet line in every empty place. What it does not need is said in `evaluation.json` (`notNeeded`), not in `version.json`, for the same reason as before: the installed page refuses a field it does not know there. A file that is there and wrong is not called missing.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-24 |
| Verification | Pending |
| Reviewed | 2026-12-24 |

</details>

---

## Closed 2026-12-31

### F-033

**Reconcile Harness 14.16.0 from 14.14.0 and move the stamp**

| Signal | Priority | Status | Effort |
|:---:|---|---|---|
| 🔵 | ◻️ P3 | Closed | 🟢 Small |

💻 **→ Human action required: No**<br />Closed 2026-12-31: F-033-T09 closed: PR #162 merged; .harness.json is v18.3.0, check:freshness lists no copied-file finding, docs/instruction-counts.json exists, ci.yml has the switches job (line 249), check:fast passes.

| | |
|---|---|
| **Issue** | The stamp is 14.14.0 and the template is at 14.16.0 (released 2026-12-27). This copy of the nightly worktree sweep stops for the whole repository when a worktree goes away during its scan; 14.16.0 goes on. |
| **Reproduce** | npm run check:freshness |
| **Check** | check-harness --strict matches v14.16.0; checks and CI green |

<details>
<summary>Next action, estimates and evidence</summary>

**Next action / closure evidence:** Closed 2026-12-31: F-033-T09 closed: PR #162 merged; .harness.json is v18.3.0, check:freshness lists no copied-file finding, docs/instruction-counts.json exists, ci.yml has the switches job (line 249), check:fast passes. 2026-12-31: 2026-12-31: F-033-T08 verified on main: src/patterns.ts:4-14 holds SLUG, VERSION_ID, HEX64, SHA256, STORED_FILE and sha256Of once; files.ts and validate.ts import them; test/patterns.test.ts refuses a copy in any other src file. Closed. Nothing is left to check. 2026-12-31: 2026-12-31: F-033-T07 verified on main: B-014 to B-017 and F-031 are in docs/archive/backlog-2026.md and have no file in docs/work; step closed. Nothing is left to check. 2026-12-28: opened; first step F-033-T01. 2026-12-29: F-033-T03 implemented on coding/job-f-033-t03-c5454819: "open" in docs/rules-enforced.json is 0. Seven rules have a check and a proof in test/repo-rules.test.ts (tracked owner data and big files, no enum or namespace, no build state in a schema, every schema field in the README, the MCP tool list, a tracked docs/BACKLOG.md); two (Bricks first, a Bricks record first) are the design reviewer's, since the Bricks backlog is another repository. README.md now names a blueprint's `description`. Nothing is left to check.

**Estimates:** No remaining effort.

| Field | Value |
|---|---|
| PR / evidence | — |
| Components | — |
| Decisions | — |
| Opened | 2026-12-28 |
| Verification | Pending |
| Reviewed | 2026-12-28 |

</details>

---
