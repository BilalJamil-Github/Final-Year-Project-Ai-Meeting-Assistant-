# Architecture and implementation notes

## Product objective

Meeting Intelligence turns a software team's real conversations into reviewed action items and role-specific reports. The key distinction is that a developer needs implementation context, a PM needs ownership and scope decisions, and a client needs a concise approved update. These outputs share one evidence source without granting clients access to internal material.

## Application structure

| Layer | Files | Responsibility |
| --- | --- | --- |
| Public experience | app/page.tsx, app/login | Landing and Google sign-in |
| Workspace UI | components/workspace.tsx, app/dashboard, app/meetings, app/tasks | Responsive stateful views, forms, editing and review |
| Demo | lib/demo.ts, app/demo | Explicitly labeled, isolated sample data |
| API authorization | lib/authz.ts, lib/google/session.ts | Opaque sessions, same-origin mutation checks and project membership |
| Persistence | lib/db.ts, database/001_schema.sql | Supabase PostgreSQL, service-role-only access, transactions |
| AI | lib/gemini.ts, lib/types.ts, lib/transcript.ts | Normalization, Zod structured output validation and evidence checks |
| Processing | lib/pipeline.ts, app/api/jobs | Durable jobs, atomic claiming, retries and versioned reports |
| Google | lib/google, app/api/integrations/meet, app/api/webhooks/meet | OAuth, pagination, event subscriptions and verified delivery |
| Jira | lib/jira.ts, app/api/integrations/jira | OAuth, refreshing tokens, issue creation and reconciliation |
| Extension | extension/ | Explicit caption capture, persistent local segments, authorized upload |
| Sharing | app/share, mi_shares | Approved report snapshots with hashed, expiring bearer links |

The frontend uses React, TypeScript, Lucide and project-specific CSS tokens. The existing Tailwind/Radix dependencies are retained, but this UI's styling is implemented in globals.css instead of forcing a component-library rewrite. No paid queue or vector database is required.

## Data model

```mermaid
flowchart TD
 O[Organizations] --> M[Workspace memberships]
 O --> P[Projects]
 P --> PM[Project memberships]
 P --> MT[Meetings]
 MT --> A[Analysis versions]
 MT --> T[Tasks]
 MT --> S[Scope requests]
 MT --> J[Processing jobs]
 MT --> R[Approved report shares]
 P --> AU[Audit events]
```

Sessions, encrypted provider connections, subscription-owner mappings, webhook deduplication records, notifications and extension pairing tokens are stored separately. Transcript segments and each versioned AI analysis use JSONB; action items and scope requests are relational. Decisions, blockers and risks are consolidated inside the versioned analysis document. Every task and scope request has a composite foreign key matching both meeting and project.

## Permission model

| Capability | PM | Developer | Client |
| --- | --- | --- | --- |
| Read internal project meetings | Workspace projects | Explicit project membership | No |
| Import transcripts | Yes | Explicit project membership | No |
| Change baseline / access | Yes | No | No |
| Edit task title, description, owner, deadline | Yes | No | No |
| Update task status | Yes | Own email-assigned tasks | No |
| Approve scope / sync Jira / share | Yes | No | No |
| Ask meeting / transcript evidence | Yes | Explicit project membership | No |
| Read client reports | Yes | Internal draft context | Approved project reports only |

RLS denies browser database access. Because authentication is Google OAuth rather than Supabase Auth, the server checks every project relationship before service-role database operations. Hiding a tab is not considered authorization. Workspace PMs can grant existing Google email addresses developer/client membership; invitation email sending is intentionally absent.

## Processing lifecycle

```mermaid
stateDiagram-v2
 [*] --> queued: Text or caption import
 [*] --> awaiting_transcript: Conference ended
 awaiting_transcript --> processing: Artifact available
 queued --> processing: Job claim
 processing --> ready: Validated and committed
 processing --> retry_pending: Provider or validation failure
 retry_pending --> processing: Scheduled retry
 retry_pending --> failed: Five attempts exhausted
 failed --> queued: PM retry
 ready --> queued: PM reprocess
```

A job claim is a conditional PostgreSQL UPDATE; a second worker cannot claim the same active job. Stale claims may be recovered after five minutes. Analysis, initial tasks, scope requests, notification and job completion are committed in one SQL function. A failed commit rolls back the entire operation. Reprocessing records a new analysis version while preserving manually edited tasks and Jira mappings. It does not silently regenerate or delete tasks.

Evidence references are numeric IDs of supplied transcript segments. IDs not present in the transcript are rejected. This proves the reference exists; it does not prove the AI interpretation is correct, so human review remains necessary. Missing owners and deadlines remain null; relative dates remain verbatim for review. Approved scope changes are added as context for subsequent analyses without rewriting the original baseline.

## Security changes from the uploaded prototype

- Replaced unsigned base64 login cookies with random tokens hashed in the database, expiry and logout revocation.
- Added OAuth state checking for both Google and Jira.
- Moved Google credentials out of the browser cookie; encrypted provider tokens with AES-256-GCM.
- Removed the public Gemini test route and unauthenticated processing fallback.
- Removed cross-user “latest refresh token” selection.
- Verified Pub/Sub JWT audience, signature and push service account.
- Added per-project server authorization and same-origin checks for browser mutations.
- Kept extension credentials out of content scripts and restricted uploads to a short-lived paired account.
- Made client links random, hashed, expiring, snapshot-only and revocable.
- Updated Next.js from 16.4.0 to 16.4.6 after the production build reported a security advisory.

## Jira idempotency and recovery

The database atomically changes a task from not_synced to sending before creating an issue. Success saves the returned key/URL. Definitive request rejections permit a corrected retry; ambiguous network failures enter needs_reconciliation and are not automatically retried. Search Jira for label `mi-TASK_UUID`. The task's Jira panel has **Recover a previously created issue**: select its site, enter its issue key, then Verify & link. The backend checks the issue's label before saving the mapping.

If no issue exists after an ambiguous failure, an administrator must investigate before manually resetting jira_state to not_synced. Exactly-once delivery cannot be guaranteed across a remote API and a database transaction, so this release favors preventing duplicate issues.

## Deliberate limits and remaining work

- Live Supabase, Google, Gemini, Pub/Sub and Jira integration acceptance requires real account credentials. They were not provided for this build.
- Dashboard updates use a 12-second authorized refresh while visible. Supabase Realtime subscriptions are **not implemented** in this release.
- Subscription renewal is user-triggered. Configure operational renewal automation before unattended long-term use.
- Caption detection is best-effort and only supports the isolated DOM adapter; a real Meet call is still required for live compatibility verification.
- Cross-source deduplication requires a shared conference resource ID. Automatic matching by meeting URL/time and merging arbitrary overlapping transcripts are not implemented.
- Transcripts are bounded to 150 KB at input / 180 KB serialized for analysis. Large-transcript chunking is not implemented.
- Workspace queries are intended for FYP-sized datasets and inherit provider row limits. Large-scale pagination and a paginated meeting API are future work.
- Member removal, ownership transfer, org deletion and a retention-policy UI are not included. Do not onboard a production organization until account lifecycle controls and a deletion policy are added.
- Jira assignment, transitions, custom required fields and due-date mapping need project-specific configuration and are not promised.
- Notifications are in-app. No unsolicited emails or messages are sent.
- Print/PDF exports the current view via browser printing; this is not a server PDF generation service.
- No production deployment or load test was performed.

## Suggested FYP evaluation

Compare human-written meeting notes to generated reports on a consented dataset. Measure action-item precision/recall, owner attribution accuracy, supported evidence rate, scope-change false positives and PM time saved. Separate model quality from integration reliability. Include tests for missing owners, conflicting deadlines, repeated speech, informal Roman Urdu, empty captions, unavailable transcripts and client authorization boundaries.
