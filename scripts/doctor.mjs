// Run: npm run doctor  -> checks .env and Supabase before you try Google login
import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";
for (const f of [".env.local", ".env"]) if (fs.existsSync(f)) process.loadEnvFile(f);
const e = process.env;
let bad = 0;
const ok = (m) => console.log("  OK   " + m);
const no = (m) => { bad++; console.log("  FAIL " + m); };
console.log("\nEnv checks");
e.GOOGLE_CLIENT_ID?.endsWith(".apps.googleusercontent.com") ? ok("GOOGLE_CLIENT_ID") : no("GOOGLE_CLIENT_ID missing/invalid (must end with .apps.googleusercontent.com)");
e.GOOGLE_CLIENT_SECRET?.trim() ? ok("GOOGLE_CLIENT_SECRET") : no("GOOGLE_CLIENT_SECRET empty");
e.GOOGLE_REDIRECT_URI === "http://localhost:3000/api/auth/google" ? ok("GOOGLE_REDIRECT_URI") : no("GOOGLE_REDIRECT_URI should be http://localhost:3000/api/auth/google (and added in Google Console), got: " + e.GOOGLE_REDIRECT_URI);
/^[a-f0-9]{64}$/i.test(e.TOKEN_ENCRYPTION_KEY || "") ? ok("TOKEN_ENCRYPTION_KEY") : no("TOKEN_ENCRYPTION_KEY must be 64 hex chars -> node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"");
e.CRON_SECRET?.trim() ? ok("CRON_SECRET") : no("CRON_SECRET empty");
e.GEMINI_API_KEY?.trim() ? ok("GEMINI_API_KEY") : no("GEMINI_API_KEY empty");
e.NEXT_PUBLIC_SUPABASE_URL?.startsWith("https://") ? ok("NEXT_PUBLIC_SUPABASE_URL") : no("NEXT_PUBLIC_SUPABASE_URL missing");
e.SUPABASE_SERVICE_ROLE_KEY?.trim() ? ok("SUPABASE_SERVICE_ROLE_KEY") : no("SUPABASE_SERVICE_ROLE_KEY empty (use service_role key, not anon)");
if (e.NEXT_PUBLIC_SUPABASE_URL && e.SUPABASE_SERVICE_ROLE_KEY) {
  console.log("\nSupabase tables");
  const db = createClient(e.NEXT_PUBLIC_SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  for (const t of ["mi_sessions", "mi_connections", "mi_organizations", "mi_members", "mi_projects", "mi_meetings"]) {
    const { error } = await db.from(t).select("*", { head: true, count: "exact" }).limit(1);
    error ? no(`${t}: ${error.message} -> run database/001_schema.sql in Supabase SQL Editor`) : ok(t);
  }
}
console.log(bad ? `\n${bad} problem(s). Fix them, restart npm run dev.\n` : "\nAll good. Restart npm run dev and login.\n");
process.exit(bad ? 1 : 0);
