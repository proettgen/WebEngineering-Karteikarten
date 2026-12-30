# SQM baseline measurement (2026-12-30)

- Source: `sqm-baseline` (`fe1759044ab4fe40e5e8b53b1eaed6e37fb747a2`, local `main`). The measurement adds only the coverage harness, not changes to production code or tests.
- Environment: Windows, Node 22.22.0, npm 10.9.4, Vitest/V8 provider 3.0.8 (the Vitest version already present in the baseline lockfile).
- From `Backend`: `npm ci`, then `npm run test:coverage`. Both commands succeeded without `--force`. The tooling, metric definitions and aggregation are described in the [measurement method](./measurement-method.md).
- 52/52 backend tests passed across 10 files. Vitest wall time: 1.01 s; reported test execution time: 53 ms. This is a single local run, not a performance benchmark.
- Frontend: no test runner or tests configured.
- Baseline CI: backend install (`--force`), lint, typecheck, test without coverage, build, build upload; frontend build workflow installed (`--force`) and built, with no PR trigger; frontend publish installed, built, configured Pages, uploaded and deployed without lint/test.

Coverage from `coverage-summary.json`. Scope: backend services, controllers, validation, middleware and utilities; entry points, infrastructure and route wiring are outside this measurement.

| File | Statements % | Branches % | Functions % | Lines % |
|---|---:|---:|---:|---:|
| All measured files | 29.76 | 75.24 | 46.42 | 29.76 |
| Services + validation (gate scope) | 28.56 | 80.00 | 37.50 | 28.56 |
| src/controllers/analyticsController.ts | 0 | 100 | 100 | 0 |
| src/controllers/authController.ts | 87.83 | 60 | 100 | 87.83 |
| src/controllers/cardController.ts | 21.31 | 33.33 | 11.11 | 21.31 |
| src/controllers/folderController.ts | 21.05 | 100 | 12.50 | 21.05 |
| src/middleware/authMiddleware.ts | 92.10 | 80 | 100 | 92.10 |
| src/middleware/validateBody.ts | 0 | 100 | 100 | 0 |
| src/services/analyticsService.ts | 4.74 | 100 | 0 | 4.74 |
| src/services/authService.ts | 91.63 | 80.70 | 100 | 91.63 |
| src/services/cardService.ts | 0 | 100 | 100 | 0 |
| src/services/folderService.ts | 0 | 100 | 100 | 0 |
| src/utils/AppError.ts | 100 | 66.66 | 100 | 100 |
| src/utils/errorHandler.ts | 0 | 100 | 100 | 0 |
| src/validation/analyticsValidation.ts | 0 | 0 | 0 | 0 |
| src/validation/authValidation.ts | 100 | 100 | 100 | 100 |
| src/validation/cardValidation.ts | 92.77 | 100 | 0 | 92.77 |
| src/validation/common.ts | 100 | 100 | 100 | 100 |
| src/validation/folderValidation.ts | 100 | 100 | 100 | 100 |
| src/validation/pagination.ts | 100 | 100 | 0 | 100 |

The gate-scope numerators/denominators are 469/1,642 statements and lines, 48/60 branches and 9/24 functions. V8 may report 100% for an empty branch or function denominator on an unloaded module. Loaded schemas also get line credit for construction without validating any inputs. Neither is evidence of behavior being tested.
