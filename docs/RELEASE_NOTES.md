# v3 — audio recording

Added /record and authenticated /api/recordings: tab audio + microphone mixing, independent live sound meters, local recovery, playback/download, Gemini transcription and existing report pipeline. Added clear native-sync empty state and Record meeting audio navigation. Existing caption extension retained only as legacy optional tooling. No new DB migration. See AUDIO_RECORDING.md for limits and unverified live services.

# Meet-first revision — 20 November 2026

## Changed
- Replaced technical per-space subscription form with per-account project selection, enable, pause, check now and visible sync status.
- Added authenticated, same-origin protected sync configuration endpoint and server-side access checks.
- Added 002_meet_sync.sql (RLS, service-role-only access), persistent pagination and per-account lease.
- Added polling discovery to existing protected jobs endpoint. Scans two oldest-checked enabled accounts per invocation, ten conferences per account page, within the last seven days and after initial opt-in.
- Ended conferences wait until every returned transcript session is FILE_GENERATED. Full conference import combines all transcript sessions in timestamp order.
- Existing project+conference unique key prevents duplicate imports within the same project. Switching target project can import the same conference into a different project; historical data is not moved.
- Local worker works without public webhooks or Pub/Sub. Production requires a persistent worker or scheduler calling /api/jobs with bearer CRON_SECRET. Do not expose this secret to browsers.
- Setup helper preserves existing env values and creates missing local secrets. User help no longer teaches database or OAuth administration.

## Limits
No live Google, Gemini, Jira or Supabase account test was possible here. A real-account end-to-end test remains required. Polling is not instant and worker must run. Native Meet transcript availability and access remain provider prerequisites. This is not a joining bot or video transcription service. Seven-day discovery window; old history is manual import. Overlapping multi-instance worker invocations should be avoided; account lease is 3 minutes. Large transcripts retain the existing input limit. Existing optional Pub/Sub backend remains available for advanced deployments but its old UI was removed. Cross-meeting automatic follow-up/evaluation dashboards are not implemented.

## Verification performed for this revision
- Production build and TypeScript: passed.
- ESLint: passed.
- Four core tests: passed, including migrated SQL, duplicate job claims, sync lease expiry, pause behavior, report versioning and anonymous table access rejection.
- Eight browser/API tests: passed using headless Chromium, including responsive navigation, evidence views, simple sync form, unauthorized sync rejection and foreign-origin rejection.
- Setup helper: generated missing secrets, preserved existing values and was idempotent.
- Worker: startup and unavailable-server retry message tested.
- No live provider credentials were used. Provider import, token refresh and Gemini output quality require live acceptance testing; automated UI tests are not proof of these integrations.
