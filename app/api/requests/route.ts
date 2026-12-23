import { createRequest, getDb, listRequests } from "../../../lib/db";
import { handle } from "../../../lib/http";
import { validateNewRequest } from "../../../lib/validate";

export const dynamic = "force-dynamic";

export function GET() {
  return handle(() => Response.json(listRequests(getDb())));
}

export function POST(request: Request) {
  return handle(async () => {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Body must be valid JSON." }, { status: 400 });
    }
    const result = validateNewRequest(body);
    if (!result.ok) {
      return Response.json(
        { error: "Validation failed.", fields: result.errors },
        { status: 400 },
      );
    }
    return Response.json(createRequest(getDb(), result.value), { status: 201 });
  });
}
