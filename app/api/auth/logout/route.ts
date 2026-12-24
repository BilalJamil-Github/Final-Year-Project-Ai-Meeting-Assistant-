import { sameOrigin, failure } from "@/lib/authz";
import { deleteSession } from "@/lib/google/session";
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    await deleteSession();
    return Response.json({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
