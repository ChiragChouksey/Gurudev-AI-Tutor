# Gurudev AI Tutor — Teach, Don't Tell.

AI Learning Companion

An immersive, personalised AI learning universe. A student picks one of four
themed worlds — **Anime**, **Comedy Cartoon**, **Futuristic Robot**, or
**Minimal** — each with its own original animated companion character, visual
theme, and analogy style. The companion never hands over answers: it asks
Socratic questions, gives progressive hints, and helps the learner *discover*
the solution to a Binary Search problem.

## Stack

| Layer    | Tech |
|----------|------|
| Frontend | React 18 + TypeScript + Vite, custom CSS theme engine |
| Backend  | Node.js + Express + TypeScript |
| AI       | Google Gemini API (`gemini-3.5-flash-lite`, free tier), structured JSON |
| Voice    | Browser Web Speech API (STT + TTS) with graceful fallbacks |
| Tests    | Vitest (15 tests covering all mandatory tutoring scenarios) |

## Quick start

```bash
npm run install:all     # installs server + client deps
cp server/.env.example server/.env   # add your GEMINI_API_KEY
npm run dev             # starts server :4000 and client :5173
```

Open http://localhost:5173, pick a universe, and start learning.

> **No API key?** The app still runs: the server falls back to a
> clearly-labelled demo tutor (every reply is prefixed `[DEMO MODE]`).
> Set `AI_DEMO_MODE=true` explicitly, or just leave `GEMINI_API_KEY` empty.

## The tutoring rules (enforced server-side)

The app — not the AI — enforces every limit in `server/src/tutor.ts`:

- Max **3 learner turns** per run; **2 hints**; **1 clarification**; then a
  worked solution + understanding summary.
- Correct answer → immediate summary. Partial answers count as incorrect.
- Off-topic, empty, and prompt-injection messages consume a turn and are
  redirected — injections can never override the tutor.
- "Show solution" reveals the worked answer and ends the run immediately.
- **Start New Run** fully resets assessment state.
- Every AI response is schema-validated (`server/src/validate.ts`) before
  display; invalid JSON or API failures produce a labelled fallback, never a
  crash.

## Features

- **4 original universes** — full theme engine (palette, cards, bubbles,
  animations, companion skin). Same educational content in all of them.
- **Animated SVG companion** — 8 states (idle, listening, thinking, speaking,
  happy, encouraging, celebrating, explaining), blinking eyes, talking mouth,
  per-universe decorations. No copyrighted characters.
- **Voice + text chat** — real speech recognition and speech synthesis,
  permission-denied handling, text fallback.
- **Interactive Binary Search visualiser** — low/high/mid boundaries that the
  *learner* drives with step buttons.
- **6 practice games** — Quick Quiz, Midpoint Challenge, Find the Treasure,
  Fix the Mistake, Speed Challenge, Mission Mode. All grounded in the same
  concept card.
- **Gamification** — XP, streaks, 8 badges, mission checklist.
- **Anonymous sessions** — random UUIDs only; no accounts, emails, or PII.
- **Demo analytics** — `/api/analytics` aggregate stats (sessions, completion,
  hints, understanding labels, game participation, blocked injections).

## Project layout

```
server/src/concept.ts   Binary Search Concept Card + universe personas (source of truth)
server/src/gemini.ts    Gemini client + labelled demo fallback
server/src/tutor.ts     Rule-enforcing state machine
server/src/validate.ts  Response schema validation
server/src/store.ts     Anonymous sessions + aggregate analytics
server/src/index.ts     Express API (rate-limited)
server/tests/           Vitest suite — all mandatory scenarios
client/src/components/  Companion, TutorRoom, BinarySearchViz, Games, Dashboard…
client/src/styles.css   4-universe theme engine + animations
```

## API

| Method | Path | Purpose |
|--------|------|---------|
| GET  | `/api/health` | provider + demo-mode status |
| POST | `/api/session` | create anonymous session `{theme, interaction}` |
| GET  | `/api/session/:id` | session state |
| POST | `/api/session/:id/message` | send learner message → structured tutor response |
| POST | `/api/session/:id/reset` | start a new run |
| POST | `/api/session/:id/game` | record game score `{game, score, max_score}` |
| GET  | `/api/analytics` | anonymous aggregate demo stats |

## Testing

```bash
npm test                 # server state-machine tests (15 tests)
cd server && npx tsc -p tsconfig.json --noEmit
cd client && npm run build
```

Covered: correct-first-attempt, incorrect→correct, 3 wrong turns, show
solution, off-topic, empty, prompt injection, partial answers, clarification
limit, hint cap, run reset, AI failure fallback. Voice-permission failure,
theme switching and mobile responsiveness are handled in the UI
(`useSpeech.ts` error states, `data-universe` themes, responsive grid).

## Environment variables (`server/.env`)

See `server/.env.example`. Required for real AI: `GEMINI_API_KEY`.
Optional: `GEMINI_MODEL`, `PORT`, `CORS_ORIGIN`, `AI_DEMO_MODE`.

## Deployment (free tier)

- **Backend** → Render / Railway / Fly.io: push `server/`, set env vars,
  start `npm start` (build first: `npm run build`).
- **Frontend** → Vercel / Netlify / Cloudflare Pages: set root to `client/`,
  build `npm run build`, and point the `/api` proxy at your backend
  (`VITE_API_TARGET` or rewrite rules).
- Keys stay server-side only — never in the client bundle.

## Privacy

Hackathon build: anonymous UUID sessions, no accounts, no PII, no voice
recordings stored, aggregate-only analytics. Production auth (email/phone OTP)
is intentionally **disabled** — see `server/src/index.ts` notes.
