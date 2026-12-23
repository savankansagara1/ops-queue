import { getDb, runAssignment } from "../../../lib/db";
import { handle } from "../../../lib/http";

export const dynamic = "force-dynamic";

export function POST(request: Request) {
  return handle(async () => {
    const body = (await request.text()).trim();
    if (body !== "" && body !== "{}") {
      return Response.json({ error: "This endpoint takes no input." }, { status: 400 });
    }
    return Response.json(runAssignment(getDb()));
  });
}
