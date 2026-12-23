import { remainingCapacity } from "../../../lib/assign";
import { getDb, listAgents, listRequests } from "../../../lib/db";
import { handle } from "../../../lib/http";

export const dynamic = "force-dynamic";

export function GET() {
  return handle(() => {
    const db = getDb();
    const agents = listAgents(db);
    const remaining = remainingCapacity(agents, listRequests(db));
    return Response.json(agents.map((a) => ({ ...a, remainingCapacity: remaining.get(a.id) })));
  });
}
