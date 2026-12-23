import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import seed from "../data/seed.json";
import { assign } from "./assign";
import type { Agent, AssignmentSummary, NewRequest, QueueRequest } from "./types";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS agents (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    skills TEXT NOT NULL,
    capacity INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS requests (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    priority INTEGER NOT NULL CHECK (priority IN (1, 2, 3)),
    skill TEXT NOT NULL CHECK (skill IN ('api', 'ui', 'data', 'security')),
    effortPoints INTEGER NOT NULL CHECK (effortPoints BETWEEN 1 AND 5),
    createdAt TEXT NOT NULL,
    assignedAgentId TEXT REFERENCES agents(id),
    unassignedReason TEXT CHECK (unassignedReason IN ('no_matching_skill', 'no_capacity'))
  );
`;

/** Runs fn in a write transaction, so a failure leaves no partial changes. */
function transaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function openDb(path: string): DatabaseSync {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(SCHEMA);

  // Seed only on first run, when there are no agents yet.
  transaction(db, () => {
    if (db.prepare("SELECT 1 FROM agents LIMIT 1").get()) return;
    const addAgent = db.prepare("INSERT INTO agents VALUES (?, ?, ?, ?)");
    for (const a of seed.agents) {
      addAgent.run(a.id, a.name, JSON.stringify(a.skills), a.capacity);
    }
    const addRequest = db.prepare(
      `INSERT INTO requests (id, title, priority, skill, effortPoints, createdAt)
       VALUES (?, ?, ?, ?, ?, ?)`,
    );
    for (const r of seed.requests) {
      addRequest.run(r.id, r.title, r.priority, r.skill, r.effortPoints, r.createdAt);
    }
  });
  return db;
}

let shared: DatabaseSync | undefined;

export function getDb(): DatabaseSync {
  shared ??= openDb(process.env.QUEUE_DB ?? join(process.cwd(), "data", "queue.db"));
  return shared;
}

export function listAgents(db: DatabaseSync): Agent[] {
  return db
    .prepare("SELECT * FROM agents ORDER BY id")
    .all()
    .map((row) => ({ ...row, skills: JSON.parse(row.skills as string) }) as unknown as Agent);
}

export function listRequests(db: DatabaseSync): QueueRequest[] {
  return db
    .prepare("SELECT * FROM requests ORDER BY priority, createdAt, id")
    .all()
    .map((row) => ({ ...row }) as unknown as QueueRequest);
}

export function createRequest(db: DatabaseSync, input: NewRequest): QueueRequest {
  return transaction(db, () => {
    const { last } = db
      .prepare("SELECT MAX(CAST(SUBSTR(id, 2) AS INTEGER)) AS last FROM requests")
      .get() as { last: number | null };
    const request: QueueRequest = {
      ...input,
      id: `R${(last ?? 100) + 1}`,
      createdAt: new Date().toISOString(),
      assignedAgentId: null,
      unassignedReason: null,
    };
    db.prepare(
      `INSERT INTO requests (id, title, priority, skill, effortPoints, createdAt)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      request.id,
      request.title,
      request.priority,
      request.skill,
      request.effortPoints,
      request.createdAt,
    );
    return request;
  });
}

export function runAssignment(db: DatabaseSync): AssignmentSummary {
  return transaction(db, () => {
    const results = assign(listAgents(db), listRequests(db));
    const save = db.prepare(
      "UPDATE requests SET assignedAgentId = ?, unassignedReason = ? WHERE id = ?",
    );
    for (const r of results) save.run(r.assignedAgentId, r.unassignedReason, r.id);

    const unassigned = results
      .filter((r) => r.assignedAgentId === null)
      .map((r) => ({ id: r.id, reason: r.unassignedReason! }));
    return {
      assignedCount: results.length - unassigned.length,
      unassignedIds: unassigned.map((u) => u.id),
      unassigned,
    };
  });
}
