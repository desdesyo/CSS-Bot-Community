# Agent Task Status Protocol

**Version:** 1.0  
**Target:** Agent tasks in `desdesyo/CSS-Bot-Community` → branch `github-chat-prototype`, issues labeled `agent-task`/`agent-generated`  
**Purpose:** Enforce structured, auditable evidence and state transitions for all agent tasks, addressing AGENT TASK issue #105 ([Agent Task CHAT-002]).

## Overlapping Authority

- **AGENT_TEAM_EXECUTION_PLAYBOOK.md** defines the state machine, evidence matrix, and role responsibilities.
- **IMPLEMENTATION_AND_ACCEPTANCE.md** enforces workflows for self-contained implementation, fixing, and testing.
- **IMPLEMENTATION_AND_ACCEPTANCE.md** mandates that change commits be accompanied by verified tests and that branch deployments be smoke-tested on the same SHA.
- The playbook and implementation docs together form the operational contract. This protocol provides concrete authoring templates, compliance checks, and measurement definitions to enforce that contract.

## Contract Summary

Every agent task issue must:

- Contain exactly one `status:*` label (`status:queued`, `status:in-progress`, `status:review`, `status:done`).
- Provide an explicit **Evidence** subsection with clearly labeled Implementation and Verification run entries.
- Reflect concrete transitions seeded by workflow runs: issue authors and workflow prompts must update the status and Evidence sections, not claim them.
- Live evidence must include run URLs and checks; unsupported assessments or placeholders are not accepted as verification.

## State Machine and Allowed Transitions

Per `AGENT_TEAM_EXECUTION_PLAYBOOK.md`:

- `status:queued`
  - The task is registered; no code or implementation work has been performed.
  - First workflow that handles the task must transition to `status:in-progress` and begin at least one implementation phase.
- `status:in-progress`
  - At least one explicit implementation step has been observed (branch/head SHA, file changes, CI/test runs).
  - No transition from `in-progress` back to `queued` except as a special “reset on detected stale agent-progress” by the Supervisor.
- `status:review`
  - Implementation has been passed to independent validation (Tester) and has not yet been closed.
  - Before this transition, at least one full cycle of implementation → test/workflow → CI/deploy/run must be implied.
- `status:done`
  - Only after:
    - Supervisor PASS (checked via checklist and evidence link).
    - Relevant CI/deploy/test runs have proven that acceptance criteria are satisfied on the same SHA used for the implementation.
    - No known blockage remains.

If a task fails independent validation (VERDICT: REJECT), the Supervisor may add `agent-review-needed`, keep the task in `review` (or return it to `in-progress` for a limited repair cycle).

## Evidence Fields

Each agent task issue must include an **Evidence** subsection with the following format:

```markdown
## Evidence

### Implementation

- Status: `<status>` — e.g., queued, in-progress, review, done
- Shift-level: Bounded implementation pass aligned with AGENT TASK issue #105
- Branch and base/head SHA: `<branch>` / `<expected-base-sha>` → `<actual-head-sha>`
- Task-Key: CHAT-002
- Evidence links:
  - Commit: `<commit-url>`
  - Relevant CI workflow run: `<run-url>` (specific job output)
  - Deployment/Smoke test run (if applicable): `<run-url>` or NOT APPLICABLE
  - Reviewer evidence thread (where applicable): `<thread-url>`

### Verification run

- Status: `<status>` — queued, in-progress, review, done
- Validation type: Static code review, CI check, deployment smoke test, live smoke test, E2E
- Results:
  - (a) All listed acceptance criteria satisfied
  - (b) All required CI runs passed on claimed SHA
  - (c) Relevant smoke/tests ran on claimed SHA
  - (d) No unauthorized destructive action observed
- Evidence links:
  - CI run: `<run-url>`
  - Deployment/Smoke test run: `<run-url>` or NOT APPLICABLE
  - Live smoke endpoint tests: `<run-url>` or NOT APPLICABLE
```

- For **non-appliable** configurations: explicitly state **NOT APPLICABLE**.
- **Evidence links** are REQUIRED for each applicable run. If a run did not exist, explicitly mark that and explain why.

## Authoring within an Issue

When creating or updating an agent task issue, issue authors and workflow prompts must follow this model:

- Adopt the **Evidence** structure above.
- For **Implementation**, fill in the current status, SHA references, and links to commits and workflows.
- For **Verification run**, fill in validation status, checklist items, and runs.
- Update the **Supervisor checklist** to reflect what has been satisfied and what remains.

Example snippet (can be copied verbatim):

```markdown
## Evidence

### Implementation

- Status: in-progress
- Shift-level: AGENT TASK issue #105
- Branch: github-chat-prototype
- Base and HEAD SHA: d69ee054b7be6ac17abbff9fc30625387157f7b2 → see commit URL below
- Task-Key: CHAT-002
- Evidence links:
  - Commit: <ref>
  - CI run: <ref>
  - Deployment/Smoke test run: <ref> or NOT APPLICABLE

### Verification run

- Status: queued
- Validation type: Static code review (not yet executed)
- Results:
  - (a) Template and Playbook are aligned
  - (b) CI runs pending for the new file
  - (c) Deployment/Smoke test runs pending
  - (d) No unauthorized destructive action observed
- Evidence links:
  - CI run: NOT YET RUN
  - Deployment/Smoke test run: NOT YET RUN
```

## Compliance Checklist (for current issue #105)

Before considering the protocol implemented and verified for issue #105:

- [ ] The issue body contains an **Evidence** subsection (as defined).
- [ ] It references AGENT TASK issue #105 (TASK KEY: CHAT-002).
- [ ] It documents **Implementation** and **Verification run** sub-entries with statuses and evidence links.
- [ ] It reflects an actual transition observed on GitHub (e.g., a Workflow Run that edited the issue’s body and/or color-coded the status label).

## Standardized Logging Template

When a workflow run needs to annotate a transition, follow this template in a comment added to the issue:

```markdown
Workflow Run `<#run-number>` — `<workflow-name>`:
- Updated status to `<status>` based on Evidence section.
- Referenced commit `<commit-sha>` and workflow URL: `<run-url>`.
- Associated run IDs and commit: `<ref>`.
```

## Relationship to Playbook Sections

| Item | Alliance Page | Role |
|------|---------------|------|
| State machine | AGENT_TEAM_EXECUTION_PLAYBOOK.md (Section 4) | Defines allowed states and transitions. |
| Supervisor checklist | AGENT_TEAM_EXECUTION_PLAYBOOK.md (Section 4) | Used by Supervisor to verify evidence and transitions. |
| Regression tests | IMPLEMENTATION_AND_ACCEPTANCE.md (Section 2) | Mandatory after each fix; results must be part of Verification. |
| Deploy/Smoke gates | IMPLEMENTATION_AND_ACCEPTANCE.md (Section 1) | Only official runs on the same SHA satisfy Verification. |
| Evidence matrix | AGENT_TEAM_EXECUTION_PLAYBOOK.md (Section 6) | Provides hierarchy of checks: source → deploy → live → supervisor. |

## Summary of Acceptance Criteria (for issue #105)

This protocol is deemed satisfied for AGENT TASK issue #105 when:

- At least one labeled agent-task issue (e.g., #105) contains a self-contained **Evidence** block with clearly labeled implementation and verification entries.
- The issue reflects a non-container status (e.g., `status:queued` or `status:in-progress`).
- Evidence links (commit, CI/Smoke test, Deployment, Threads) are present for applicable runs.
- No code-level writes are permitted to alter state outside GitHub; all state changes are tracked via workflow runs and issues.
