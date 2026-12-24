import "server-only";
import { getSession } from "./google/session";
import { db, check } from "./db";
import type { Role, User } from "./types";
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function requireUser() {
  const u = await getSession();
  if (!u) throw new HttpError(401, "Please sign in with Google.");
  return u;
}
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const expected = new URL(
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  ).origin;
  if (origin !== expected)
    throw new HttpError(403, "Request origin not allowed");
}
export async function projectAccess(
  id: string,
  user: User,
  roles: Role[] = ["pm", "developer", "client"],
) {
  const p = check(
    await db().from("mi_projects").select("*").eq("id", id).maybeSingle(),
  );
  if (!p) throw new HttpError(404, "Project not found");
  const org = check(
    await db()
      .from("mi_members")
      .select("role")
      .eq("org_id", p.org_id)
      .eq("email", user.email)
      .maybeSingle(),
  );
  const membership = check(
    await db()
      .from("mi_project_members")
      .select("role")
      .eq("project_id", id)
      .eq("email", user.email)
      .maybeSingle(),
  );
  const role: Role | undefined = org?.role === "pm" ? "pm" : membership?.role;
  if (!role || !roles.includes(role))
    throw new HttpError(403, "You do not have access to this project");
  return { ...p, role };
}
export async function orgPM(id: string, user: User) {
  const row = check(
    await db()
      .from("mi_members")
      .select("role")
      .eq("org_id", id)
      .eq("email", user.email)
      .maybeSingle(),
  );
  if (row?.role !== "pm")
    throw new HttpError(403, "Workspace manager access required");
}
export async function audit(projectId: string, email: string, action: string) {
  check(
    await db()
      .from("mi_audit")
      .insert({ project_id: projectId, email, action }),
  );
}
export function failure(e: unknown) {
  const message = e instanceof Error ? e.message : "Unexpected server error";
  return Response.json(
    { error: message },
    { status: e instanceof HttpError ? e.status : 400 },
  );
}
