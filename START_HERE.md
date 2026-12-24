# Automatic recording import

Update the website and extension together. For an existing unpacked extension, copy updated extension files into its existing folder and click Reload in chrome://extensions. Reload the Meet tab. Sign in to the website. Check the website address in the extension before recording. After the call, the saved audio opens automatically on the meeting import page. Select the project and generate the report. Previously saved audio can be opened from Review saved meetings.

# Record a Google Meet call (v4)

Recording alone requires Chrome 116+, the included extension and an active Meet call. No app server, API key or sign-in to MeetIntel is required. In Chrome open chrome://extensions → Developer mode → Load unpacked → select this project's extension folder. Reload Meet and join. Open the extension, confirm agreement, then Record this meeting. Optional: click Enable microphone once, return to Meet and select Include my voice before starting. Mark decisions, tasks and scope changes in the extension. Stop & save → Review saved meetings. For the web app and AI reports follow the setup below.

# Bilal: pehle ye file parho

## Purana project update kar rahe ho?
1. Is ZIP ko **naye folder** mein extract karo. Purana folder backup rahega.
2. Purane folder ki `.env.local` naye folder mein copy karo, `package.json` ke paas.
3. Cursor mein naya folder kholo. Terminal mein `npm.cmd install`, phir `npm.cmd run setup`.
4. Supabase SQL Editor mein **database/002_meet_sync.sql** run karo. Agar pehli installation hai toh pehle 001_schema.sql, phir 002_meet_sync.sql run karo.
5. Terminal 1 mein `npm.cmd run dev`.
6. Cursor ka doosra terminal kholo: `npm.cmd run worker`.
7. Browser: http://localhost:3000 → Google login → project banao → Integrations → project select → Enable automatic import.

Dono terminals running rehne chahiye. Browser band ho sakta hai; laptop/server band ho toh sync nahi chalega. Deployed version mein administrator worker/cron host karega; end users ko terminal nahi kholna hoga.

## Real meeting test
- Google Cloud project mein Google Meet REST API enable ho. OAuth Web client ka redirect `http://localhost:3000/api/auth/google` ho. Testing mode mein apna email test user ho.
- Wahi Google account connect karo jo transcript access kar sakta hai.
- Auto-import on karne **ke baad** nayi meeting shuru karo.
- Google Meet ki transcription facility enable karo. Sirf recording ya captions se API transcript nahi banta.
- Meeting end karo. Google ko transcript prepare karne do.
- Worker har completed cycle ke baad takreeban 60 seconds wait karta hai, phir transcripts check aur report jobs process karta hai. Iska matlab instant delivery ki guarantee nahi.
- Meetings page mein report milegi. Integrations mein last checked/error nazar aayega.

## Mere account mein transcription ka button nahi
Account/Workspace plan aur admin settings check karo. App Google ki transcription availability change nahi karti. Is case mein manual transcript import ya included optional caption extension use ho sakta hai. Video-to-text aur meeting mein participant ki tarah join karne wala bot is build mein nahi hai.

## Env mein kya fill karna hai?
`npm.cmd run setup` missing .env.local banata hai aur missing encryption/worker secrets generate karta hai. Pehle se saved values preserve hoti hain. Baqi actual Google, Supabase aur Gemini credentials khud fill karo. Secrets chat ya .env.example mein paste na karo.

## Error ka seedha matlab
- Google OAuth not configured: .env.local mein GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET missing.
- Encryption key error: TOKEN_ENCRYPTION_KEY exactly 64 hexadecimal characters honi chahiye.
- Database setup: correct URL aur server secret, aur dono SQL files run karo.
- Sync setup missing: 002_meet_sync.sql run karo.
- Last checked: Waiting: worker start karo.
- Google permission error: API enable/test user/access check karo, phir reconnect.
- Report failed: meeting ka error dekho, Gemini key/model/quota correct karo, phir Retry.

## Documentation
Normal users: app ke Help / Guide page ya docs/USER_GUIDE.md.
Developer: docs/SETUP.md aur docs/ARCHITECTURE.md.
Validation: docs/RELEASE_NOTES.md.
