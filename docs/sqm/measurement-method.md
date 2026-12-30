# Measurement method

This document describes how every number in [baseline-metrics](./baseline-metrics.md), [after-metrics](./after-metrics.md) and [mutation-testing](./mutation-testing.md) was produced. The same method was used before and after so that the two sides can be compared.

## Environment and procedure

| Item | Value |
|---|---|
| Machine | Windows, local developer machine (single run per measurement) |
| Runtime | Node.js 22.22.0 (portable distribution, same for both measurements), npm 10.9.4 |
| Baseline source | Git tag `sqm-baseline` = `fe17590` (unchanged `main`) |
| After source | Branch `SQM-Paper-Implementation` |
| Install | `npm ci` in `Backend` (lockfile-exact, no `--force`) |
| Coverage command | `npm run test:coverage` (= `vitest run --coverage`) |
| Mutation command | `npm run test:mutation` (= `stryker run`) |

For the baseline, the only change was adding the coverage harness: `@vitest/coverage-v8` and the `coverage` block in `vitest.config.mts`. Production code and tests were untouched. Results were captured from `coverage/coverage-summary.json` and the console output immediately, before any test was edited.

## Line, branch, function and statement coverage

- **Tool:**
  - Vitest 3.0.8, the version already in the baseline lockfile, used as the test runner.
  - `@vitest/coverage-v8` 3.0.8 for coverage. Its version must equal Vitest's, so both are pinned exactly.
- **How it measures:** Vitest uses V8's built-in, engine-level coverage (the JavaScript engine counts executed byte ranges). No code is instrumented. The ranges are mapped back to the TypeScript source through source maps and converted to the Istanbul format (`v8-to-istanbul`). The reporters are `text` (console), `json-summary` (machine-readable numbers) and `html` (browsable per line).
- **Metric definitions (as reported by Istanbul):**
  - **Statements / lines:** the share of executable statements or source lines executed at least once. With the V8 provider, both are derived from the same byte ranges, which is why statement % equals line % in every table.
  - **Branches:** the share of branch outcomes that were executed. Each `if`/`else` path, both sides of `? :`, `&&`/`||`/`??` short-circuits, and `switch` cases are counted separately. An `if` without `else` still has two outcomes: taken and not taken.
  - **Functions:** the share of declared functions (including arrow functions) that were called at least once.
- **Measured scope:** `src/{services,controllers,validation,middleware,utils}/**/*.ts`. This is the code containing behavior. Entry points, route wiring, DB setup and scripts are excluded.
- **Gate scope:** `src/{services,validation}/**/*.ts`, with a minimum of 80 % lines and 70 % branches.
  - Vitest evaluates this as one threshold group summed over all files in the glob, not per file.
  - If the group is below a threshold, Vitest exits with code 1, which fails the CI step.
- **Aggregate rows:** the "Services + validation (gate scope)" rows sum the raw `covered` and `total` counts of the matching files in `coverage-summary.json`. They do not average percentages. The following snippet (run from `Backend`) reproduces the published values 469/1642 and 1443/1644 lines exactly:

  ```js
  const s = require('./coverage/coverage-summary.json'), t = {};
  for (const [file, v] of Object.entries(s)) {
    if (!/[\\/]src[\\/](services|validation)[\\/]/.test(file)) continue;
    for (const k of ['lines', 'branches', 'functions']) {
      t[k] ??= [0, 0]; t[k][0] += v[k].covered; t[k][1] += v[k].total;
    }
  }
  for (const k in t) console.log(k, t[k].join('/'), (100 * t[k][0] / t[k][1]).toFixed(2) + '%');
  ```
- **Known artefacts of V8 coverage, and why the raw counts are given:**
  1. A module that is never loaded can have an empty branch or function denominator, which Istanbul reports as 100 %. For example, the baseline `cardService.ts` showed 0 % lines but "100 %" branches.
  2. Loading a module executes its top-level code, such as Zod schema construction. That counts as line coverage even if no input is ever validated.
  3. Branch % can *fall* while more branches are tested, because newly loaded files add many branches to the denominator. In the gate scope, covered branches went from 48/60 to 215/291.

## Test counts and timings

- **Counts:** the numbers of passing tests and test files come from Vitest's summary line (`Test Files … passed`, `Tests … passed`).
- **Tautological tests:** the "tautological or placeholder" count comes from manually classifying every test in the [test audit](./test-audit.md).
- **Timings:**
  - The *wall time* is Vitest's `Duration`.
  - The *test time* is the `tests` value inside that line.
  - Each is from a single local run, so they are indicative only, not benchmarks.
- **Frontend:** Vitest 3.2.7, `npm run test:once` in `Frontend`. Only test counts are reported. No frontend coverage was measured, so no frontend coverage claim is made.

## Mutation score

- **Tool:** StrykerJS 10.3.0 with the Vitest runner, using the same Vitest config. The scope is `src/services/**/*.ts`.
- **How it works:**
  - Stryker makes one small syntactic change (a *mutant*) at a time, for example `&&` → `||`, `if (x)` → `if (false)`, or `'text'` → `''`.
  - It then runs only the tests that cover that location.
  - A mutant is *killed* if a test fails, and *survives* if all of them pass.
- **Formulas:**
  - Mutation score = (killed + timeout) / (killed + timeout + survived + no coverage).
  - Covered score = (killed + timeout) / (killed + timeout + survived).
  - Compile/runtime *errors* are excluded from both.
- **Baseline run:** the baseline tests were run in a detached `git worktree` of `sqm-baseline`, with only the Stryker packages and configuration copied in. Details and results are in [mutation-testing](./mutation-testing.md).

## Defects

- Defects counted in the [defect log](./defects.md) are only those first shown by a failing test.
- Each was confirmed as *red* by running the new test against the unchanged code, and as *green* after the fix in the same commit.

## CI evidence

- The hosted workflow runs (GitHub Actions on `ubuntu-latest`, Node 22) use the same `npm ci` and `npm run …` commands.
- Their coverage and mutation reports are kept as the `backend-coverage` and `backend-mutation-report` artifacts.
- Small differences from the local numbers can come from the different operating system. The thresholds, however, are checked identically.
