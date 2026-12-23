import { describe, expect, it } from "vitest";
import { assign } from "../lib/assign";
import type { Agent, QueueRequest, Skill } from "../lib/types";

const agent = (id: string, skills: Skill[], capacity: number): Agent => ({
  id,
  name: id,
  skills,
  capacity,
});

const request = (id: string, extra: Partial<QueueRequest> = {}): QueueRequest => ({
  id,
  title: "Test request",
  priority: 2,
  skill: "api",
  effortPoints: 1,
  createdAt: "2026-11-10T09:00:00.000Z",
  assignedAgentId: null,
  unassignedReason: null,
  ...extra,
});

describe("assignment rules", () => {
  it("records a skill mismatch", () => {
    const [result] = assign([agent("A1", ["ui"], 5)], [request("R1")]);
    expect(result).toMatchObject({ assignedAgentId: null, unassignedReason: "no_matching_skill" });
  });

  it("records insufficient capacity", () => {
    const [result] = assign([agent("A1", ["api"], 2)], [request("R1", { effortPoints: 3 })]);
    expect(result).toMatchObject({ assignedAgentId: null, unassignedReason: "no_capacity" });
  });

  it("allows effort that exactly fills the capacity", () => {
    const [result] = assign([agent("A1", ["api"], 3)], [request("R1", { effortPoints: 3 })]);
    expect(result.assignedAgentId).toBe("A1");
  });

  it("counts existing assignments against capacity", () => {
    const results = assign(
      [agent("A1", ["api"], 3)],
      [request("R1", { assignedAgentId: "A1", effortPoints: 3 }), request("R2")],
    );
    expect(results).toHaveLength(1);
    expect(results[0].unassignedReason).toBe("no_capacity");
  });

  it("chooses the agent with the most capacity remaining", () => {
    const [result] = assign([agent("A1", ["api"], 3), agent("A2", ["api"], 5)], [request("R1")]);
    expect(result.assignedAgentId).toBe("A2");
  });

  it("breaks agent ties by the lowest ID", () => {
    const [result] = assign([agent("A2", ["api"], 3), agent("A1", ["api"], 3)], [request("R1")]);
    expect(result.assignedAgentId).toBe("A1");
  });

  it("processes by priority, then createdAt, then ID", () => {
    const later = "2026-11-10T10:00:00.000Z";
    const results = assign(
      [agent("A1", ["api"], 10)],
      [
        request("R4", { priority: 3 }),
        request("R3", { createdAt: later }),
        request("R2"),
        request("R1"),
        request("R5", { priority: 1, createdAt: later }),
      ],
    );
    expect(results.map((r) => r.id)).toEqual(["R5", "R1", "R2", "R3", "R4"]);
  });

  it("changes nothing on a second run", () => {
    const agents = [agent("A1", ["api"], 2)];
    const first = assign(agents, [request("R1", { effortPoints: 2 }), request("R2")]);
    const second = assign(agents, first);
    expect(second).toEqual([first[1]]);
    expect(first[0].assignedAgentId).toBe("A1");
  });
});
