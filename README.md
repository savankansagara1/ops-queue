# Ops Queue

A small request triage and assignment app: Next.js, TypeScript and SQLite (Node's built-in `node:sqlite`).

## Setup and run

Needs Node.js 22.13 or newer. Node may print a warning that SQLite is experimental.

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # tests
npm run typecheck
npm run build && npm start   # production mode
```

The database is created at `data/queue.db` and seeded from `data/seed.json` on first run.
To reset, stop the server and delete `data/queue.db`. Set `QUEUE_DB` to use another path.

## API

| Method | Route | Purpose | Responses |
|---|---|---|---|
| GET | `/api/agents` | Agents with remaining capacity | 200 |
| GET | `/api/requests` | Requests with assignment or unassigned reason | 200 |
| POST | `/api/requests` | Create a request: `title`, `priority`, `skill`, `effortPoints` | 201, 400 |
| POST | `/api/assignments` | Run assignment (no body) | 200, 400 |

Unexpected errors return 500 with a JSON `error` message.

## Design Notes

**Data model.** `agents(id, name, skills, capacity)` and `requests(id, title, priority, skill,
effortPoints, createdAt, assignedAgentId, unassignedReason)`. Skills are stored as a JSON array.
Remaining capacity is not stored; it is calculated from assigned requests, so it cannot drift.

**Algorithm.** Take unassigned requests, sorted by priority, `createdAt`, then ID. For each, keep
the agents with the skill and enough remaining capacity, and pick the one with the most left
(lowest ID on a tie). If none qualifies, record `no_matching_skill` or `no_capacity`. The rules are a
pure function (`lib/assign.ts`); `lib/db.ts` saves the result in one transaction.

**Assumptions.**
- A request added after a run shows "Not run yet" until the next run.
- Unassigned requests are re-evaluated on every run.
- New IDs continue the seed sequence (R110, R111, ...).
- Titles are trimmed before the length check. Unknown fields are rejected.
- Filters run in the browser, which is enough for a queue this small.
- `data/seed.json` was typed from the tables on page 3 of the brief.

**One improvement with more time.** Add API route tests and browser tests for the form and filters.

## Screenshots

![Queue after running assignment](docs/queue.png)

Narrow screen: [docs/queue-narrow.png](docs/queue-narrow.png)

## Incomplete items

No required feature is knowingly missing. There are no automated tests for the HTTP routes or the UI.

## Use of AI and time spent

This solution (code, tests and this README) was written by an AI assistant (Claude).
The brief says AI tools are not permitted; the candidate states that permission was given to use them.

Candidate's own time spent: _to be filled in_
