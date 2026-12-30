# SQM follow-up measurement (2026-12-30)

Same backend coverage tool, scope, commands and local environment as [the baseline](./baseline-metrics.md); see the [measurement method](./measurement-method.md) for tool details and metric definitions. Frontend tests used Vitest 3.2.7. These timings describe one run each and are not performance claims.

| Measure | Before | After |
|---|---:|---:|
| Backend passing cases (test files) | 52 (10) | 97 (11) |
| Backend Vitest wall time / reported test time | 1.01 s / 53 ms | 1.10 s / 162 ms |
| Frontend passing cases (test files) | No suite | 5 (2); 395 ms wall time / 12 ms test time |
| Tautological or placeholder backend cases | 10 | 0 |
| All measured backend statements / lines | 29.76% | 73.55% (+43.79 pp) |
| All measured backend branches / functions | 75.24% / 46.42% | 73.83% / 79.34% |
| Gate-scope backend statements / lines | 28.56% (469/1,642) | 87.77% (1,443/1,644; +59.21 pp) |
| Gate-scope backend branches | 80.00% (48/60) | 73.88% (215/291; -6.12 pp) |
| Gate-scope backend functions | 37.50% (9/24) | 100.00% (53/53) |
| Mutation score, `src/services` ([details](./mutation-testing.md)) | 10.39% (96 killed of 924 valid) | 59.68% (552 killed of 925 valid) |

| File | Statements % | Branches % | Functions % | Lines % |
|---|---:|---:|---:|---:|
| All measured files | 73.55 | 73.83 | 79.34 | 73.55 |
| Services + validation (gate scope) | 87.77 | 73.88 | 100 | 87.77 |
| src/controllers/analyticsController.ts | 19.79 | 40 | 14.28 | 19.79 |
| src/controllers/authController.ts | 87.83 | 60 | 100 | 87.83 |
| src/controllers/cardController.ts | 30.45 | 75 | 22.22 | 30.45 |
| src/controllers/folderController.ts | 28.94 | 100 | 25 | 28.94 |
| src/middleware/authMiddleware.ts | 92.10 | 80 | 100 | 92.10 |
| src/middleware/validateBody.ts | 0 | 100 | 100 | 0 |
| src/services/analyticsService.ts | 69.62 | 62.82 | 100 | 69.62 |
| src/services/authService.ts | 91.63 | 80.70 | 100 | 91.63 |
| src/services/cardService.ts | 89.74 | 76.81 | 100 | 89.74 |
| src/services/folderService.ts | 88.88 | 60 | 100 | 88.88 |
| src/utils/AppError.ts | 100 | 100 | 100 | 100 |
| src/utils/errorHandler.ts | 100 | 100 | 100 | 100 |
| src/validation/analyticsValidation.ts | 100 | 100 | 100 | 100 |
| src/validation/authValidation.ts | 100 | 100 | 100 | 100 |
| src/validation/cardValidation.ts | 100 | 100 | 100 | 100 |
| src/validation/common.ts | 100 | 100 | 100 | 100 |
| src/validation/folderValidation.ts | 100 | 100 | 100 | 100 |
| src/validation/pagination.ts | 100 | 100 | 100 | 100 |

## Quality-gate verification

- Both lockfiles installed using `npm ci` without `--force`. Backend lint (0 errors, 1 pre-existing warning), typecheck, coverage and build passed; frontend lint, tests and static export passed.
- Configured backend CI stages: install, lint, typecheck, coverage with thresholds, coverage artifact, build, build artifact. Frontend PR CI: install, lint, tests, static build with built-in type checking. Pages deploys the artifact from that same checked build. `actionlint` passed all workflows.
- The full backend suite passed both gates. Running `npm run test:coverage -- tests/validation.test.ts` passed its 10 tests but exited 1: the combined gate scope had 17.88% lines, below 80%. This distinguishes the coverage gate from a green test command.
- The active [GitHub ruleset](https://github.com/proettgen/WebEngineering-Karteikarten/rules/30895810) requires a PR with both GitHub Actions checks on `main`. The ruleset was read back via API and browser.
- Hosted CI on `ubuntu-latest` for the pushed branch `SQM-Paper-Implementation` at `ea4396f`:
  - [Build Backend](https://github.com/proettgen/WebEngineering-Karteikarten/actions/runs/52773680959) ("Backend quality"): success.
  - [Build Frontend](https://github.com/proettgen/WebEngineering-Karteikarten/actions/runs/52773681056) ("Frontend quality"): success.
  - [Backend Mutation Testing](https://github.com/proettgen/WebEngineering-Karteikarten/actions/runs/52773681378): success. It reproduced the local mutation score exactly (59.68 %, identical per-file counts) in 3 min 40 s.
  - The Pages deploy was not executed, because it only runs from `main`.

## Interpretation and limits

The measured gate-scope branch percentage fell because newly exercised modules exposed many more branches, but the number of covered branches rose from 48 to 215. The counts and denominators are more informative than the percentages alone. Coverage records execution, not the strength of assertions; the [defect log](./defects.md) gives separate evidence of faults actually detected. SQL tests use Drizzle with a mocked execution adapter, so they check query shape and scopes, not live DB execution, cascading deletes, or production integrations. The frontend count only represents the chosen pure logic and HTTP wrapper; it is not a frontend coverage estimate.
