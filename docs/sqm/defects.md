# SQM defect log (2026-12-30)

Severity describes the user-facing impact, not a formal security rating. Each defect below produced a failed assertion before its fix and passed afterward.

| ID | Severity | Observation | Found by | Status |
|---|---|---|---|---|
| SQM-D01 | Medium | Card tag filtering generated `&& ($1, $2)`-shaped SQL, a row rather than the text array required by the overlap operator. Both list and count used it. | `cardService.test.ts`: matching folder/title/tag predicates for owned and legacy pagination and count | Fixed: bind each tag in an explicitly typed `ARRAY[...]::text[]` in both paths. Verified generated SQL and bindings, not execution against PostgreSQL. |
| SQM-D02 | Medium | Unexpected exceptions were wrapped as operational errors, so the HTTP 500 response returned the original internal message instead of the generic one. | `errorHandler.test.ts`: unexpected error is logged and a generic 500 is returned | Fixed: only operational `AppError` instances use the detailed response path. |
| SQM-D03 | Low | The frontend tried to read an error response body twice; its intended JSON formatting could never take effect with a real `Response`. | `httpClient.test.ts`: formatted JSON error details and plain text fallback | Fixed: parse the text already read, preserving the plain text fallback. |
