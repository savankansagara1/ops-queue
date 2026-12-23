import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createRequest, listRequests, openDb, runAssignment } from "../lib/db";

let dir: string;
let path: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "ops-queue-"));
  path = join(dir, "test.db");
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("persistence with the seed data", () => {
  it("produces the expected assignments", () => {
    const db = openDb(path);
    const summary = runAssignment(db);
    const state = Object.fromEntries(
      listRequests(db).map((r) => [r.id, r.assignedAgentId ?? r.unassignedReason]),
    );
    db.close();

    expect(summary.assignedCount).toBe(6);
    expect(summary.unassignedIds).toEqual(["R105", "R106", "R108"]);
    expect(state).toEqual({
      R101: "A2",
      R102: "A1",
      R103: "A3",
      R104: "A2",
      R105: "no_matching_skill",
      R106: "no_capacity",
      R107: "A1",
      R108: "no_capacity",
      R109: "A2",
    });
  });

  it("keeps state after reopening, without seeding twice", () => {
    let db = openDb(path);
    const added = createRequest(db, {
      title: "New request",
      priority: 3,
      skill: "ui",
      effortPoints: 1,
    });
    runAssignment(db);
    const before = listRequests(db);
    db.close();

    db = openDb(path);
    expect(added.id).toBe("R110");
    expect(listRequests(db)).toEqual(before);
    expect(before).toHaveLength(10);

    const again = runAssignment(db);
    expect(again.assignedCount).toBe(0);
    expect(listRequests(db)).toEqual(before);
    db.close();
  });
});
