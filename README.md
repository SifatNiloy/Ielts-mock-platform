# IELTS Mock — exam-realistic practice with an AI coach

A local web app that simulates the full IELTS (Academic & General Training) and coaches the student:
mock tests with real timing and band scoring, an AI examiner for Writing and Speaking, targeted drills,
progress analytics that find weak points, and a personal study plan. No login (local mode).

## Run it

```bash
npm install          # first time only
npm run dev          # http://localhost:3000
```

Use **Chrome or Edge** (Speaking needs microphone access; `localhost` counts as secure).
Your two Gemini keys are read from `.env` (`GEMINI_API_KEY_1`, `GEMINI_API_KEY_2`; see `.env.example`).
Everything you do is saved in `./data` (progress, recordings, generated tests, cached audio) — delete a
file there, or use *Settings → Reset*, to start over.

## What's in it

| Area | What it does |
|---|---|
| **Full mock test** | Listening → Reading → Writing → Speaking in the real order. Reading 60 min, Writing 60 min (Task 1 + Task 2), Listening audio played once with 30 s reading pauses and a 2 min check, Speaking with a spoken examiner. |
| **Exam screens** | Computer-delivered-IELTS look: split-screen Reading with text highlighting, question palette with flags, countdown timer, word counter, autosave and resume. |
| **All question types** | T/F/NG, Y/N/NG, MCQ (single & multi), matching headings / information / features / sentence endings, sentence / summary / note / table / flow-chart / form completion, short answer, map labelling. Word limits enforced, no negative marking. |
| **Real scoring** | Listening/Reading raw → band using the published conversion tables; overall band = average rounded to nearest half band; Writing Task 2 weighted double; every criterion a whole band. |
| **AI examiner** | Writing: marked per task on the four official criteria against condensed public band descriptors, with error corrections, vocabulary upgrades and a Band 8.5 model rewrite. Speaking: your recorded answers are transcribed locally by **Whisper on your GPU** (verbatim, with word timestamps), turned into objective fluency metrics (speaking rate, pauses, fillers, unclear words), then marked together with the audio on fluency, vocabulary, grammar and pronunciation, with model answers. |
| **Listening audio** | Generated once per test with Gemini multi-speaker text-to-speech (British, Australian, American, Canadian, NZ voices) and cached on disk. |
| **Practice** | Drills for every question type / Writing task / Speaking part at a chosen band level and topic. |
| **Progress & weak points** | Band trend per skill, accuracy per question type, criterion averages, frequent error categories, streaks, recency-weighted predicted band. |
| **AI Coach** | Builds a weekly plan from your data and exam date; chat for strategy, feedback and explanations; "Analyse my mistakes" debrief after every Listening/Reading test. |
| **Resources** | Exam format, band tables, strategy guides for each question type, and curated official / free / community sources. |

Built-in verified tests (work with no AI quota): Academic Reading Test 1, Listening Test 1 (audio is created on first use),
two Writing tests, two Speaking tests. Everything else is generated on demand (a full Reading or Listening test takes ~3–4 min).

## Sign-in and hosting

- **Locally**, leave the sign-in settings in `.env` empty and the app opens directly.
- **On a server**, sign-in is required: Google sign-in through Firebase, limited to the emails in `ALLOWED_EMAILS`. Every page and API route checks the session (`src/proxy.ts`). A production server with missing sign-in settings refuses all requests instead of running open.
- **To host it**, use the deployment guide (`DEPLOY.md`, kept locally and not in the repo). It covers a RackNerd VPS with Caddy for HTTPS, pm2 and nightly backups.

## Unlimited tests

- **Generate on demand** from Mock tests, either one test or a batch of up to 10.
- **Auto-stock.** The app keeps `AUTO_STOCK` untaken tests of each skill ready (default 2), and makes the next one in the background whenever you start a test.
- **No repeats.** Each new test avoids the subjects of up to 300 earlier tests and draws from large topic pools, so 200+ tests stay distinct.

## Speech-to-text (Speaking)

Each answer is transcribed in the background as soon as it is recorded, trying in order:

1. **Groq** (`whisper-large-v3`, hosted) if `GROQ_API_KEY_1`/`_2` are set: fastest in our tests and needs no GPU, so use it on a VPS.
   It has no per-word confidence, so the "unclear words" hint is not shown with it.
2. **Local Whisper** (below) if `whisper/.venv` exists.
3. **Gemini** transcription, as a last resort.

The final grading call also listens to the audio itself, because Whisper can smooth over hesitations and small grammar slips.

### Local Whisper

`whisper/server.py` runs `faster-whisper` (OpenAI Whisper on CTranslate2) as a small local service; the app starts it
automatically the first time a Speaking test is marked and keeps the model loaded. Settings are in `.env`:

```
WHISPER_MODEL=large-v3-turbo     # or distil-large-v3, medium.en, small.en, base.en
WHISPER_DEVICE=cuda
WHISPER_COMPUTE_TYPE=float16
```

One-time setup (already done on this PC): `python -m venv whisper/.venv` then
`whisper\.venv\Scripts\pip install faster-whisper nvidia-cublas-cu12 nvidia-cudnn-cu12`. If Whisper is missing or fails,
the app silently falls back to Gemini for transcription. Set `WHISPER_ENABLED=0` to force that.

## AI key & model failover

`src/lib/server/gemini.ts` tries, for every request: `model₁+key₁ → model₁+key₂ → model₂+key₁ → …`

* 429 (rate limit / quota) → that key+model pair cools down (server-provided retry delay; 1 h for daily quota), next key/model is used.
* 503 / timeout (overload) → the model is skipped and the whole list is retried with back-off (up to 3 rounds).
* Invalid/expired key (400 `API_KEY_INVALID`, 401, 403) → that key is parked for 10 min.
* Output is validated with Zod **and** semantic checks (question numbering, answer present in the passage/transcript, word limits, answer keys); on failure the model is shown its errors and repairs the output.

Settings → *AI connection* shows the models in use, active cool-downs and recent calls.
Override model order with `GEMINI_TEXT_MODELS`, `GEMINI_FAST_MODELS`, `GEMINI_TTS_MODELS` in `.env`.

## Tech

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Zod · Recharts · lucide-react.
Server logic in route handlers under `src/app/api`; domain code in `src/lib` (`bands.ts`, `scoring.ts`,
`analytics.ts`, `server/generate.ts`, `server/assess.ts`, `server/coach.ts`, `server/tts.ts`).
Persistence is plain JSON files behind a small interface in `src/lib/server/db.ts`, so swapping in Postgres/SQLite and
adding accounts later only touches that file. Browser APIs: MediaRecorder + Web Audio (Speaking), Speech Synthesis (examiner voice).

## Honest limits (read these)

* **AI marking is an estimate.** It is calibrated to be conservative, but real examiners can differ by about half a band.
  Look for patterns across attempts rather than one score. Listening/Reading marking is exact against the answer key.
* **AI-written tests aren't Cambridge papers.** They follow the official format and difficulty progression and are checked
  automatically, but a rare question can still be ambiguous — the built-in tests are hand-verified. Use official
  Cambridge books for extra authentic practice.
* The built-in Listening test is shorter (~12 min of audio) than the real ~30 min; AI-generated Listening tests run ~25 min.
* Speaking is voice-to-AI, not a human interview; the examiner voice uses your browser's speech engine. Whisper tends to drop some "um/uh" fillers, so filler counts are minimums.
* Free-tier Gemini quotas apply; if both keys are limited, wait a minute and retry (the app tells you).

## Sources used to design this

Official format, timing and scoring: British Council (takeielts.britishcouncil.org), IELTS.org, IDP, Cambridge English.
Band descriptors: the public IELTS Writing and Speaking band descriptors (condensed in `src/lib/descriptors.ts`).
The full list of recommended study sources is on the in-app **Resources** page (`src/data/resources.ts`).
