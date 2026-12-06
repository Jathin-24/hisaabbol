# 03 — Architecture (backend-centric)

```
 Client (any)                         FastAPI backend (this repo)                         External
┌───────────────────────────┐      ┌──────────────────────────────────────────┐
│ Web UI (included, minimal)│      │ api.py  routes, validation, error shape  │
│ or Android app (optional) │─────►│ auth.py bearer tokens + rate limits      │
│  - parses SMS/notif text  │ JSON │ core.py ingest · dedupe · prompt policy  │      ┌─ Gnani Prisma STT  /stt/v3
│    then sends structured  │ +    │         drafts · transactions · learning │─────►├─ Gnani Timbre TTS  /api/v1/tts/inference
│  - records ≤12 s audio    │ audio│         udhaar · budgets · reports · CSV │      └─ Gemini (optional) structured understanding
│  - shows prompts/report   │◄─────│ gnani.py semaphore, 429 retry, error map │
└───────────────────────────┘      │ llm.py   gemini | rules fallback         │
                                   │ parser.py / rules.py / textutil.py       │
                                   │ db.py    SQLite (WAL), paise integers    │
                                   └──────────────────────────────────────────┘
```
**Decisions**
- **Backend owns transaction logic**; Android also parses notification/SMS previews on-device so raw message text is not sent to the API.
- **SQLite** is enough for a hackathon and a modest user base on one box. It lives at `DB_PATH`; mount a persistent disk in production or data resets on redeploy. Moving to Postgres = swap `db.py` and the `?` placeholders.
- **Never block the user:** STT fail → typed note; LLM fail → rules; duplicate request → idempotency key; Gnani busy → serialized + retried.
- **Privacy:** the Android client parses SMS and notifications on-device and sends only structured payment fields. Full message previews can be kept locally only after the user opts in; the local history is capped at 100 and supports per-entry deletion and clearing. `DELETE /me/data` wipes server-side user data; `DELETE /me` removes the account.
- **Credits:** only `/voice`, `/cash/voice` and `/tts` call Gnani; they have a stricter rate bucket and are counted in `/diagnostics`.
- **Auth:** per-device random token (hash stored). Set `REGISTRATION_KEY` in production so only your client can create accounts.
- **Known limits:** in-memory rate limiter and Gnani semaphore (correct for one instance only); synchronous SQLite calls inside async routes (fast, but not for heavy concurrent load).

## Layout
```
backend/app/{main,api,core,auth,db,gnani,llm,parser,rules,textutil,config,errors}.py
backend/static/index.html   minimal web UI (record → WAV → upload; report; udhaar; settings)
backend/tests/              46 tests
parser/                     on-device JS parser + fixtures for a mobile client (same behaviour as app/parser.py)
```
