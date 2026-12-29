# TSBO — Baseline Repository & Existing Integration Audit

**Date:** 2026-12-29  
**Status:** AUDITED_BY_CHATGPT  
**Scope:** CSS-Bot-Community portable core, relevant open PRs, v34 integration candidates.  
**Current main at audit:** 17d5769427bfbcd8992fab0d79f9f5347822e716  
**TSBO working branch:** claude/tactical-smart-bots-overhaul-blueprint

## 1. Executive result

The repository is not starting from zero. It contains a portable C++17 core, an early tactical prototype, armor/plate logic, support roster and MVP helpers. There are also two relevant open PRs that must be considered before development:

- PR #1 — historical native CS:S v34 integration candidate, based on sdk-foundation, not merged into main.
- PR #302 — isolated Juggernaut restoration documentation, not merged into main.

The existing v34 PR contains a real adapter candidate and native Win32 server build scripts. It is not proof of a working target runtime. The current TSBO branch must not ignore it or recreate the adapter from scratch; ChatGPT has inspected the candidate and the implementation backlog now treats it as an input to Stage 9.

## 2. Current main baseline

### 2.1 Repository facts

- Default branch is main.
- README explicitly describes the project as early development with an engine-independent C++ gameplay core, not a replacement CS:S game DLL or finished bot-AI mod.
- CMake requires C++17 and builds cssbc_core, cssbc_tests and cssbc_ui_tests.
- Current core sources are listed in CMakeLists.txt.
- Current main contains no integration/cssv34 directory and no verified Source game adapter.
- bridge/LocalCssBridge is a .NET read-only scanner for local game files; it is not a gameplay/runtime adapter.
- Core CI workflow is .github/workflows/core-ci.yml. It builds and runs CTest on main and sdk-foundation pushes and PRs targeting those branches. A normal push to the TSBO branch is not covered by that workflow.
- No current-main C++ core CI status was returned for audited HEAD 17d5769. Do not claim that exact HEAD has a verified passing run from the evidence collected here.

### 2.2 Existing C++ source ownership

| File/module | Current responsibility | Audit result |
|---|---|---|
| CSSBC_Types | Shared enums/traits/events/support config | Too small; global trust scalar conflicts with directional social graph |
| CSSBC_TacticalBrain | Goal/order heuristic | Fixed if/else prototype; not full planner |
| CSSBC_TacticalRuntime | Tick adapter loop | Abstract stub only; recreates TacticalBrain on ticks |
| CSSBC_Mind | Callout acceptance and plate selection | Random scalar callout acceptance; limited local memory |
| CSSBC_TeamMemory | Recent event deque | No per-recipient delivery/visibility |
| CSSBC_Combat | Plate damage and evidence scoring | Partial plate mechanics; observer provenance not enforced |
| CSSBC_CombatTeam | Publishes hit/callout events | Shared memory bridge is not a complete communication system |
| CSSBC_SupportRoster | Ordinary roster + Juggernaut entry | Conflated systems; no purchase/spawn transaction |
| CSSBC_System | Support gate, retreat probability, cover reward, MVP | No global Juggernaut state machine or transaction |
| CSSBC_Juggernaut | Plate integrity/broken state | Not full NPC/controller/lifecycle |
| CSSBC_MVP | Score map | Helper only |
| CSSBC_UI / Localization | Menu/HUD data and text | No evidence of full in-game client integration |

### 2.3 Concrete code-level gaps

- TacticalRuntime creates a new TacticalBrain for a bot at each decision refresh. Persistent per-bot social/memory/plan state is not present.
- TacticalInput contains a small set of booleans/counters and cannot express per-bot evidence provenance, communication history, uncertainty, route feasibility, or social context.
- Mind::ShouldHeed uses a random probability based on a single scalar reliability and scalar traits; no message age, independent evidence, relay deduplication or contradiction model.
- Mind is seeded with random_device, so gameplay decisions are not fully reproducible.
- TeamMemory is one shared deque; if read by every bot it would leak information.
- MemoryEntry does not identify observer, original source, relay path, receive time, acquisition method, location precision or evidence links.
- CSSBCSystem::CanPurchase indexes kSupport by enum value without validating the enum range.
- CSSBCSystem::RequestSupport only returns a proposed SupportOrder; it does not reserve a spawn or debit/rollback money.
- SupportRoster::Deploy clears its roster and includes Juggernaut as a fourth tier.
- Juggernaut's current core purchase check has only price and allied-death count; 3:30, match-global active lock, shared cooldown and spawn reservation are absent.
- Existing tests cover selected helper functions, not the unified brain or live game integration.

## 3. PR #1 — native CS:S v34 integration candidate

URL: https://github.com/desdesyo/CSS-Bot-Community/pull/1  
Head branch: fix/core-build-and-v34-plugin  
Head SHA: 43aaf719f8ffeb1de87ce24b519eb7151f5bfd3f  
Base branch: sdk-foundation  
State: open, not merged into main.

### 3.1 What exists in the PR

- integration/cssv34/CSSBC_GameAdapter.cpp and .h.
- tools/build-cssbc-v34.ps1 and tools/patch-cssv34-sdk.ps1.
- Windows build workflow build-cssbc-v34.yml.
- A pinned external v34 source revision: rusherr-c/cssv34-sdk commit a410d4f10a1bc914b7789da476f32e9d7c36b75d.
- A BotRuntime array indexed by player slot; it keeps a BotBrain instance and basic support owner metadata.
- Hook points for round start/end, player death, bomb events, hostage rescue, bot creation and CCSBot::Update.
- Support commands for Recon/Tactical/Squad and a Juggernaut command.
- Partial squad charge after successful bot creation.
- Native Win32 server DLL build pipeline.

### 3.2 What the PR claims and what is not proven

PR description claims portable CI and native Win32 server build success. The combined commit status endpoint for PR head SHA 43aaf719 returned no status entries in this audit. Treat the build success as a claim in the PR description until the corresponding workflow run/log is independently inspected.

The PR itself explicitly says:
- exact target non-Steam CS:S v34 runtime load and command testing remain outstanding;
- support units use ordinary bot player slots, not independent NPC entity slots;
- Juggernaut six-plate damage is not wired to real hitgroups;
- current Juggernaut integration is 500 HP / 200 armor;
- full team memory, navigation/squad tactics, client HUD/VGUI, assets and voice/localization remain future work.

### 3.3 Adapter review findings

The PR is a useful candidate foundation, but not the final TSBO adapter:

1. It stores one BotBrain per player slot, which is a useful persistent-agent precedent, but the brain is the older limited BotBrain/Tactics model, not the TSBO AgentBrain contract.
2. Snapshot contains nearby ally/enemy counts, recognized enemy, a few objective flags and distance. It is not yet a full bot-specific evidence/provenance snapshot.
3. It invokes only retreat/cover actions from the returned intent; it does not execute the full TSBO tactical intent set.
4. Support spawning uses a single global PendingSupportSpawn structure and ordinary bot slots.
5. The same SpawnSupportTier function and SupportRoster path are used for Juggernaut; this conflicts with the required separate global JuggernautController.
6. Juggernaut command has no 3:30 gate, no shared CT/T active lock, no 3-round global cooldown, no tactical map-aware spawn selection and no physical transport arrival.
7. Owner cleanup currently clears support flags if owner disconnects; it does not implement a full explicit owner-death/disconnect/round-end lifecycle policy.
8. The support purchase flow charges after spawn, which is directionally correct, but it has no stable transaction/idempotency key and the global pending-spawn structure needs robust reentrancy/overlap protection.
9. The build script catches portable CMake/core test errors as a warning and continues to native server build. This means the native DLL output check can succeed even when core tests were skipped or failed. Stage 0 must make core-test failure a hard failure in the dedicated CI path.
10. The upstream pinned source has no LICENSE file according to the PR docs; do not redistribute source or compiled server DLL without rights review.

### 3.4 Required handling

Do not merge PR #1 automatically. Do not discard it. Before Stage 9, ChatGPT will issue a targeted adapter integration task using this PR as a source candidate. Claude must not choose to transplant it wholesale or replace it with a new adapter.

## 4. PR #302 — isolated Juggernaut restoration

URL: https://github.com/desdesyo/CSS-Bot-Community/pull/302  
Head branch: restore/juggernaut-standalone  
Head SHA: bfd1a46c2562714e5923a631107c4e26142333a6  
Base: main  
State: open, not merged.

The PR adds projects/juggernaut/RESTORE.md. It documents a separate Juggernaut project/module, a standalone restoration path, six armor zones, physical deployment, counterplay, heavy weapon/animation requirements and the distinction between partial core rules and an actual playable NPC.

This aligns with TSBO's requirement to keep Juggernaut separate from ordinary Support Squads. It is documentation/recovery scaffolding only and does not prove a playable NPC or assets/runtime. Use it as a source for the Juggernaut phase; do not duplicate or silently supersede it. Any conflict with the newer confirmed 3:30/shared cooldown/spawn selection requirements is resolved in favour of the newer TSBO target.

## 5. Legacy economy

Historical economy code exists on sdk-foundation:
- docs/BOT_FINANCE.md
- src/CSSBC_Economy.h/.cpp
- tests/core_tests.cpp

It includes a personal match wallet, −$3,000 credit floor, reward/penalty tables, debt repayment, premium purchase blocking, CT equal-share debt settlement, no T-side settlement and social pressure after repeated bad decisions while in debt.

The current main does not contain this economy implementation. User-facing design notes say the old values were exploratory and must be reconsidered. Do not copy them as approved gameplay defaults. Reuse only after a director-approved policy; the ledger/transaction infrastructure can be implemented independently.

## 6. Implementation consequences

1. Preserve and extend existing portable core where it fits; do not create a second tactical brain.
2. Refactor scalar traits/trust and shared memory into the canonical per-agent state/evidence/social model.
3. Split ordinary SupportSquads and Juggernaut at type/controller/state/API level.
4. Treat PR #1 as the likely native adapter starting point, pending source/rights/runtime review; replace its old brain contract with the new AgentBrain through the prescribed adapter ports.
5. Treat PR #302 as Juggernaut recovery documentation; preserve separation and reconcile its details with the latest TSBO target.
6. Keep economy policy configurable and unapproved until the director decides it.
7. Fix CI so a failed/skipped core test cannot be hidden by a successful DLL build.
8. Do not claim CS:S v34 gameplay runtime until the exact local game installation is launched and scenarios are verified.

## 7. Evidence and limits

Sources inspected:
- main README.md, CMakeLists.txt, docs/ARCHITECTURE.md, docs/DECISIONS.md, docs/JUGGERNAUT_SUPPORT.md, docs/TEAM_SOCIAL_HIERARCHY_SPEC.md, docs/SUPPORT_SQUADS.md, docs/TEST_STATUS.md;
- main src/CSSBC_*.cpp/.h and tests/core_tests.cpp;
- bridge/README.md and bridge/STATUS.md;
- PR #1 files, integration/cssv34/CSSBC_GameAdapter.cpp, docs/SDK_INTEGRATION.md, tools/build-cssbc-v34.ps1, and its workflow;
- PR #302 and projects/juggernaut/RESTORE.md.

This audit reads repository contents and PR claims. It does not execute a C++ build, inspect the user's local CS:S installation, run the target server, or prove runtime behaviour.
