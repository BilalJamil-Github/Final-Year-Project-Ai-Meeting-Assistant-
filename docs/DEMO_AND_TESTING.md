# Audio recording validation (v3)

Production build, TypeScript and ESLint passed. Four core/database tests passed. All eight existing browser/API tests passed. Three new recorder/API tests passed: missing tab audio blocked; generated tab/mic signals recorded with real MediaRecorder, playback ready, IndexedDB restoration, failed-upload retention and mocked successful-report link; authentication and origin rejection. These are NOT a live Google Meet, Gemini or Supabase end-to-end test.

# Demonstration and verification

## A short FYP presentation

1. Open the landing page and explain the problem: meeting discussions become fragmented notes and unclear tasks.
2. Open `/demo`. Explicitly identify the sample-data banner. Show overview metrics, pending scope review and an assigned action item.
3. Open the checkout meeting. Explain how one source produces developer, PM and client perspectives.
4. Follow a decision's #2 evidence reference. It opens the original transcript segment.
5. Open the client tab and explain that this is an unapproved draft. In a live PM workspace, edit and approve it before sharing.
6. Use Action items to move a task between statuses and filter by project, owner search, priority, status or deadline.
7. Open Scope intelligence: compare the referral request with the approved checkout baseline. Show the PM decision statuses.
8. Explain the live setup: real Google OAuth → own workspace → project → text/Meet/caption import → Gemini → persistent report → reviewed Jira issue / client share.
9. Be explicit about what has been demonstrated live and what is only the labeled sample.

## Executed local checks

- TypeScript checking and an optimized production Next.js build.
- ESLint static checks.
- Transcript parsing without dropping repeated utterances.
- Zod output rejection and rejection of non-existent evidence IDs.
- AES-GCM round-trip and tampered-token rejection.
- PostgreSQL-compatible PGlite execution of the schema and SQL functions.
- Duplicate ingestion rejection, cross-project foreign-key rejection and exclusive job claiming.
- Atomic rollback on invalid report persistence.
- Preservation of manually edited tasks/Jira keys during reprocessing, with separate analysis versions.
- Direct anonymous table and RPC access denied by grants/RLS setup.
- Six browser tests: landing/report/evidence navigation; local demo task changes; mobile navigation and overflow; anonymous/forged-cookie/CSRF/webhook rejection; caption DOM adapter fixture; desktop screenshots.

The browser tests use a local production build and explicitly labeled sample data. The caption adapter was exercised against a controlled DOM fixture, **not a live Google Meet conference**. Initial normal Chromium launch failed in this execution environment; tests subsequently ran with a headless-shell runtime. The code includes standard Playwright tests for your own machine.

Screenshots in `docs/screenshots` are captured from the implemented application, not image-generated mockups.

## Run checks on your machine

```bash
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser tests start a local production server. Run `npm run build` first. A custom existing Chromium path can be passed with PLAYWRIGHT_CHROMIUM_EXECUTABLE if needed.

## Live account acceptance — still required

No fake keys were used to claim real provider success. Complete the following with your own accounts:

- [ ] Apply SQL to a test Supabase project and configure the server key.
- [ ] Sign in via real Google OAuth; verify callback state, persisted session and logout.
- [ ] Create project A and project B with two separate accounts. Verify unauthorized project IDs cannot read or mutate the other's meetings/tasks.
- [ ] Add a developer and client by their Google emails. Verify clients receive no raw transcript, internal analysis, tasks or scope data from `/api/workspace`.
- [ ] Import a consented text transcript with a configured Gemini model; inspect the real stored report and supporting evidence.
- [ ] Disable/restrict an API credential temporarily; confirm the meeting shows failure/retry state rather than fabricated output.
- [ ] Run `/api/jobs` with the configured worker secret; confirm due jobs retry.
- [ ] Process an eligible Google Meet transcript and confirm all entry pages were fetched.
- [ ] Deliver authenticated Pub/Sub end/file-generated events, including duplicate and out-of-order delivery.
- [ ] Renew an actual Workspace Events subscription.
- [ ] Capture captions in a real Meet call, reload the tab, stop, upload and retry the same upload without duplication.
- [ ] Connect a real Jira site; select a permitted project and supported issue type; create an approved issue and verify its returned key.
- [ ] Recover an ambiguous Jira creation by its unique label and verified issue-key reconciliation.
- [ ] Approve a client report, open its share link in an incognito browser, revoke it and confirm the old link is invalid.
- [ ] Print the approved client report to PDF and inspect the result.

## Demo sample transcript

```text
[00:00] Ali: Our agreed scope covers checkout and payment reliability.
[00:24] Bilal: I will return a stable payment error code and cap retries at two attempts.
[01:02] Sara: I will add a clear retry action when a payment is declined.
[01:35] Bilal: We are still waiting for the provider's test credentials. Integration testing may be delayed.
[02:08] Client: Could we also add referral rewards? Please give us a separate estimate.
```

This is invented, labeled demonstration content. Do not present it as a real customer meeting. Use the actual meeting date when importing, and avoid promising an owner/deadline that was not stated.
