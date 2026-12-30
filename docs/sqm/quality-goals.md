# SQM quality goals

ISO/IEC 25010 provides the quality dimensions, not the numerical cutoffs. The thresholds below are project acceptance criteria, not requirements of the standard.

| Quality dimension | Acceptance criterion | Evidence / enforcement |
|---|---|---|
| Functional suitability — correctness | All backend and frontend tests pass. | Required CI test steps. |
| Functional suitability — correctness | At least one successful and one rejected/absent-result path for registration, login, folder CRUD, card CRUD, learning-level updates and analytics. | Test audit and named behavior cases. |
| Maintainability — testability | At least 80% line and 70% branch coverage, aggregated across backend `src/services` and `src/validation`. | Vitest path-group thresholds, enforced in CI. Controllers, middleware and utilities remain visible in reports but do not count toward the gate. |
| Maintainability — testability | Zero placeholder or self-mocked suites. | Review tests for observable assertions and mocks at dependency boundaries. |
| Maintainability | Zero lint errors and a clean typecheck/build. | Backend lint, typecheck and build; frontend lint and Next.js build in CI. |

Line coverage makes unexecuted core code visible; branch coverage adds a check on decisions, but neither proves meaningful assertions. The primary evidence is whether tests detect deviations from business contracts. In PDCA terms: baseline/audit (Plan), tests/CI (Do), gate and before/after comparison (Check), then review defects and revisit thresholds as risks change (Act).
