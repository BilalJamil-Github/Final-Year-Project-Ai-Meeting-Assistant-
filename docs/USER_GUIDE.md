# New: simple audio recording

Open **http://localhost:3000/record**. Select your project by name → Start recording → share the Meet tab audio and allow your microphone → Stop → Create report. No extension, pairing token, Project ID copy/paste or Meet captions needed. Read [Audio recording guide](AUDIO_RECORDING.md) for update instructions, permissions and limits.

# MeetIntel — Simple user guide

## Connect once
Sign in with your Google account. Create a workspace and a project. In Integrations, choose the project that should receive your meeting reports and enable automatic import. Your administrator keeps the sync service running.

## Hold your meeting
Use Google Meet transcription. When Google makes the transcript available, MeetIntel imports it and generates a report. Your connected account must be allowed to access that transcript. Meetings beginning after you enable import are eligible; the scanner revisits the last seven days to catch delayed transcripts. Older meetings can be imported manually.

## Review the result
Open Meetings. Read the summary and decisions. Use evidence references to check what was actually said. Review task owners, deadlines and scope suggestions. AI output can be wrong; edit it before sharing.

## Keep the team moving
Tasks shows action items and progress. Projects groups related meetings. Scope shows requests that may change the original agreement. Jira is optional and can be connected later.

## Share with a client
Edit and approve the client report, then create its share link. Use Print / Save as PDF for a copy. A client does not receive internal notes through that approved report link.

## If a report is missing
Check Integrations for the last successful check and errors. Confirm Google generated a transcript, not just a video recording. Check now asks Google again; the sync service processes the queued report. Ask your administrator if the last check stays old.

## What is not automatic?
This app does not join as a meeting bot or switch on Google transcription. The optional caption extension requires its own setup and explicit capture. Video recordings are not transcribed by this build.
