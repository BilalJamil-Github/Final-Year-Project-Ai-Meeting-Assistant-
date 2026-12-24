import { readFileSync } from "fs";
import { lookup } from "dns/promises";
const env = Object.fromEntries(
  readFileSync(".env", "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.trim().startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [
        l.slice(0, i).trim(),
        l
          .slice(i + 1)
          .trim()
          .replace(/^['"]|['"]$/g, ""),
      ];
    }),
);
const names = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "GOOGLE_REDIRECT_URI",
  "NEXT_PUBLIC_APP_URL",
];
for (const name of names) {
  const raw = env[name] || "";
  if (!raw) {
    console.log(name, "MISSING");
    continue;
  }
  let host = "not-a-url";
  let origin = "";
  try {
    const u = new URL(raw);
    host = u.host;
    origin = u.origin;
  } catch {
    console.log(name, "INVALID_URL");
    continue;
  }
  try {
    const r = await lookup(host);
    console.log(name, host, r.address, r.family);
  } catch (e) {
    console.log(name, host, "DNS_FAIL", e.code);
  }
  if (name === "NEXT_PUBLIC_SUPABASE_URL" && origin) {
    const t = Date.now();
    try {
      const r = await fetch(origin + "/auth/v1/health", {
        signal: AbortSignal.timeout(12000),
      });
      console.log("supabase health", r.status, Date.now() - t + "ms");
    } catch (e) {
      const c = e.cause || {};
      console.log(
        "supabase health",
        e.message,
        c.code || "",
        String(c.message || "").slice(0, 160),
        Date.now() - t + "ms",
      );
    }
  }
}
const keyNames = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "TOKEN_ENCRYPTION_KEY",
];
for (const name of keyNames) {
  const v = env[name] || "";
  console.log(name, v ? "set len=" + v.length : "MISSING");
}
