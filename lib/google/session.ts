import "server-only";
import { cookies } from "next/headers";
import { db, check } from "@/lib/db";
import { hash, token } from "@/lib/crypto";
import type { User } from "@/lib/types";
export const SESSION_COOKIE = "mi_session_v2";
export async function getSession(): Promise<User | null> {
  const raw = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const row = check(
    await db()
      .from("mi_sessions")
      .select("email,name")
      .eq("token_hash", hash(raw))
      .gt("expires_at", new Date().toISOString())
      .maybeSingle(),
  );
  return row;
}
export async function createSession(user: User) {
  const raw = token();
  check(
    await db()
      .from("mi_sessions")
      .insert({
        token_hash: hash(raw),
        email: user.email,
        name: user.name,
        expires_at: new Date(Date.now() + 7 * 86400000).toISOString(),
      }),
  );
  return raw;
}
export async function deleteSession() {
  const c = await cookies(),
    raw = c.get(SESSION_COOKIE)?.value;
  if (raw)
    check(await db().from("mi_sessions").delete().eq("token_hash", hash(raw)));
  c.delete(SESSION_COOKIE);
}
