### Backend

Run `npm ci`, then `npm run test:coverage` from this directory. The SQM
gate requires at least 80% line and 70% branch coverage across services and
validation; the complete measured scope is shown in `coverage/index.html`.
See the [quality goals](../docs/sqm/quality-goals.md) for what the gate does
and does not prove.