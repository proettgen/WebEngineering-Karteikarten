# P2-1 Mutation testing (backend services)

## Method

- Tool: StrykerJS 10.3.0 (`@stryker-mutator/core`, `@stryker-mutator/vitest-runner`), pinned exactly in `Backend/package.json` and run with the same Vitest 3.0.8 configuration as the coverage gate ([stryker.config.json](../../Backend/stryker.config.json)).
- Scope: `src/services/**/*.ts`, as in the plan. Controllers, validation schemas and middleware are not mutated.
- Command (from `Backend`): `npm run test:mutation`. Reports are written to `Backend/reports/mutation/` (HTML and JSON). Both are git-ignored and uploaded as a CI artifact.
- `coverageAnalysis: "perTest"`: Stryker runs only the tests that execute a mutant. A mutant that no test executes is counted as **no coverage**.
- Score formulas, as reported by Stryker:
  - *Mutation score* = (killed + timeout) / (all valid mutants). Here, all valid mutants = killed + timeout + survived + no coverage.
  - *Covered score* = (killed + timeout) / (killed + timeout + survived). This only considers mutants that at least one test reaches.
  - Errors (mutants that fail to compile or load) are excluded from both scores.
- **Baseline:** a detached worktree at `sqm-baseline` (fe17590), with the unchanged baseline tests and Vitest config. Only `package.json`, `package-lock.json` and `stryker.config.json` were copied from this branch so that the same tool versions run. The production code is the baseline code.
- **After:** branch `SQM-Paper-Implementation` at the P1 state (97 tests).
- Environment: Windows, Node 22.22.0, concurrency 4. Runtime: 26 s for the baseline and 1 min 43 s after.

## Results

| File | Baseline score | After score | After covered score | Killed | Survived | No coverage | Errors |
|---|---:|---:|---:|---:|---:|---:|---:|
| **All services** | **10.39 %** | **59.68 %** | 73.31 % | 552 | 201 | 172 | 2 |
| analyticsService.ts | 0.00 % | 50.77 % | 64.38 % | 197 | 109 | 82 | 0 |
| authService.ts | 57.83 % | 57.83 % | 63.16 % | 96 | 56 | 14 | 2 |
| cardService.ts | 0.00 % | 72.68 % | 88.13 % | 141 | 19 | 34 | 0 |
| folderService.ts | 0.00 % | 66.67 % | 87.41 % | 118 | 17 | 42 | 0 |

- No timeouts occurred, so killed alone equals killed + timeout.
- The "Killed", "Survived", "No coverage" and "Errors" columns are the *after* counts.
- Baseline counts: 96 killed, 56 survived, 772 no coverage, 2 errors, out of 926 mutants.
- After counts: 927 mutants. The extra mutant comes from the corrected tag query in `cardService` (SQM-D01).

## Interpretation

1. **The baseline tests checked almost no service behavior.** The baseline card, folder and analytics service suites passed, but 0 of 758 mutants in those files were even executed. They were all "no coverage". This confirms the [test audit](./test-audit.md): those suites tested their own mocks, not the service.
2. **Coverage is not the same as fault detection (the "coverage illusion").**
   - `authService.ts` already had 91.6 % line and 80.7 % branch coverage at the baseline, yet only 57.8 % of its mutants are detected.
   - Its tests were not changed, so its score is identical before and after. It works as a control.
   - The new `analyticsService.ts` tests reach 69.6 % lines but only a 50.8 % mutation score.
   - The 80 % line gate is therefore a necessary condition, not proof of test quality.
3. **Most surviving mutants follow two patterns:**
   - **Removed or negated defensive guards.** Example: `if (!userId || typeof userId !== 'string')` → `if (false)` in `analyticsService`.

     The request schemas already reject these inputs before the service is called, so in the deployed system these mutants are effectively *equivalent mutants*. Killing them would require tests that bypass validation and assert duplicated checks. This was judged poor value.
   - **Changed error-message string literals** (52 of 201 survivors). Tests assert the status code and error type, not the user-facing text. This is intentional to avoid brittle tests.
   - **A smaller group is a real test gap rather than an equivalent mutant.** For example, `if (error instanceof AppError) throw error` → `if (true) throw error` in `folderService.updateUserFolder` survives because no test makes that function fail with a non-`AppError` database error. This is the same gap as the no-coverage `catch` blocks in point 4.
4. **Card and folder services have the highest covered scores (≥ 87 %).** These are the core ownership and learning-flow rules that P0-5 prioritised. Their 76 remaining no-coverage mutants are spread over almost all functions. Most of them are in the database-failure `catch` blocks: the `console.error` text, the generic 500 `AppError` message, and the block itself. Only one database-failure path per service is tested. Repeating that test for every function would raise the score without testing any additional rule.

No mutation threshold was added to the required gate. The run time is acceptable (under 2 minutes locally). However, the score depends on equivalent mutants that would have to be marked manually, so a fixed limit would be arbitrary. Instead, the optional workflow `Backend Mutation Testing` runs Stryker on pushes to the SQM branch (when services, tests or the Stryker config change) and on manual dispatch, and publishes the report as an artifact. Its first [hosted run](https://github.com/proettgen/WebEngineering-Karteikarten/actions/runs/52773681378) on Linux reproduced the local result exactly (59.68 %, identical per-file counts) in 3 min 40 s.
