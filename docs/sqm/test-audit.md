# SQM baseline test-quality audit

The unit of classification is the file at `sqm-baseline`. **Meaningful** tests run the real unit and check an observable contract; **weak** tests exercise production behavior but leave important outcomes unchecked; **tautological** tests assert what their own mock was programmed to return; **placeholder** tests exercise no useful product behavior.

| Backend test file | Cases | Classification | Reason |
|---|---:|---|---|
| `analyticsService.test.ts` | 2 | Placeholder | Checks export types and fields of a literal; invokes no analytics behavior. |
| `authControler.test.ts` | 12 | Meaningful | Exercises real controllers and checks response/cookie/authentication behavior; mocks service and validation boundaries. |
| `authMiddleware.test.ts` | 5 | Meaningful | Exercises the real middleware for missing/invalid credentials, failed lookup and user attachment. |
| `authService.test.ts` | 22 | Meaningful | Exercises real account logic and rejection paths with DB and external primitives mocked; cannot attest to DB or token interoperability. |
| `cardController.test.ts` | 1 | Weak | Checks the happy-path list response and pagination, not write paths or errors. |
| `cardService.test.ts` | 2 | Tautological | Replaces the card service and checks the replacement's return values. |
| `demo.test.ts` | 3 | Placeholder | Checks arithmetic, a fabricated async value and literal objects. |
| `folderController.test.ts` | 2 | Weak | Checks list pagination and forwards one generic error; no ownership, create, update or delete outcomes. |
| `folderService.test.ts` | 2 | Tautological | Replaces the folder service and checks the replacement's return values. |
| `index.test.ts` | 1 | Placeholder | Asserts `true`; no application code executes. |

39/52 cases target authentication. 10/52 are in tautological or placeholder files. `vitest.setup.ts` sets a fixture environment variable and is not a test suite. No frontend tests exist at the baseline.
