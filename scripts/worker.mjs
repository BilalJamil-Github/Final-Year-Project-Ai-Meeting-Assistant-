import nextEnv from '@next/env';
const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());
if (!process.env.CRON_SECRET) throw new Error('Add CRON_SECRET to .env.local. Run npm run setup first.');
const base = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
console.log('Meet sync worker started. Keep this terminal and the app server running.');
async function tick() {
  try {
    const r = await fetch(new URL('/api/jobs', base), { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` }, signal: AbortSignal.timeout(290000) });
    console.log(new Date().toISOString(), r.ok ? 'Sync and report processing checked.' : `Worker returned ${r.status}. Check server logs and Integrations.`);
  } catch { console.log('Cannot reach app server. Start npm run dev, then the worker will retry.'); }
  setTimeout(tick, 60000);
}
await tick();
