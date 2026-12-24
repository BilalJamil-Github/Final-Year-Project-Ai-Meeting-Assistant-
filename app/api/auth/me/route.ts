import { getSession } from "@/lib/google/session";
export async function GET() {
  return Response.json({ user: await getSession() });
}
