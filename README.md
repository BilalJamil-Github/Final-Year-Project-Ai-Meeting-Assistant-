# New: simple audio recording

Open **http://localhost:3000/record**. Select your project by name → Start recording → share the Meet tab audio and allow your microphone → Stop → Create report. No extension, pairing token, Project ID copy/paste or Meet captions needed. Read [Audio recording guide](docs/AUDIO_RECORDING.md) for update instructions, permissions and limits.

# MeetIntel — Meeting Intelligence FYP

Start with **[START_HERE.md](START_HERE.md)** for the short Cursor/Windows setup.

# Meeting Intelligence

A light-theme Meeting Intelligence FYP for software teams. Google Meet or imported transcripts become developer, PM and client reports, evidence-linked action items and potential scope changes.

## Run it

```bash
npm install
npm run dev
```

- Landing page: http://localhost:3000
- Interactive, labeled sample workspace: http://localhost:3000/demo
- Real workspace: http://localhost:3000/dashboard
- Setup documentation in the app: http://localhost:3000/guide

The demo runs without credentials. For real processing, copy `.env.example` to `.env.local`, fill your own credentials, run `database/001_schema.sql` in Supabase, and follow **[docs/SETUP.md](docs/SETUP.md)**.

## Included

- Landing page, login, responsive workspace, meetings inbox and detail screens.
- Persistent projects, scope baselines, PM/developer/client access, action-item editing and filters.
- Evidence-linked Gemini analysis with validated structured output, versions and persistent retry jobs.
- Secure Google OAuth, authorized Meet transcript import, authenticated Pub/Sub handling and subscription renewal control.
- Manifest V3 caption-capture extension with explicit capture, local persistence, pairing and retry upload.
- Jira OAuth connection and approved real issue creation with duplicate protection.
- Reviewed client reports, expiring/revocable sharing, browser PDF export, Ask This Meeting and activity/notifications.
- Automated core/database tests and browser test suite.

## Read before presenting

**[docs/DEMO_AND_TESTING.md](docs/DEMO_AND_TESTING.md)** distinguishes executed checks from integrations that still require your real accounts. **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** explains the data model, permission boundaries and implementation limits.

This release preserves the uploaded prototype's technology choices and Google callback route. Old insecure session cookies and unauthenticated processing are intentionally replaced. Existing prototype database tables are preserved separately; their records are not assigned to organizations automatically.

No actual secrets, node_modules, .next build cache or provider success claims are bundled. Source code for an integration is not proof of a successful live connection. Run the account-dependent acceptance checklist before calling the system production-ready.
