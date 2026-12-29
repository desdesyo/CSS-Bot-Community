# TSBO — Director Decision Register

**Date:** 2026-12-29  
**Status:** PROPOSALS_PREPARED — no value below is silently approved.  
**Owner:** user (director).  
**Preparation:** ChatGPT orchestrator.  
**Executor:** Claude must not decide these items.

This file isolates only gameplay-policy choices that cannot be inferred safely from the current approved specifications. Technical architecture and implementation order are already fixed elsewhere. ChatGPT will bring these decisions to the director only when the implementation stage reaches them.

## D-01 — Economy policy

**Known facts**
- Current main does not contain the historical Economy module.
- sdk-foundation contains a personal match wallet, −$3,000 credit floor, reward/penalty table, debt repayment, premium purchase block, CT team debt settlement and T-side asymmetry.
- The old material is explicitly exploratory and not final balance.
- PR #1 uses Source player money for purchases and also contains the old economy module; the two sources need a clear authority boundary.

**ChatGPT recommendation**
- Keep CS:S player account as the authoritative spendable balance for real purchases.
- Keep CSSBC EconomyLedger as the authoritative audit/transaction journal and policy layer, not a second competing wallet.
- Separate debt/credit from the engine's current money value.
- Reward objective/observable actions; never penalize a bot merely because its tactical plan lost.
- Make aid voluntary and relationship/resource-aware; never automatically equate debt with disloyalty.
- Do not adopt CT/T debt-settlement asymmetry without an explicit gameplay reason and director approval.

**Director decision required**
- Whether credit/debt is part of the first playable release or a later stage.
- Whether team rescue of a debtor is voluntary donations, automatic settlement, or a hybrid.
- Whether any historical reward/penalty amounts should be retained as starting balance values.

## D-02 — Ordinary Support Squads eligibility and lifecycle

**Confirmed**
- Recon $1,000 / one sniper.
- Tactical $3,000 / one assault.
- Squad $9,000 / two snipers + two assault.
- Units follow buyer/caller.
- Failed spawn costs zero; partial Squad spawn is charged at $2,250 per created unit.
- These are not Juggernaut gates.

**ChatGPT recommendation**
- Keep support deployment policy separate from Juggernaut policy.
- Use explicit per-buyer and per-team active limits rather than a hidden global limit.
- Do not invent a death gate or cooldown from the Juggernaut rules.
- Owner death should not silently delete units or leave dangling owner IDs; define an explicit fallback policy before live runtime.
- Always clean up at round end and on disconnect/team change unless a later director rule says otherwise.

**Director decision required**
- Exact death/eligibility gate (if any).
- Active support limit per buyer/team.
- Repeat purchase/cooldown policy.
- Behaviour after owner death and disconnect.
- Whether surviving support units persist into the next round.

## D-03 — Communication delivery model

**Confirmed**
- No telepathy, no instant global sync, no hidden enemy knowledge.
- Messages may be delayed, lost, incomplete, misunderstood or relayed.
- Duplicate relays do not count as independent evidence.
- Recipients assess reports using their own knowledge and directional source trust.

**ChatGPT recommendation**
- Separate message transport from belief update.
- Use configurable delivery profiles by message type and communication channel.
- Preserve origin event ID, original source, relay chain, creation/send/receive times and expiry.
- Use explicit radio callouts for urgent tactical messages and slower/local observations for non-radio information.

**Director decision required**
- Which communication channels exist (radio, proximity voice, visual signals, squad-only).
- Whether radio is team-wide or range/obstacle constrained.
- Initial latency/loss/relay limits by channel.

## D-04 — Minimap freshness and spatial field tuning

**Confirmed**
- One continuous spatial field: purple baseline; red confirmed/recent enemy activity; green genuinely checked clear; stale red/green returns to purple.
- Every round resets the whole field to purple.
- Occluded areas remain purple.
- Event icon halos have their own orange/yellow/grey/red/purple/green lifecycle.
- Flashlight marker indicates unknown light source, not confirmed enemy.

**ChatGPT recommendation**
- Use event-type-specific TTL profiles, not one universal timer.
- Use the actual observed field-of-view/visibility polygon as the evidence footprint, not a circular proximity radius.
- Use confidence/freshness decay rather than abrupt timer-only deletion.
- In overlapping evidence, the newest valid confirmed threat overrides older clear evidence; contradictory same-time evidence remains uncertain unless corroborated.

**Director decision required**
- Initial TTL/decay profile for visual contact, sound, flashlight, last-known enemy and checked-clear zone.
- Opacity and spatial spread limits for the map overlay.
- Whether a player-only observation and a bot-only observation have different display strength.

## D-05 — Covert disloyalty and sabotage policy

**Confirmed**
- Disagreement is not betrayal.
- Fear, inability, bad luck, lack of information and tactical judgement must be distinguished from deliberate sabotage.
- Suspicion is not proof; hidden intentions must not be exposed through UI.
- Social updates are observer-specific and evidence-based.

**ChatGPT recommendation**
- Keep deliberate betrayal as an optional high-level behaviour profile/strategy, not a forced random trait assigned to every match.
- Require repeated, attributable, independently observed evidence for strong suspicion.
- Never classify a bot as a traitor from one refusal, one missed assist or one lost round.
- Keep sabotage consequences bounded and reversible unless the director explicitly chooses otherwise.

**Director decision required**
- Which deliberate sabotage actions are allowed in gameplay.
- Whether betrayal is a rare character trait, an acquired strategy, or both.
- What evidence can trigger suspicion/accusation and what consequences are allowed.

## D-06 — Juggernaut balance and presentation

**Confirmed**
- Separate heavy support unit; one active across CT/T.
- $16,000; at least 3 allied deaths; at least 3:30 elapsed.
- Shared cooldown blocks both teams for 3 full subsequent rounds (provisional; possible 5–6 only after tests and director decision).
- Tactical spawn selection prioritizes caller's actual area and allied-held front.
- Six independently damageable armor plates.
- Arrival should be physical, ideally transport emerging from cover; not an exposed/random teleport.
- Juggernaut is durable but not immortal.

**ChatGPT recommendation**
- Keep body HP, plate durability, damage multipliers, weapon, ammo and lifetime in a versioned balance config.
- Use the same evidence/provenance pipeline for plate weakness learning; do not reveal hidden plate state to bots.
- Test counterplay and match impact before any cooldown increase.

**Director decision required**
- Body HP and per-plate durability.
- Weapon choice and balance.
- Lifetime/cleanup behaviour.
- Whether transport arrival is mandatory on every supported map or a map-specific presentation with safe fallback.

## D-07 — Runtime adapter and support entity representation

**Known facts**
- PR #1 contains a native v34 adapter candidate based on a pinned external SDK fork, but it is not merged and exact local runtime is unverified.
- That adapter uses ordinary bot player slots for support units.
- The existing PR says separate NPC entity slots remain future work.
- The pinned upstream source has no LICENSE file according to the PR documentation.

**ChatGPT recommendation**
- First validate the existing candidate against the exact local game build and its source/rights constraints.
- Preserve ordinary bot slots as an explicitly documented first adapter limitation only if the director accepts the gameplay trade-offs; do not describe them as independent NPCs.
- Treat independent NPC entities as a separate technical milestone, not an assumed capability.

**Director decision required**
- Whether consuming normal team bot slots is acceptable for the first playable implementation, or independent NPC entities are a release requirement.

## Decision handling

- ChatGPT owns technical decomposition and makes recommendations.
- The director decides only the gameplay-policy items above.
- Claude must not choose values or policy. It implements approved configuration and reports blockers to ChatGPT.
- Any decision, once approved, is added to the relevant system spec, this register and the implementation backlog before Claude codes against it.
