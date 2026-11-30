# SOLO Error Intelligence

Initial implementation of the error knowledge and audit subsystem.

## Commands

~~~sh
node tools/error-intelligence/cli.mjs validate
node tools/error-intelligence/cli.mjs diagnose path/to/failed-job.log
node tools/error-intelligence/cli.mjs audit
~~~

- validate: validates the curated case registry and source registry.
- diagnose: fingerprints a supplied log, matches known cases and prints safe next steps. Generic exit codes remain explicitly undiagnosed.
- audit: discovers package-lock.json files, extracts exact package versions and queries the live OSV.dev batch API. A network/API failure is a blocked audit, never a green result.

The curated records are diagnostic patterns, not a complete database. The source registry describes real upstream datasets and their coverage limits. Search hits must be verified against exact versions and official documentation.
