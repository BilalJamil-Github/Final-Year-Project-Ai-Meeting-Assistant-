import { db, check } from "@/lib/db";
import { runJob } from "@/lib/pipeline";
import { syncGoogle } from "@/lib/google/sync";
export const maxDuration = 300;
export async function GET(req: Request) {
  if (
    !process.env.CRON_SECRET ||
    req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`
  )
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const accounts = check(await db().from("mi_meet_sync").select("email").eq("enabled", true).order("checked_at", { ascending: true, nullsFirst: true }).limit(2));
    for (const account of accounts) {
      try { await syncGoogle(account.email); } catch { /* Saved in sync status; other users and jobs continue. */ }
    }
    const now = new Date().toISOString();
    const pending = check(
      await db()
        .from("mi_jobs")
        .select("id")
        .eq("state", "pending")
        .lte("run_after", now)
        .limit(2),
    );
    const stale = check(
      await db()
        .from("mi_jobs")
        .select("id")
        .eq("state", "running")
        .lt("locked_at", new Date(Date.now() - 300000).toISOString())
        .limit(1),
    );
    for (const j of [...pending, ...stale]) await runJob(j.id);
    return Response.json({ checked: pending.length + stale.length });
  } catch {
    return Response.json({ error: "Worker failed" }, { status: 500 });
  }
}
