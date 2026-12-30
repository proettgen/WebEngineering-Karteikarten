# SQM Hausarbeit – Implementation Plan (Scope for a 1.0)

> Handoff document for the next AI / contributor. **Read fully before changing code.**
> Context: DHBW "Softwarequalität" Hausarbeit (2000–3500 words). Grading rewards
> *analysis, evaluation, critique and justified optimisation* – not feature count.
> Implementation exists only to produce **measurable before/after evidence**.

## Chosen focus (do NOT widen it)

**Test quality + automated quality assurance (CI pipeline & quality gates)**,
framed with PDCA and ISO/IEC 25010 (Maintainability → Testability; Functional Suitability → Correctness).

Everything outside this focus (security hardening, performance, monitoring, a11y, refactoring)
is explicitly **out of scope** – at most mentioned in the paper as "further work".

## Verified baseline (Ist-Zustand, checked 2026-12-30)

| Area | Finding | Evidence |
|---|---|---|
| Test count | 52 backend test cases (static count of `it(`/`test(`), **0 frontend tests** | `Backend/tests/*`, no `*.test.*` in `Frontend/` |
| Test distribution | 39 of 52 tests (75 %) are auth: `authService` 22, `authControler` 12, `authMiddleware` 5. Core domain: `cardService` 2, `cardController` 1, `folderService` 2, `folderController` 2, `analyticsService` 2. Placeholders: `demo` 3, `index` 1 | test files |
| **Tautological tests** | `cardService.test.ts` and `folderService.test.ts` `vi.mock` **the module under test itself** and then assert the mock's return value → they can never fail, test zero production code | `Backend/tests/cardService.test.ts:13`, `Backend/tests/folderService.test.ts:13` |
| Placeholder tests | `demo.test.ts` (`2+2===4`), `index.test.ts` (`expect(true)`, `// TODO`), `analyticsService.test.ts` only checks exports exist | test files |
| Coverage | Not measured at all (no `@vitest/coverage-*`, no config) | `Backend/vitest.config.mts` |
| CI backend | Lint + typecheck + `vitest run` + build on push/PR → good base, but **no coverage, no thresholds, no gate** | `.github/workflows/build-backend.yml` |
| CI frontend | Only `npm run build`; **no lint, no tests**, no PR trigger; publish workflow deploys without any test | `.github/workflows/build-frontend.yml`, `publish-frontend.yml` |
| Reproducibility | Many deps pinned to `"latest"` (vitest, eslint, typescript, express…) and CI uses `npm ci --force` | `Backend/package.json` |
| Process | No branch protection / required checks documented, no defined quality goals | – |

**Core argument for the paper:** the project *looks* tested and has a green CI ("Scheinsicherheit"),
but the green status carries almost no information about the core domain. This is a textbook
case for "coverage/test count ≠ quality" (lecture 3) and for missing quality gates (lecture 4).

## Rules for the implementer

Implementation evidence and decisions: [SQM implementation log](./docs/sqm/implementation-log.md).

1. **Measure before changing.** Step P0-1/P0-2 must be done and the numbers saved before any test is touched.
2. Keep app behaviour unchanged. Only add/replace tests, config and CI. If a test reveals a real bug, **document it** (defect log, see P1-5) – fix only if trivial, and note it.
3. Pin versions you add (no `latest`).
4. Keep commits small and meaningful – the git history is evidence for the paper.
5. No DB required for unit tests: mock `../src/db` / drizzle, **never the module under test**.

---

## P0 – Required (minimum for a strong paper)

- [x] **P0-1 Freeze baseline.** Create git tag `sqm-baseline` on current `main` (tag `v1.0` already exists = original submission; keep it).
- [x] **P0-2 Measure baseline.** Install `@vitest/coverage-v8` (pinned, matching vitest version), add `test:coverage` script, run on the baseline state. Record statement/branch/function/line coverage **per file** (especially `src/services/*`, `src/controllers/*`, `src/validation/*`) into `docs/sqm/baseline-metrics.md`. Also record: test count, test runtime, CI steps present.
- [x] **P0-3 Test-quality audit.** In `docs/sqm/test-audit.md` classify every existing test file: *meaningful / weak / tautological / placeholder*, with one-line reason. (Raw material for the "Analyse" chapter.)
- [x] **P0-4 Define quality goals (Qualitätsziele).** In `docs/sqm/quality-goals.md`, derive from ISO 25010, with justification. Suggested:
  - 100 % tests green (blocking)
  - Backend line coverage ≥ 80 %, branch ≥ 70 % for `src/services` + `src/validation` (blocking via thresholds)
  - 0 tautological/placeholder tests
  - 0 lint errors, typecheck clean (blocking)
  - Every core use case (register/login, CRUD folder, CRUD card, learning-level update, analytics) has ≥ 1 positive and ≥ 1 negative test
- [x] **P0-5 Remove/replace worthless tests.** Delete `demo.test.ts`, `index.test.ts`; rewrite `cardService.test.ts` and `folderService.test.ts` to test the **real** service with mocked DB layer.
- [x] **P0-6 Add meaningful backend tests for the core domain** (priority order = risk):
  1. `cardService` – CRUD, user isolation (user A cannot read/update/delete user B's card), learning-level update rules, pagination/filter by folder/tags.
  2. `folderService` – CRUD, ownership verification (`verifyFolderOwnership`), nested/parent handling, delete behaviour of contained cards.
  3. `validation/*` (zod schemas, `pagination.ts`) – boundary values (limit 0/max/over max, negative offset, missing fields, wrong types). Cheap, high value, good for branch coverage.
  4. Controllers (`cardController`, `folderController`, `analyticsController`) – status codes and error paths (404, 403, 400 → `next(AppError)`).
  5. `errorHandler` / `AppError` – correct mapping to HTTP responses.
  6. `analyticsService` – actual computations, not just exports.
- [x] **P0-7 Coverage thresholds in `vitest.config.mts`** (`coverage.thresholds`) matching P0-4, so `vitest run --coverage` fails below target.

## P1 – Recommended (turns "gut" into "sehr gut": real quality gate + evidence)

- [x] **P1-1 Harden backend CI:** run `test:coverage` instead of `test:once`; upload coverage report as artifact; remove `--force` from `npm ci` if possible (document if not).
- [x] **P1-2 Frontend CI:** add `lint` step and PR trigger to `build-frontend.yml`; make `publish-frontend.yml` depend on a successful build/test job (no deploy without green checks).
- [x] **P1-3 A few frontend unit tests** (Vitest + Testing Library or plain Vitest) for pure logic only: `Frontend/src/hooks/useLearningMode.ts` (card selection / evaluation logic) and `Frontend/src/services/httpClient.ts` (error handling). Keep it small – goal is "frontend is no longer 0 %", not full coverage.
- [x] **P1-4 Branch protection on `main`:** required status checks (backend + frontend CI), no direct push. Screenshot settings for the paper.
- [x] **P1-5 Defect log:** `docs/sqm/defects.md` – every bug found by new tests (ID, description, severity, found-by test, status). This is the strongest evidence that the measures *work*.
- [x] **P1-6 After-measurement:** `docs/sqm/after-metrics.md` with the same metrics as P0-2 + comparison table + note on limitations (coverage ≠ fault detection).

## P2 – Optional (only if time remains; a short paragraph in the paper)

- [x] **P2-1 Mutation testing** with Stryker (`@stryker-mutator/vitest-runner`) on `src/services` only → mutation score before/after. Very strong argument against "coverage illusion", but time-consuming.

## Explicitly NOT in scope

Security hardening (rate limiting, helmet, CSRF), performance/load tests, monitoring/logging,
accessibility, architecture refactoring, new features, Docker/K8s, E2E tests (Playwright etc.),
Dependabot / dependency automation, static analysis tooling (SonarCloud, stricter ESLint rules).
Mention as further work only.

## Deliverables checklist for the paper (map to grading criteria)

| Paper chapter | Evidence from this plan |
|---|---|
| Betrachtung (overview) | baseline table above, CI workflows, P0-2 |
| Analyse (critical point) | P0-3 test audit – tautological tests, domain gap, no gate |
| Bewertung (vs. established methods) | test pyramid, ISO 25010, coverage criteria, CI/quality gate theory, PDCA |
| Optimierung | P0-4..P0-7, P1-1..P1-4 |
| Wirkung / Umsetzung | P1-5 defect log, P1-6 before/after comparison, limitations |

Suggested title: *Analyse und Optimierung der Testqualität und automatisierten Qualitätssicherung einer webbasierten Karteikartenanwendung*
