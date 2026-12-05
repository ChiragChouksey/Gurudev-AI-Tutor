import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createGeminiGenerator, createDemoGenerator, GenerateFn } from './gemini.js';
import { processLearnerMessage } from './tutor.js';
import {
  createSession, getSession, resetRun, recordGameResult, aggregateAnalytics,
} from './store.js';
import { UNIVERSES } from './concept.js';

const app = express();
app.use(express.json({ limit: '100kb' }));
app.use(cors({ origin: process.env.CORS_ORIGIN?.split(',') ?? true }));

// --- Rate limiting: simple per-IP sliding window ---
const hits = new Map<string, number[]>();
function rateLimit(req: express.Request, res: express.Response, next: express.NextFunction) {
  const ip = req.ip ?? 'unknown';
  const now = Date.now();
  const window = hits.get(ip) ?? [];
  const recent = window.filter((t) => now - t < 60_000);
  if (recent.length >= 60) {
    res.status(429).json({ error: 'Rate limit exceeded — slow down a little!' });
    return;
  }
  recent.push(now);
  hits.set(ip, recent);
  next();
}
app.use('/api', rateLimit);

// --- AI generator selection ---
const apiKey = process.env.GEMINI_API_KEY;
const demoMode = process.env.AI_DEMO_MODE === 'true' || !apiKey;
let generate: GenerateFn;
let providerLabel: string;
if (apiKey) {
  generate = createGeminiGenerator(apiKey, process.env.GEMINI_MODEL || 'gemini-2.0-flash');
  providerLabel = `gemini:${process.env.GEMINI_MODEL || 'gemini-2.0-flash'}`;
} else {
  generate = createDemoGenerator();
  providerLabel = 'demo-fallback (set GEMINI_API_KEY for real AI)';
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    ai_provider: providerLabel,
    demo_mode: demoMode,
    universes: Object.keys(UNIVERSES),
  });
});

app.post('/api/session', (req, res) => {
  const theme = typeof req.body?.theme === 'string' ? req.body.theme : 'minimal';
  const safeTheme = theme in UNIVERSES ? theme : 'minimal';
  const interaction = req.body?.interaction === 'voice' ? 'voice' : 'text';
  const session = createSession(safeTheme, interaction);
  res.json({ session_id: session.id, theme: session.theme, provider: providerLabel });
});

app.get('/api/session/:id', (req, res) => {
  const s = getSession(req.params.id);
  if (!s) return res.status(404).json({ error: 'Session not found' });
  res.json({
    session_id: s.id,
    theme: s.theme,
    interaction: s.interaction,
    run: s.run,
    xp: s.xp,
    streak_days: s.streakDays,
    badges: s.badges,
    games: s.games,
    history: s.history,
  });
});

app.post('/api/session/:id/message', async (req, res) => {
  const s = getSession(req.params.id);
  if (!s) return res.status(404).json({ error: 'Session not found' });
  const message = typeof req.body?.message === 'string' ? req.body.message : '';
  try {
    const response = await processLearnerMessage(s, message, generate);
    res.json({ ...response, provider: providerLabel });
  } catch (err) {
    console.error('tutor error', err);
    res.status(500).json({ error: 'Tutor temporarily unavailable — please try again.' });
  }
});

app.post('/api/session/:id/reset', (req, res) => {
  const s = getSession(req.params.id);
  if (!s) return res.status(404).json({ error: 'Session not found' });
  resetRun(s);
  res.json({ ok: true, message: 'New run started — fresh attempts, fresh hints!' });
});

app.post('/api/session/:id/game', (req, res) => {
  const s = getSession(req.params.id);
  if (!s) return res.status(404).json({ error: 'Session not found' });
  const game = typeof req.body?.game === 'string' ? req.body.game.slice(0, 40) : 'unknown';
  const score = Number(req.body?.score) || 0;
  const maxScore = Number(req.body?.max_score) || 1;
  recordGameResult(s, game, Math.max(0, score), Math.max(1, maxScore));
  res.json({ ok: true, xp: s.xp, badges: s.badges });
});

// Demo admin analytics — aggregate, anonymous, synthetic sessions only.
app.get('/api/analytics', (_req, res) => {
  res.json(aggregateAnalytics());
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => {
  console.log(`AI Tutor server on http://localhost:${port} [${providerLabel}]`);
});
