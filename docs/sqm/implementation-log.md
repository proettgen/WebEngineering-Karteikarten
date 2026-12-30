# SQM implementation log

| Plan | What changed and why |
|---|---|
| P0-1–P0-2 | Tagged unchanged `main` as `sqm-baseline`; left `v1.0` intact. Ran the coverage harness against the untouched 52-test suite and saved [per-file baseline metrics](./baseline-metrics.md) before modifying tests. |
| P0-3–P0-4 | Classified every baseline suite in the [test audit](./test-audit.md) and translated the selected ISO/IEC 25010 dimensions into [measurable project goals](./quality-goals.md). |
| P0-5–P0-7 | Removed demo tests and replaced self-mocked suites with real service calls. Prioritized ownership, write outcomes, validation boundaries, error mapping and analytics arithmetic. Verified the 80% line / 70% branch gate both accepts the full suite and blocks a passing but under-covered run. |
| P1-1–P1-3 | Enabled backend coverage artifacts and removed forced installs. Added frontend PR lint, tests and build, and reused that build to gate Pages. Tested the learning-box logic used by the hook and HTTP error/timeout behavior without adding a DOM harness. |
| P1-4 | Activated [SQM quality gates](https://github.com/proettgen/WebEngineering-Karteikarten/rules/30895810) on GitHub `main`: PR required, no bypass actors, both Actions checks required, branch up to date. Captured the public ruleset and expanded checks as screenshots. The topic branch must be submitted as a PR for the new hosted checks to run; nothing was pushed to `main`. |
| P1-5–P1-6 | Logged three red-to-green regressions in the [defect log](./defects.md) and recorded [follow-up metrics](./after-metrics.md), including limits of the evidence. |
| P2-1 | Not run. Mutation testing is optional and was kept out to limit tooling and keep the paper focused on the measured gates and regressions. |

Practical difficulties: Node was not on the Windows PATH, so both measurements used the same portable Node 22 distribution. The baseline's V8 provider reports 100% in some empty branch/function groups, so the comparison includes raw denominators. The frontend runner initially exposed a Node-types peer mismatch; pinning the types to the CI runtime major removed that warning. Lockfiles still report dependency advisories; upgrading unrelated dependencies was outside the scope of this exercise.
