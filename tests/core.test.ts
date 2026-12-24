import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeTranscript, validateEvidence } from "../lib/transcript";
import { analysisSchema } from "../lib/types";
import { demoData } from "../lib/demo";
import { seal, unseal, token, hash } from "../lib/crypto";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
test("normalization preserves separate identical utterances and timestamp evidence", () => {
  const s = normalizeTranscript(
    "[00:05] Sara: Ship the fix.\n[00:09] Sara: Ship the fix.\nPlain notes",
  );
  assert.equal(s.length, 3);
  assert.equal(s[0].timestamp, "00:05");
  assert.equal(s[1].id, 2);
  assert.equal(s[2].speaker, "Speaker");
});
test("AI schema rejects malformed outputs and fabricated evidence IDs", () => {
  const a = structuredClone(demoData.meetings[0].analysis!);
  assert.equal(analysisSchema.parse(a).schemaVersion, "1");
  a.decisions[0].evidence = [999];
  assert.throws(() => validateEvidence(a, demoData.meetings[0].segments));
  assert.throws(() => analysisSchema.parse({ summary: "missing fields" }));
});
test("encrypted credentials authenticate ciphertext and token hashes are one-way", () => {
  process.env.TOKEN_ENCRYPTION_KEY = "a".repeat(64);
  const value = seal({ refresh_token: "example" });
  assert.deepEqual(unseal(value), { refresh_token: "example" });
  const parts = value.split(".");
  parts[1] = Buffer.alloc(16, 0).toString("base64url");
  assert.throws(() => unseal(parts.join(".")));
  const raw = token();
  assert.notEqual(raw, hash(raw));
  assert.equal(hash(raw).length, 64);
});
test("SQL: tenant constraints, job claims, atomic reports, reprocessing preservation and RLS", async () => {
  const db = new PGlite();
  await db.exec(
    "create role anon;create role authenticated;create role service_role;",
  );
  const schema = readFileSync("database/001_schema.sql", "utf8").replace(
    "create extension if not exists pgcrypto;",
    "",
  );
  await db.exec(schema);
  await db.exec(readFileSync("database/002_meet_sync.sql", "utf8"));
  const q = async <T extends Record<string, unknown>>(
    sql: string,
    args: unknown[] = [],
  ) => (await db.query<T>(sql, args)).rows;
  const org = (
    await q<{ id: string }>(
      "select mi_create_workspace('Example','pm@example.com') as id",
    )
  )[0].id;
  const project = (
    await q<{ id: string }>(
      "insert into mi_projects(org_id,name) values($1,'Project') returning id",
      [org],
    )
  )[0].id;
  const other = (
    await q<{ id: string }>(
      "insert into mi_projects(org_id,name) values($1,'Other') returning id",
      [org],
    )
  )[0].id;
  const meeting = (
    await q<{ id: string }>(
      "insert into mi_meetings(project_id,title,source,ingest_key,created_by) values($1,'Sync','Manual Import','one','pm@example.com') returning id",
      [project],
    )
  )[0].id;
  await assert.rejects(() =>
    q(
      "insert into mi_tasks(project_id,meeting_id,title) values($1,$2,'Wrong project')",
      [other, meeting],
    ),
  );
  await assert.rejects(() =>
    q(
      "insert into mi_meetings(project_id,title,source,ingest_key,created_by) values($1,'Dup','Manual Import','one','pm@example.com')",
      [project],
    ),
  );
  const job = (
    await q<{ id: string }>(
      "insert into mi_jobs(meeting_id,email) values($1,'pm@example.com') returning id",
      [meeting],
    )
  )[0].id;
  assert.equal((await q("select * from mi_claim_job($1)", [job])).length, 1);
  assert.equal((await q("select * from mi_claim_job($1)", [job])).length, 0);
  const malformed = structuredClone(demoData.meetings[0].analysis!);
  (malformed.actionItems[0] as unknown as { title: null }).title = null;
  await assert.rejects(() =>
    q("select mi_finish_job($1,$2::jsonb)", [job, JSON.stringify(malformed)]),
  );
  assert.equal((await q("select * from mi_tasks")).length, 0);
  await q("select mi_finish_job($1,$2::jsonb)", [
    job,
    JSON.stringify(demoData.meetings[0].analysis),
  ]);
  const tasks = await q<{ id: string; title: string }>(
    "select id,title from mi_tasks",
  );
  assert.equal(tasks.length, 1);
  await q(
    "update mi_tasks set title='Manually edited',jira_key='EX-1' where id=$1",
    [tasks[0].id],
  );
  await q("update mi_jobs set state='pending',run_after=now() where id=$1", [
    job,
  ]);
  await q("select * from mi_claim_job($1)", [job]);
  await q("select mi_finish_job($1,$2::jsonb)", [
    job,
    JSON.stringify(demoData.meetings[0].analysis),
  ]);
  const saved = await q<{ title: string; jira_key: string }>(
    "select title,jira_key from mi_tasks",
  );
  assert.equal(saved.length, 1);
  assert.equal(saved[0].title, "Manually edited");
  assert.equal(saved[0].jira_key, "EX-1");
  assert.equal(
    (await q<{ state: string }>("select state from mi_jobs"))[0].state,
    "done",
  );
  assert.equal((await q("select * from mi_analysis_versions")).length, 2);
  await q("insert into mi_meet_sync(email,project_id) values('pm@example.com',$1)", [project]);
  const claimSync = () => q("update mi_meet_sync set locked_until=now()+interval '3 minutes' where email='pm@example.com' and enabled and (locked_until is null or locked_until<now()) returning email");
  assert.equal((await claimSync()).length, 1);
  assert.equal((await claimSync()).length, 0);
  await q("update mi_meet_sync set locked_until=now()-interval '1 second'");
  assert.equal((await claimSync()).length, 1);
  await q("update mi_meet_sync set enabled=false,locked_until=null");
  assert.equal((await claimSync()).length, 0);
  await db.exec("set role anon");
  await assert.rejects(() => q("select * from mi_meet_sync"));
  await assert.rejects(() => q("select * from mi_meetings"));
  await assert.rejects(() =>
    q("select mi_create_workspace('Evil','evil@example.com')"),
  );
  await db.exec("reset role");
  await db.close();
});
