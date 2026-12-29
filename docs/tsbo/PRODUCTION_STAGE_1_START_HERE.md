# SOLO:WG Production Stage 1 — Claude start brief

**Date:** 2026-12-29  
**Status:** STAGE_1_0_REVIEWED — previous ChatGPT-authored Stage 1.1A task is superseded and unauthorized  
**Parent stage:** 1 — Poison River map  
**Product/design authority:** user  
**Technical analysis and implementation:** Claude  
**Task handoff and requirements verification:** ChatGPT  
**Target repo / branch:** desdesyo/CSS-Bot-Community / claude/tactical-smart-bots-overhaul-blueprint

## Read first

**Immediate instruction:** Do not execute [the superseded Stage 1.1A task](STAGE_1_1A_EXECUTION_TASK.md); it contains unapproved ChatGPT-invented technical decisions. Stage 1.0's recorded findings and the user's approved product direction remain useful; do not repeat the repository-wide baseline audit. Claude must independently assess only the technical details needed for the next useful implementation unit, choose the approach and appropriate scope, and proceed where safe. If a material product/design ambiguity requires the user's decision, ask only that specific question. If the work is too large for one coherent session, Claude decides how to split it and explains the dependency. Preserve unexplained local work.

1. [Six-stage director roadmap](SOLOWG_SIX_STAGE_DIRECTOR_ROADMAP.md) — controlling production order and review gates.
2. [Poison River master contract](https://github.com/desdesyo/CSS-Bot-Community/blob/main/docs/POISON_RIVER_MASTER_SPEC.md) — authoritative map concept and object relationships.
3. [Current approved XY source image](https://github.com/desdesyo/CSS-Bot-Community/blob/main/logs/IMG_20261206_133022.jpg) and the existing traces/layout data on the relevant branches.
4. Existing relevant reports under docs/poison-river-knowledge/ and the separate claude/poison-river-build branch, if they exist. Inspect and reuse valid work; do not assume preview code is integrated or accepted.

Do not load the full historical Poison River archive. Follow links only when the current audit demonstrates they are needed.

## Authority

The user defines the desired product/gameplay result and approves product/design direction. Claude is the developer: Claude independently analyzes the existing project, selects architecture, technologies and implementation methods, makes technical decisions, and decides when work needs splitting. Claude must not silently change the user's desired outcome. ChatGPT's role is limited to translating the user's requirements into clear GitHub handoffs and checking Claude's reports and results against those requirements; ChatGPT does not direct implementation or invent technical decisions. If Claude encounters a technical issue, Claude proposes and evaluates its own solution. Do not start Stage 2, Stage 3, Stage 4 or TSBO Stage 5.

## Completed work unit — Stage 1.0: baseline and source/runtime reconciliation

Stage 1.0 is checkpointed and reviewed in [the baseline report](reports/2026-12-29-STAGE-1-0-BASELINE.md). Do not repeat it. The next implementation task is Stage 1.1A.

### Required method

1. Verify the current branch HEAD and working tree. Record exact SHA. Do not modify main, merge a PR, publish a release or overwrite another branch.
2. Identify the actual SOLO:WG game entry page and runtime route. Distinguish the playable game from map viewer, Workbench, editor, preview and test harness.
3. Trace the authoritative map data flow end to end: source geometry → transforms/scale → rendered terrain/structures → collision and walk surface → navigation → toxic-water/hazard mask. Identify whether these systems share one coordinate transform and data source.
4. Inspect existing map implementation and prior Poison River branch/report artifacts. Build an inventory of reusable work, missing work, conflicting work and unverified claims. Do not recreate already completed structures without checking them.
5. Reconcile source semantics with the master contract. Current accepted XY basis is the 2026-12-06 digitization, saved traces/provenance and current layout dataset. Keep the 35×70 grid candidate confidence at 0.85 and landmark-centre confidence at 0.55–0.75. Do not turn uncertain centres into exact boundaries.
6. Runtime scale is 1000×2000 plan units × 0.15 m/unit = 150×300 m. Keep authoring-grid coordinates distinct from physical metres. Do not reopen the superseded 2026-12-29 comparison that treated those as directly comparable.
7. Record a small baseline: current game launch status, screenshots or video of the actual game route, current map state, relevant tests, known defects and whether player traversal/collision can be exercised. No synthetic viewer screenshot as proof of playable game.
8. Propose the complete bounded substage breakdown for Parent Stage 1. For each substage state goal, dependencies, exact files/modules expected to change, method, test/evidence, checkpoint and allowance estimate. ChatGPT must approve this breakdown before substantive Stage 1 implementation.

### Stage 1.0 deliverables (already committed; do not regenerate)

Commit a concise report under docs/tsbo/reports/ containing:
- branch and exact baseline HEAD;
- game entry URL/route and runtime entry files;
- map data-flow diagram or concise path trace;
- verified source files and source confidence;
- coordinate transform and scale findings;
- inventory of existing/reusable map work and gaps;
- tests/build commands and actual results;
- screenshots/logs where available;
- proposed Stage 1 substages with dependency order and acceptance evidence;
- blockers and exact questions for ChatGPT;
- Claude allowance-risk estimate and next bounded action.

Stage 1.0 is complete: the report is committed and ChatGPT approved the Parent Stage 1 breakdown. This does not mean the map is complete.

## Parent Stage 1 map target

Implement the master-contract map layout, not a generic arena and not the later visual-polish pass:

- predominantly level natural forest industrial site;
- A: laboratory on a local 2–3 m rise, with walkable perimeter, paths, chemical yard and barrel transport van;
- B: terrorist server facility, server/network rooms and separate hacker van;
- distinct T and CT spawn bases, distinct from A/B objectives;
- yellow toxic river crossing the map between upper and lower halves;
- exactly three distinct crossings: bridge; four low chemical cubes in zigzag; dry tunnel beneath a small local earth mound;
- authored paths, forest boundaries, cover, sightlines, routes, fence/perimeter, and the scene-defining T/CT story props from the master contract;
- walkable ordinary-player routes and consistent geometry/collision/navigation/hazard coordinates.

The current production target excludes the superseded giant mountain/ravine interpretation, diagonal river, double collector and underwater tunnel. Do not add them. Do not invent exact spawn/objective/path coordinates from prose; use the approved drawing and accepted digitization with their stated confidence.

## Suggested substage structure for ChatGPT review

This is a proposal to review, not permission to start all work:

- **1.0 Baseline/source/runtime reconciliation** — described above.
- **1.1 Geometry and spatial layout** — reconcile and implement the approved terrain, river channel, path network, A/B, T/CT and perimeter layout using one source of truth.
- **1.2 Functional crossings and traversal** — bridge, four-cube crossing, dry tunnel; collision, walkability, slope/headroom and toxic hazard boundaries.
- **1.3 Structures and gameplay-relevant dressing** — required lab/server/base/interior and story objects, cover and sightline validation; keep visual material polish for Stage 2.
- **1.4 Integrated map validation** — launch actual game, traverse all routes and crossings, verify collision/navigation/hazard alignment, capture full map evidence and preserve a runnable checkpoint.

ChatGPT may alter these substage boundaries or sequence to fit the actual architecture and Claude allowance, without changing Parent Stage 1 acceptance criteria.

## Save/checkpoint protocol

At the end of every substage:
- commit all source, assets, configuration, docs and tests;
- report exact SHA, changed paths and completed/remaining checklist;
- provide actual test commands/results and artifact links;
- preserve a runnable checkpoint where possible;
- state known issues and next action;
- stop before Claude allowance becomes unsafe.

No director gameplay review between substages. The director reviews only after all of Parent Stage 1 is integrated and runnable. Claude then stops for director review and waits for ChatGPT's correction package/authorization.

## Out of scope

- Stage 2 PBR/material polish, final lighting/atmosphere and post-processing.
- Stage 3 deep performance optimization (except record current baseline and avoid knowingly introducing severe regressions).
- Stage 4 arsenal, weapon handling and first team battles.
- Stage 5 AgentBrain, social systems, minimap intelligence, economy, ordinary support squads and Juggernaut.
- Stage 6 is reserved and must not be scoped or started.
- Do not use the older gameplay-polish handoff as permission to pull all weapon, roster, bot, animation or combat defects into Stage 1. Those are retained as later-stage references unless a narrowly scoped map dependency is approved by ChatGPT.


## Mandatory continuity journal and safe takeover protocol

The GitHub record is the shared source of truth for development continuity. It must let ChatGPT or another authorized executor resume the exact work safely after a session ends, without relying on Claude's transient context or the user's memory.

### Before any work session or handoff

1. Read the latest committed handoff/journal and the approved plan for the active substage.
2. Verify and record repository, branch, exact HEAD SHA, and current time/session identifier.
3. Inspect the actual local working tree: `git status --short --branch`, tracked diff, staged diff, untracked files, and any active worktree/stash that may contain in-progress work. Record findings. A clean GitHub branch does not prove the local working tree is clean.
4. Identify the exact last completed action, current in-progress action, files already modified, and the next safe action.
5. If any uncommitted or unexplained work exists, preserve it and inspect it before changing anything. Never discard it to make the tree clean.

### Required work journal

Maintain a chronological, append-only report under `docs/tsbo/reports/` (one report per substage/session, linking to its predecessor) with:

- approved plan and planned methods before execution;
- actual action sequence and methods used;
- exact files/assets/configuration touched and why;
- commits and parent/base SHAs;
- tests/checks actually run, exact commands, outputs and scope;
- evidence links (screenshots, recordings, logs, build artifacts);
- failed attempts and what was learned, without hiding or silently deleting them;
- every deviation from the approved plan, its reason and approval status;
- current known-good checkpoint and whether it is runnable;
- unresolved defects, risks, blockers and assumptions;
- exact completed/in-progress/not-started checklist;
- exact next action and resume instructions for a fresh session;
- allowance estimate and safe stopping point.

Keep reports concise but sufficiently precise to reconstruct the work. Never rewrite history to make the process look cleaner. Corrections must be dated and linked.

### Safe continuation / takeover by ChatGPT

When ChatGPT resumes work, it must first inspect the latest journal, branch HEAD, relevant commits/diffs and current file state. It must map the actual state against the approved plan before editing. Continue from the exact checkpoint; do not restart, regenerate, replace or refactor completed work merely because a different implementation is preferred.

ChatGPT must preserve all existing work and known-good checkpoints. No reset, clean, checkout-overwrite, rebase, force-push, mass replacement, asset substitution, branch rewrite or deletion of untracked/staged work. If the working state cannot be established confidently, stop and report the uncertainty instead of guessing.

### Check discipline — prevent noisy or harmful work

Run only checks that are directly relevant to the active change, its dependencies, or the stage acceptance criteria. Reuse recent valid evidence when the tested code and environment have not changed. Do not launch broad repository-wide audits, unrelated test suites, speculative compatibility checks, duplicate builds, or arbitrary experiments just to appear thorough. Before each check, state internally what risk or requirement it verifies; if there is no clear answer, do not run it.

Never make a check destructive or allow it to overwrite source/assets, generated deliverables, user data or a known-good build. Prefer read-only inspection and isolated temporary output locations. Distinguish clearly between verified, inferred, not run and blocked.

### Change-control and professional quality

- No unapproved scope expansion, architecture redesign, unrelated cleanup or formatting churn.
- No edits to files outside the active substage unless a documented dependency requires them and ChatGPT approves.
- No invented results, placeholder evidence presented as real, fabricated screenshots, or claims that a viewer/mock proves the playable game.
- No silent method changes: record the old and new method, reason, impact and approval.
- Before committing, inspect the complete diff for unintended changes and confirm only intended files are included.
- Keep commits small, coherent and recoverable. Never overwrite another executor's newer commit; re-fetch and reconcile if HEAD moved.
- If ChatGPT takes over from Claude, its work must be logged with the same discipline and linked to Claude's last report, so the development history remains continuous.

**Success means not only that the feature works, but that another executor can continue from the record without losing, damaging or duplicating prior work.**

## Mandatory low-token execution and communication protocol (highest priority)

This section controls Claude's use of its session allowance and all user-facing chat responses. It overrides any conflicting instruction above that would cause repeated audits, verbose narration, or long chat reports. It does not weaken source preservation, correctness, checkpointing, or evidence requirements.

### Work first; do not narrate

- Do not spend the session allowance explaining what you intend to do, narrating commands, printing terminal output, summarizing files, or producing progress messages.
- Do not ask the user to perform technical checks, inspect logs, choose implementation details, or approve routine engineering decisions. Claude owns technical investigation and execution.
- Do not repeat Stage 1.0, repository-wide audits, or checks whose current evidence remains valid. Read only the smallest set of authoritative instructions and current handoff records needed to resume safely.
- Start with the next authorized, useful implementation action. Do not create another plan, task proposal, preliminary report, or documentation-only preparation step when the approved scope already gives enough direction to act.
- Keep tool output private and minimal. Do not paste terminal transcripts, command lists, stack traces, or raw diffs into chat. Diagnose failures internally; retry only when a clear, safe correction exists.
- Do not run broad or unrelated test suites. Run only the checks necessary to validate the actual changes and acceptance criteria.
- Avoid excessive tool calls and repeated file reads. Batch independent read-only inspections where possible. Do not use a check merely to demonstrate activity.
- Preserve the existing work and commits. Never reset, overwrite, discard, or regenerate existing work to save time.

### Session allowance protection

- Treat the Claude Free allowance as a hard resource. Spend it on implementation and essential validation, not narration or duplicate analysis.
- Do not start a task that cannot reasonably reach a useful checkpoint within the current session. If the task is too large, independently select the largest coherent, valuable unit that can be completed and safely committed in this session; do not spend the session only planning future work.
- Save progress in small recoverable commits at meaningful checkpoints. Before stopping, ensure the repository record says exactly what is complete and what remains, so the next session resumes without repeating work.
- Stop before allowance exhaustion when possible, after saving and committing the latest safe state. Never intentionally burn the remaining allowance on a long final explanation.
- A session is not successful merely because an audit or plan was written. Prefer a real, validated implementation result whenever the approved task permits it.

### Chat response contract — strict

In the chat, output only one of these:

1. `ГОТОВО` — only after the authorized work has actually been completed to its stated acceptance criteria, saved, and committed, with the concise handoff recorded in GitHub.
2. One short, specific question — only when a genuine product/design decision from the user is required and work cannot safely continue without it. Ask no compound questions and include no technical essay.

No greetings, status narration, summaries, explanations, command output, progress reports, apologies, proposed plans, or lists in chat. Do not say `ГОТОВО` for partial, untested, uncommitted, or blocked work. If the session must stop before completion, save and commit a recoverable checkpoint and ask one short continuation question only if user input is genuinely needed; otherwise use the shortest truthful status permitted by the chat contract.

The detailed engineering journal, test evidence, commit SHA, changed files, remaining work, and resume instructions belong in the GitHub handoff/report—not in the chat. Keep that record concise and avoid duplicating evidence already recorded.

### Default execution behavior for the active Stage 1 task

The Stage 1.0 baseline is already recorded. Do not redo it. Do not execute the superseded Stage 1.1A task. Independently inspect only the current relevant state, then proceed with the next approved implementation unit that yields the greatest safe, testable progress in this session. Claude makes all technical choices and may split work only when required by real dependencies or session limits. Do not wait for ChatGPT to approve routine technical details. Stop only for a material user-facing product/design ambiguity or a genuine safety/preservation blocker.
