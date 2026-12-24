import fs from 'node:fs';
import crypto from 'node:crypto';
if (!fs.existsSync('.env.local')) fs.copyFileSync('.env.example', '.env.local');
let text = fs.readFileSync('.env.local', 'utf8');
for (const key of ['TOKEN_ENCRYPTION_KEY', 'CRON_SECRET']) {
  const match = text.match(new RegExp(`^${key}=(.*)$`, 'm'));
  if (!match || !match[1].trim()) {
    const value = `${key}=${crypto.randomBytes(32).toString('hex')}`;
    text = match ? text.replace(new RegExp(`^${key}=.*$`, 'm'), value) : text + '\n' + value + '\n';
  }
}
fs.writeFileSync('.env.local', text);
console.log('.env.local is ready. Existing values preserved. Fill Google, Supabase and Gemini values. No secrets printed.');
