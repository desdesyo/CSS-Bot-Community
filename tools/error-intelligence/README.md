# SOLO Error Intelligence

A persistent error-learning workflow for CSS Bot Community and SOLO projects.

## Every failed run: required lifecycle

1. Capture full GitHub Actions job logs (never diagnose from the final exit code alone).
2. Redact credentials and volatile data; calculate a stable fingerprint.
3. Search the local knowledge base and incident history first.
4. If unknown, create a new ordered record with status `new-needs-research`.
5. Search GitHub Issues and Stack Overflow through their APIs. Save result links, timestamps and API availability in `research/`. Search results are leads, not verified fixes.
6. Inspect official version-specific documentation and form a testable hypothesis.
7. Apply only a targeted, reviewable change; do not execute copied forum scripts.
8. Verify through a successful GitHub Actions run containing a successful test/regression/verify step.
9. Only then run `node tools/error-intelligence/capture.mjs verify RECORD_ID RUN_ID` with `GITHUB_REPOSITORY` and `GITHUB_TOKEN`. The command checks the actual run conclusion and successful test step before marking the record `verified-fixed`.
10. Preserve unsuccessful attempts and regressions; never erase failed approaches.

## Commands

```sh
node tools/error-intelligence/cli.mjs validate
node tools/error-intelligence/cli.mjs diagnose path/to/failed-job.log
node tools/error-intelligence/cli.mjs audit
node tools/error-intelligence/capture.mjs validate
node tools/error-intelligence/capture.mjs capture path/to/unzipped-job-logs
node tools/error-intelligence/capture.mjs research RECORD_ID
node tools/error-intelligence/capture.mjs verify RECORD_ID SUCCESSFUL_RUN_ID
node --test tools/error-intelligence/test/*.test.mjs
```

## Files

- `known-errors.json`: ordered knowledge records; unverified patterns are never presented as proven solutions.
- `incidents.jsonl`: append-only incident history with run, commit, workflow, first error and verification status.
- `research/*.json`: external search results, links, timestamps and source availability.
- `sources.json`: upstream databases and official documentation catalog.
- `test/`: regression tests for fingerprinting, redaction and error extraction.

## External sources and limits

- OSV.dev is a package-version vulnerability database, not a general software-error encyclopedia.
- GitHub Issues and Stack Exchange provide real-world reports, but their suggested fixes must be verified against the exact version and reproduction.
- Official documentation takes precedence over forum answers.
- A failed or unavailable source is recorded as blocked; an empty result is not proof that no solution exists.
- Full logs are kept in the Actions run, not copied into the permanent database. Only redacted diagnostic excerpts are stored.

## Activation note

The knowledge base and capture/diagnosis tools are included in the daily integration PR. Automatic `workflow_run` ingestion is intentionally not enabled yet. For a failed run, retrieve its job logs, save the extracted logs locally, then run `node tools/error-intelligence/capture.mjs capture path/to/unzipped-job-logs`. Do not diagnose from the final exit code alone.

## Quality gate

A record can be `verified-fixed` only after a successful Actions run with a successful test/regression step. Otherwise its status remains new, researched, hypothesis, handled, or unverified. Metrics must be calculated from actual incident history; no success percentage is fabricated.
