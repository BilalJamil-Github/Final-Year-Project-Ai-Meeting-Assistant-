import { db, check } from "@/lib/db";
import { hash } from "@/lib/crypto";
import { notFound } from "next/navigation";
import type { Analysis } from "@/lib/types";
import { PrintButton } from "@/components/print-button";
export const dynamic = "force-dynamic";
export default async function Shared({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const s = check(
    await db()
      .from("mi_shares")
      .select("report,expires_at")
      .eq("token_hash", hash(token))
      .gt("expires_at", new Date().toISOString())
      .maybeSingle(),
  );
  if (!s) notFound();
  const r = s.report as Analysis["clientReport"];
  return (
    <main className="share-page">
      <div className="brand">◈ Meeting Intelligence</div>
      <p className="eyebrow">APPROVED CLIENT REPORT</p>
      <h1>
        A shared understanding.
        <br />A clear next step.
      </h1>
      <p className="lead">{r.summary}</p>
      {(
        [
          ["Decisions", r.decisions],
          ["Deliverables", r.deliverables],
          ["Next steps", r.nextSteps],
          ["Questions", r.questions],
        ] as [string, string[]][]
      ).map(([title, items]) => (
        <section className="panel" key={title}>
          <h2>{title}</h2>
          {items.length ? (
            <ul>
              {items.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          ) : (
            <p>No items recorded.</p>
          )}
        </section>
      ))}
      <PrintButton />
      <p className="muted">
        This link expires {new Date(s.expires_at).toLocaleDateString("en-GB")}.
      </p>
    </main>
  );
}
