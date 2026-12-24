# New: simple audio recording

Open **http://localhost:3000/record**. Select your project by name → Start recording → share the Meet tab audio and allow your microphone → Stop → Create report. No extension, pairing token, Project ID copy/paste or Meet captions needed. Read [Audio recording guide](AUDIO_RECORDING.md) for update instructions, permissions and limits.

# Meet-first update: recommended setup

For local setup use ../START_HERE.md. Run BOTH database migrations (001 then 002). Existing users only need 002. Run `npm run setup`, fill .env.local, then run `npm run dev` and `npm run worker` in separate terminals.

The default automatic import now polls Google Meet through the protected jobs endpoint. No Pub/Sub, public webhook or per-space setup is needed for this route. Google Meet REST API, valid OAuth credentials/permissions and native transcripts are still required. Deployed installations must schedule GET /api/jobs with Authorization: Bearer CRON_SECRET, or host the included worker persistently. Do not run multiple overlapping worker instances. For heavy workloads, use a dedicated queue worker instead of this bounded demo worker.

Supabase server credentials may use the new sb_secret_ key in the existing SUPABASE_SERVICE_ROLE_KEY variable; publishable keys are not server credentials.

The older Pub/Sub instructions below are OPTIONAL advanced infrastructure, not normal user onboarding. The per-space subscription UI has been replaced by automatic account import.

---

# Meeting Intelligence — setup guide

Prepared for Muhammad Bilal Jamil, BSCS FYP. Updated 14 November 2026.

## 1. Start with the visual demo

Requirements: Node.js 22 or later and npm. Extract the ZIP and open the **meeting-intelligence** folder containing package.json in VS Code.

```bash
npm install
npm run dev
```

Open http://localhost:3000 for the landing page, and http://localhost:3000/demo for the interactive sample workspace. The demo needs no credentials and makes no provider calls. Its task edits are in-memory and reset on reload. All sample data is explicitly labeled.

## 2. Configure the real application

Copy `.env.example` to `.env.local` in the folder containing `package.json`. On Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

Fill each variable once. Do not append a second blank configuration block. Never commit your actual `.env.local`.

| Variable | Purpose |
| --- | --- |
| NEXT_PUBLIC_APP_URL | Exact app origin, initially http://localhost:3000 |
| NEXT_PUBLIC_SUPABASE_URL | Your Supabase project URL |
| SUPABASE_SERVICE_ROLE_KEY | Server-only database service-role key |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Retained for compatibility; this release does not expose database queries in the browser |
| TOKEN_ENCRYPTION_KEY | Exactly 64 hex characters, used to encrypt provider credentials |
| GEMINI_API_KEY | Google AI Studio API credential |
| GEMINI_MODEL | An exact model ID enabled for your account; no hardcoded fallback IDs |
| GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET | Google Web OAuth client |
| GOOGLE_REDIRECT_URI | http://localhost:3000/api/auth/google |
| GOOGLE_PUBSUB_TOPIC | Full projects/PROJECT/topics/TOPIC resource; needed only for automatic events |
| PUBSUB_AUDIENCE | Exact HTTPS webhook audience, normally your deployed /api/webhooks/meet URL |
| PUBSUB_SERVICE_ACCOUNT | Email of the service account used by the authenticated push subscription |
| CRON_SECRET | Separate random token for the processing worker |
| JIRA_CLIENT_ID / JIRA_CLIENT_SECRET | Atlassian OAuth 2.0 (3LO) app credentials |
| JIRA_REDIRECT_URI | http://localhost:3000/api/integrations/jira/callback |

Generate the encryption key:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Generate CRON_SECRET separately using the same command. Do not change TOKEN_ENCRYPTION_KEY without reconnecting provider accounts or migrating the encrypted credentials. Restart the dev server after configuration changes.

The old `CLIENTID` and `CLIENTSECRET` variables are unused. No real credentials are included in this release.

## 3. Supabase database

1. Open your Supabase project → SQL Editor.
2. Run `database/001_schema.sql` in full.
3. The new schema uses `mi_` prefixes. Existing prototype `meetings`, `tasks` and `google_tokens` tables are not modified or read.
4. Existing prototype content is **not automatically migrated** because its workspace ownership was not recorded. Review ownership before importing old transcripts into a new project.
5. RLS is enabled on every new table and direct anon/authenticated access is revoked. The application uses an opaque Google session and authorizes every server query with workspace/project membership. It does not pretend that a Google login is a Supabase Auth session.

Keep the service-role key on the server. Never prefix it with NEXT_PUBLIC_. Do not add broad public read policies to make errors disappear.

## 4. Google login and Meet import

In a Google Cloud project:

1. Configure the OAuth consent screen and add your account as a test user if the app is in testing.
2. Create an OAuth **Web application** client.
3. Add `http://localhost:3000/api/auth/google` as an authorized redirect URI, character for character.
4. Enable the Google Meet REST API.
5. Add the values to `.env.local` and restart the server.
6. Continue with Google from the login page. The app requests profile/email and `meetings.space.readonly`.
7. Create a workspace and project. Record its approved scope and exclusions.
8. Use New meeting → Import from connected Google Meet → Find recent transcripts.

A successful login does not guarantee a transcript exists. Transcription must be available to that account and enabled for the actual meeting. Use manual text import or explicit caption capture when it is unavailable. Google consent-testing restrictions can also cause offline refresh credentials to expire; reconnect when necessary.

The importer paginates transcript entries and participant lookups. “Recent transcripts” lists the latest 20 accessible conference records.

## 5. Automatic Google Meet events

Manual import works without Pub/Sub. Automatic events require a publicly reachable HTTPS deployment and Google Cloud configuration; localhost cannot receive Google's push requests directly.

1. Enable Workspace Events API, Meet API and Pub/Sub in the same Google Cloud project.
2. Create a Pub/Sub topic.
3. Grant Google Meet's event publisher `meet-api-event-push@system.gserviceaccount.com` the Pub/Sub Publisher role on the topic, following Google's current setup guide.
4. Create a push subscription for the topic pointing to `https://YOUR_HOST/api/webhooks/meet`.
5. Enable authenticated push with a dedicated service account; set the configured audience to the exact PUBSUB_AUDIENCE value. Grant Google's Pub/Sub service agent the permissions needed to mint the push identity token, following Google Cloud documentation.
6. Set GOOGLE_PUBSUB_TOPIC, PUBSUB_SERVICE_ACCOUNT and PUBSUB_AUDIENCE on the application deployment.
7. In Integrations, select a project and enter the actual `spaces/RESOURCE_ID` returned by the Meet API. The app authorizes creation of a Workspace Events subscription. A meeting URL's code should not be guessed to be the API resource ID.
8. Subscribe to the space. The app requests conference-ended and transcript-file-generated events and stores the returned subscription identity with the authorizing account and project.
9. Renew through the visible Renew subscription control before expiry. Lifecycle events mark renewal/suspension/expiry state. Renewal is **manual in this release**.

The webhook verifies Google's ID-token signature, audience and verified service-account email. It maps CloudEvent subscription source to its saved owner. It never borrows the most recently saved user's token. Invalid auth is rejected. Conference-ended creates a pending artifact; file-generated triggers transcript retrieval. Event and meeting keys deduplicate repeated deliveries.

### Worker and retries

The initial request starts an `after()` task. Failed jobs are persisted with exponential backoff and a maximum of five attempts. To execute due retries, schedule:

```bash
curl -H "Authorization: Bearer YOUR_CRON_SECRET" https://YOUR_HOST/api/jobs
```

Run every 1–5 minutes using a scheduler supported by your deployment plan. A local demonstration can call the same endpoint while the server is running. PMs can also use Reprocess. The endpoint handles two due jobs and one stale job per invocation, so increase invocation frequency as volume grows. Expired sessions and pairing/share records can be purged periodically in Supabase.

This project does not silently assume that a free hosting plan includes minute-level cron. Configure a permitted scheduler or use manual retries for the FYP demonstration.

## 6. Chrome extension

1. Open `chrome://extensions` in your Chrome browser.
2. Enable Developer mode → Load unpacked → choose the ZIP's `extension` folder.
3. In the app's Integrations screen, generate a pairing token. It expires in 24 hours; generating another revokes the previous token.
4. Copy a permitted project's ID from the Integrations screen.
5. Open the extension popup. Set app URL, project ID and pairing token. Save and authorize access to your app's host only.
6. Open or reload the Google Meet tab after installing the extension.
7. Inform participants, turn on visible captions and click **Start capture**.
8. Stop capture and upload. Failed uploads keep the transcript locally and can be retried. A repeated upload uses the same capture ID.
9. Open the meeting link to see processing status.

Capture is best-effort. DOM assumptions are isolated in adapter.js; no guarantee is made that every Meet layout is supported. The extension does not record microphones or capture unrelated page text. A closed Meet tab saves a stopped local capture, and does not claim the entire conference ended.

For cross-source deduplication, supply the actual `conferenceRecords/RECORD_ID` in the optional extension field. API and extension ingestion then resolve to the same project meeting. When that resource ID is unknown, automatic cross-source matching is **not implemented**; do not import both sources for the same meeting without reviewing them. The first processed transcript remains authoritative so existing evidence IDs do not silently change.

## 7. Jira

1. Create an Atlassian OAuth 2.0 (3LO) integration in the developer console.
2. Add the configured callback URL, initially `http://localhost:3000/api/integrations/jira/callback`.
3. Enable Jira permissions corresponding to `read:jira-work`, `write:jira-work`, `read:jira-user` and `offline_access`.
4. Configure JIRA_CLIENT_ID, JIRA_CLIENT_SECRET and JIRA_REDIRECT_URI.
5. Connect Jira from Integrations. Tokens are encrypted at rest and refreshed server-side.
6. On a PM task card, choose Send to Jira → load sites → site → project → issue type.
7. Review the task and click **Approve & create issue**.

A real issue is created using Jira v3 and Atlassian Document Format. Its returned key and link are saved. Status, assignee, priority and deadline are not pushed automatically because these fields depend on site/project configuration.

The sync claim prevents double-click duplicates. If a network failure leaves creation uncertain, the task becomes `needs_reconciliation` and is not automatically recreated. Find Jira label `mi-TASK_UUID`, then use the reconciliation steps in ARCHITECTURE.md. Custom Jira required fields can reject creation; no success is simulated.

## 8. Client reports and PDF

A PM can edit the generated client summary and lists, then approve and create a seven-day link. The link stores a report snapshot only; it never queries or returns the transcript. Project members with client role see approved reports only. Revoke sharing removes all links and removes the approved client view.

Print / PDF uses the browser print dialog. Select **Save as PDF**. On a shared client report this exports only the approved report. On an internal meeting it prints the currently selected view.

## 9. Production deployment

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm start
```

Deploy as a standard Next.js project on Vercel or another compatible Node host. Configure environment variables, production OAuth callback URLs and HTTPS app origin before connecting real accounts. Configure the retry scheduler separately. No deployment has been made on your behalf.

## References

- https://developers.google.com/workspace/meet/api/guides/overview
- https://developers.google.com/workspace/events/guides/create-subscription
- https://developers.google.com/workspace/events/guides/events-meet
- https://cloud.google.com/pubsub/docs/authenticate-push-subscriptions
- https://ai.google.dev/gemini-api/docs/structured-output
- https://developer.atlassian.com/cloud/jira/platform/oauth-2-3lo-apps/
- https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues/
