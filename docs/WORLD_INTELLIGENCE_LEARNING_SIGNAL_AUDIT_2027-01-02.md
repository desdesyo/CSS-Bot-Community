# World Intelligence learning-signal audit — 2027-01-02

## Source and scope

Source export: [`solo-wg-localstorage.json`](https://github.com/desdesyo/CSS-Bot-Community/blob/c910688034aec06cd938055b74a09661bd2d36ff/solo-wg-localstorage.json), committed as [`c910688`](https://github.com/desdesyo/CSS-Bot-Community/commit/c910688034aec06cd938055b74a09661bd2d36ff).

The file contains one LocalStorage key, `solo.wg.tactical-learning.v1`, with schema `solo.wg.policy-learning/v1`. It contains ten shared team/role profiles (T and CT × entry, support, anchor, scout, rifle), not ten individual bot histories. It does **not** contain `strategyMemory` or `roundHistory`; therefore this export cannot establish A/B site preference, completed-round outcomes, or the causal credits assigned at the end of rounds. The current sandbox export contract includes those fields, but they were absent from this captured snapshot.

## Quantitative findings

- 73,134 global action samples across the ten shared profiles.
- 21,607 additional feature-context samples.
- Two stored mistake lessons in total.
- The global action sample counts below sum to 73,134. Feature-context samples are separate and must not be added to that total.

| Action | Samples | Sample-weighted value | Profiles with negative value |
|---|---:|---:|---:|
| investigate | 23,552 | -0.522 | 10/10 |
| capture | 22,752 | +0.094 | 7/10 |
| engage | 20,407 | +0.283 | 1/10 |
| radio-report | 3,096 | +0.350 | 0/10 |
| team-move | 1,260 | -0.582 | 10/10 |
| throw-grenade | 737 | -0.448 | 10/10 |
| patrol | 716 | -0.073 | 4/7 |
| retreat | 291 | -0.887 | 10/10 |
| take-cover | 176 | -0.462 | 10/10 |
| plant | 52 | -0.578 | 5/5 |
| flank | 43 | -0.223 | 6/7 |
| defuse | 25 | -0.716 | 3/3 |
| hold | 23 | -0.392 | 6/8 |
| reload | 4 | -0.209 | 3/3 |

The feature layer contains 10,488 negative, 8,129 positive and 2,990 near-neutral samples. It is highly fragmented: for example, 3,404 `investigate` samples are spread across 191 feature keys, 262 `retreat` samples across 79 keys, and 1,260 `team-move` samples across 338 keys. Many individual feature keys have only one or a few observations.

## Diagnosis

1. **The export shows a strong historical attribution bias.** Investigation, retreat, cover and navigation were negatively valued across almost every profile. Those values do not demonstrate that the actions themselves are bad. The prior generic consequence path could attach damage or elimination to the most recent decision even when that decision was planting, defusing, throwing ordnance, flanking, holding or reloading.
2. **The bias was broader than the first repair.** The earlier repair already neutralized negative legacy values for movement, retreat, cover, investigation, patrol and capture. This audit also shows uniformly negative legacy values for grenade throws, plant/defuse, flank, hold and reload. These are not valid targets for generic “the agent was damaged” punishment. Their outcomes need action-specific evidence.
3. **Low-count feature values were too influential.** The learner used raw global, role and feature values regardless of sample count. A single unusual outcome could therefore apply a full feature-level bias before there was enough evidence to trust it.
4. **Combat and communication have clearer signals.** `engage` is positive in nine of ten profiles (+0.283 weighted mean), and `radio-report` is positive in all ten (+0.350). Preserve these observations. The radio value is based on the verified report-to-damage path, not a generic reward for sending any report.
5. **Objective evidence is sparse.** Only 52 plant and 25 defuse global samples are present. Because `roundHistory` is absent, this snapshot cannot distinguish successful objective completion from interrupted attempts or verify the later round-settlement credit.

## Implemented corrections

- Generic damage/elimination feedback is now restricted to combat actions (`engage`, `suppress`, `attack`, `fire`) and the separately verified named-ally support failure. It no longer punishes grenade throws, planting, defusing, flanking, holding, reloading, reporting, investigation, cover, retreat or navigation merely because the agent was subsequently hit.
- Legacy negative values for non-combat actions are neutralized during import while their historical sample counts are retained. Positive verified values and combat learning are preserved. Navigation-only profiles continue to be excluded from cognitive policy learning.
- Global, role and feature learning contributions are now confidence-weighted using `samples / (samples + 12)`. One-off observations have a small effect; repeated consistent observations gain influence. This prevents sparse feature keys from dominating decisions without disabling learning.
- Regression tests cover the non-combat consequence boundary, legacy migration, preservation of positive/combat evidence, and one-sample versus repeated-sample learning influence.

## Interpretation boundary

This is a historical snapshot, not a live benchmark. It does not show current post-migration values, actual win rate, round duration, bomb survival/escape behavior, A/B choice quality, or whether the bots now use these actions correctly. Those require a fresh export containing `strategyMemory` and `roundHistory`, plus observed completed rounds. No new map, forced scenario, or synthetic training event is required for this audit.
