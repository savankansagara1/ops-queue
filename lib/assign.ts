import type { Agent, QueueRequest } from "./types";

const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Capacity left for each agent, counting every request already assigned to them. */
export function remainingCapacity(agents: Agent[], requests: QueueRequest[]): Map<string, number> {
  const remaining = new Map(agents.map((a) => [a.id, a.capacity]));
  for (const r of requests) {
    const left = r.assignedAgentId === null ? undefined : remaining.get(r.assignedAgentId);
    if (left !== undefined) remaining.set(r.assignedAgentId!, left - r.effortPoints);
  }
  return remaining;
}

/**
 * Pure and deterministic. Returns new copies of the requests that were
 * unassigned, in the order processed. Existing assignments are never touched.
 */
export function assign(agents: Agent[], requests: QueueRequest[]): QueueRequest[] {
  const remaining = remainingCapacity(agents, requests);

  const pending = requests
    .filter((r) => r.assignedAgentId === null)
    .sort(
      (a, b) =>
        a.priority - b.priority ||
        compareText(a.createdAt, b.createdAt) ||
        compareText(a.id, b.id),
    );

  return pending.map((request) => {
    const skilled = agents.filter((a) => a.skills.includes(request.skill));
    const [best] = skilled
      .filter((a) => remaining.get(a.id)! >= request.effortPoints)
      // Effort is the same for every candidate, so most remaining now
      // also means most remaining after assignment.
      .sort((a, b) => remaining.get(b.id)! - remaining.get(a.id)! || compareText(a.id, b.id));

    if (!best) {
      return {
        ...request,
        unassignedReason: skilled.length === 0 ? "no_matching_skill" : "no_capacity",
      };
    }
    remaining.set(best.id, remaining.get(best.id)! - request.effortPoints);
    return { ...request, assignedAgentId: best.id, unassignedReason: null };
  });
}
