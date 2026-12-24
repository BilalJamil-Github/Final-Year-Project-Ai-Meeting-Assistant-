import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  createHash,
} from "node:crypto";
function key() {
  const v = process.env.TOKEN_ENCRYPTION_KEY;
  if (!v || !/^[a-f0-9]{64}$/i.test(v))
    throw new Error("TOKEN_ENCRYPTION_KEY must be 64 hexadecimal characters");
  return Buffer.from(v, "hex");
}
export function seal(value: unknown) {
  const iv = randomBytes(12),
    c = createCipheriv("aes-256-gcm", key(), iv);
  const payload = Buffer.concat([
    c.update(JSON.stringify(value), "utf8"),
    c.final(),
  ]);
  return [iv, c.getAuthTag(), payload]
    .map((x) => x.toString("base64url"))
    .join(".");
}
export function unseal<T>(value: string): T {
  const [iv, tag, payload] = value
    .split(".")
    .map((x) => Buffer.from(x, "base64url"));
  const d = createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return JSON.parse(
    Buffer.concat([d.update(payload), d.final()]).toString("utf8"),
  );
}
export function token() {
  return randomBytes(32).toString("base64url");
}
export function hash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
