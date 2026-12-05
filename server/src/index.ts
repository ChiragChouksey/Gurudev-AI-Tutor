import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import { createGeminiGenerator, createDemoGenerator, GenerateFn } from './gemini.js';
import { processLearnerMessage } from './tutor.js';
import {
  createSession,
  getSession,
  resetRun,
  recordGameResult,
  aggregateAnalytics,
  updateSessionPreferences,
  addHistoryEntry,
  updateHistoryEntry,
  deleteHistoryEntry,
  persistDb,
  enterAnonymousOrSynthetic,
  getAccount,
  listConversations,
  getConversation,
  createConversation,
  renameConversation,
  deleteConversation,
  appendConversationMessage,
  setMessageFeedback,
  listCustomTutors,
  getCustomTutor,
  createCustomTutor,
  updateCustomTutor,
  deleteCustomTutor,
  listSavedItems,
  saveLearningItem,
  deleteSavedItem,
  saveQuiz,
  listQuizzes,
  saveResearchReport,
  getResearchReport,
  listResearchReports,
  deleteResearchReport,
  recordQuizCompletion,
} from './store.js';
import { generateGeneralReply, generateDynamicQuiz } from './generalAi.js';
import { quickResearch, deepResearch, researchFollowup } from './research.js';
import { UNIVERSES } from './concept.js';
import { sanitizeLanguage, sanitizeText } from './sanitize.js';
import { QuizDifficulty, Session, TeachingStyle } from './types.js';

const app = express();
app.use(express.json({ limit: '250kb' }));
app.use(cors({ origin: process.env.CORS_ORIGIN?.split(',') ?? true }));

// --- Rate limiting: per-IP sliding window ---
const hits = new Map<string, number[]>();
function rateLimit(req: express.Request, res: express.Response, next: express.NextFunction) {
  const ip = req.ip ?? 'unknown';
  const now = Date.now();
  const window = hits.get(ip) ?? [];
  const recent = window.filter((t) => now - t < 60_000);
  if (recent.length >= 90) {
    res.status(429).json({ error: 'Rate limit exceeded — slow down a little!' });
    return;
  }
  recent.push(now);
  hits.set(ip, recent);
  next();
}
app.use('/api', rateLimit);

// --- Binary Search AI generator selection (Preserved) ---
const apiKey = process.env.GEMINI_API_KEY;
const demoMode = process.env.AI_DEMO_MODE === 'true' || !apiKey;
let generate: GenerateFn;
let providerLabel: string;
if (apiKey) {
  generate = createGeminiGenerator(apiKey, process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite');
  providerLabel = `gemini:${process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'}`;
} else {
  generate = createDemoGenerator();
  providerLabel = 'demo-fallback (set GEMINI_API_KEY for real AI)';
}

function serializeSession(s: Session) {
  const acct = s.userId ? getAccount(s.userId) : undefined;
  return {
    session_id: s.id,
    owner_id: s.userId ?? s.id,
    account: acct ?? null,
    theme: s.theme,
    language: s.language,
    interaction: s.interaction,
    run: s.run,
    xp: s.xp,
    streak_days: s.streakDays,
    badges: s.badges,
    games: s.games,
    history: s.history,
    researchHistory: s.researchHistory,
    provider: providerLabel,
  };
}

function resolveOwnerId(req: express.Request): string {
  const headerOwner = typeof req.headers['x-owner-id'] === 'string' ? req.headers['x-owner-id'] : '';
  const bodyOwner = typeof req.body?.owner_id === 'string' ? req.body.owner_id : '';
  const queryOwner = typeof req.query?.owner_id === 'string' ? req.query.owner_id : '';
  return sanitizeText(headerOwner || bodyOwner || queryOwner, 80) || 'guest-default';
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    ai_provider: providerLabel,
    demo_mode: demoMode,
    universes: Object.keys(UNIVERSES),
    languages: ['en', 'hi', 'hinglish', 'mr'],
  });
});

// --- Anonymous & Synthetic Demo Account Entry (No PII collected) ---
app.post('/api/auth/enter', (req, res) => {
  const mode = req.body?.mode === 'demo' || req.body?.mode === 'create' ? req.body.mode : 'guest';
  const displayName = sanitizeText(req.body?.display_name, 60);
  const language = sanitizeLanguage(req.body?.language);
  const { account, session } = enterAnonymousOrSynthetic(mode, displayName, language);
  res.json({
    ok: true,
    account,
    session: serializeSession(session),
  });
});

// --- Binary Search Sessions (Preserved) ---
app.post('/api/session', (req, res) => {
  const theme = typeof req.body?.theme === 'string' ? req.body.theme : 'minimal';
  const safeTheme = theme in UNIVERSES ? theme : 'minimal';
  const interaction = req.body?.interaction === 'voice' ? 'voice' : 'text';
  const language = sanitizeLanguage(req.body?.language);
  const ownerId = typeof req.body?.owner_id === 'string' ? sanitizeText(req.body.owner_id, 80) : undefined;
  const session = createSession(safeTheme, interaction, language, ownerId);
  res.json(serializeSession(session));
});

app.get('/api/session/:id', (req, res) => {
  const s = getSession(req.params.id);
  if (!s) return res.status(404).json({ error: 'Session not found' });
  res.json(serializeSession(s));
});

app.patch('/api/session/:id/preferences', (req, res) => {
  const s = getSession(req.params.id);
  if (!s) return res.status(404).json({ error: 'Session not found' });
  const theme = typeof req.body?.theme === 'string' && req.body.theme in UNIVERSES ? req.body.theme : undefined;
  const language = req.body?.language !== undefined ? sanitizeLanguage(req.body.language) : undefined;
  const interaction = req.body?.interaction === 'voice' || req.body?.interaction === 'text' ? req.body.interaction : undefined;
  updateSessionPreferences(s, { theme, language, interaction });
  res.json(serializeSession(s));
});

app.post('/api/session/:id/message', async (req, res) => {
  const s = getSession(req.params.id);
  if (!s) return res.status(404).json({ error: 'Session not found' });
  const message = sanitizeText(req.body?.message, 2000);
  try {
    const response = await processLearnerMessage(s, message, generate);
    if (s.run.completed && message) {
      const title = `Binary Search (${s.run.understandingLabel?.replace(/_/g, ' ') ?? 'completed'})`;
      addHistoryEntry(s, title, message, s.run.summary ?? response.response);
    } else {
      persistDb();
    }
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
  const game = sanitizeText(req.body?.game, 40) || 'unknown';
  const score = Number(req.body?.score) || 0;
  const maxScore = Number(req.body?.max_score) || 1;
  recordGameResult(s, game, Math.max(0, score), Math.max(1, maxScore));
  res.json({ ok: true, xp: s.xp, badges: s.badges });
});

app.get('/api/session/:id/history', (req, res) => {
  const s = getSession(req.params.id);
  if (!s) return res.status(404).json({ error: 'Session not found' });
  res.json({ entries: s.researchHistory });
});

app.post('/api/session/:id/history', (req, res) => {
  const s = getSession(req.params.id);
  if (!s) return res.status(404).json({ error: 'Session not found' });
  const title = sanitizeText(req.body?.title, 140);
  const query = sanitizeText(req.body?.query, 1000);
  const notes = sanitizeText(req.body?.notes, 2000);
  if (!title && !query && !notes) {
    return res.status(400).json({ error: 'Please provide a title, query, or notes to save.' });
  }
  const entry = addHistoryEntry(s, title || 'Learning Note', query, notes);
  res.status(201).json({ entry });
});

app.patch('/api/session/:id/history/:entryId', (req, res) => {
  const s = getSession(req.params.id);
  if (!s) return res.status(404).json({ error: 'Session not found' });
  const entry = updateHistoryEntry(s, req.params.entryId, {
    title: req.body?.title,
    query: req.body?.query,
    notes: req.body?.notes,
  });
  if (!entry) return res.status(404).json({ error: 'History entry not found' });
  res.json({ entry });
});

app.delete('/api/session/:id/history/:entryId', (req, res) => {
  const s = getSession(req.params.id);
  if (!s) return res.status(404).json({ error: 'Session not found' });
  if (!deleteHistoryEntry(s, req.params.entryId)) {
    return res.status(404).json({ error: 'History entry not found' });
  }
  res.json({ ok: true });
});

// --- General-Purpose AI Conversations ---
app.get('/api/conversations', (req, res) => {
  const ownerId = resolveOwnerId(req);
  res.json({ conversations: listConversations(ownerId) });
});

app.post('/api/conversations', (req, res) => {
  const ownerId = resolveOwnerId(req);
  const title = sanitizeText(req.body?.title, 80) || 'New Conversation';
  const language = sanitizeLanguage(req.body?.language);
  const tutorId = typeof req.body?.tutor_id === 'string' ? sanitizeText(req.body.tutor_id, 80) : null;
  const conv = createConversation(ownerId, title, language, tutorId);
  res.status(201).json({ conversation: conv });
});

app.patch('/api/conversations/:id', (req, res) => {
  const ownerId = resolveOwnerId(req);
  const title = sanitizeText(req.body?.title, 80);
  if (!title) return res.status(400).json({ error: 'Title is required.' });
  const conv = renameConversation(req.params.id, ownerId, title);
  if (!conv) return res.status(404).json({ error: 'Conversation not found' });
  res.json({ conversation: conv });
});

app.delete('/api/conversations/:id', (req, res) => {
  const ownerId = resolveOwnerId(req);
  if (!deleteConversation(req.params.id, ownerId)) {
    return res.status(404).json({ error: 'Conversation not found' });
  }
  res.json({ ok: true });
});

app.post('/api/conversations/:id/message', async (req, res) => {
  const ownerId = resolveOwnerId(req);
  const conv = getConversation(req.params.id, ownerId);
  if (!conv) return res.status(404).json({ error: 'Conversation not found' });

  const content = sanitizeText(req.body?.message, 4000);
  const attachmentText = sanitizeText(req.body?.attachment_text, 4000);
  const attachmentName = sanitizeText(req.body?.attachment_name, 80);
  const language = req.body?.language !== undefined ? sanitizeLanguage(req.body.language) : conv.language;
  const replyMode = req.body?.mode === 'direct' ? 'direct' : 'guide';
  if (!content) return res.status(400).json({ error: 'Please enter a message.' });

  const userMsg = appendConversationMessage(conv, {
    role: 'user',
    content,
    ...(attachmentName ? { attachmentName } : {}),
  });

  const tutor = conv.tutorId ? getCustomTutor(conv.tutorId, ownerId) : null;
  try {
    const reply = await generateGeneralReply({
      message: content,
      history: conv.messages.slice(0, -1).map((m) => ({ role: m.role, content: m.content })),
      language,
      tutor,
      mode: replyMode,
      attachmentText: attachmentText || undefined,
    });
    const aiMsg = appendConversationMessage(conv, {
      role: 'assistant',
      content: reply.text,
      demoMode: reply.demoMode,
    });
    res.json({ conversation: conv, userMessage: userMsg, assistantMessage: aiMsg });
  } catch (err) {
    console.error('general AI error', err);
    res.status(502).json({ error: err instanceof Error ? err.message : 'AI service temporarily unavailable.' });
  }
});

app.post('/api/conversations/:id/regenerate', async (req, res) => {
  const ownerId = resolveOwnerId(req);
  const conv = getConversation(req.params.id, ownerId);
  if (!conv) return res.status(404).json({ error: 'Conversation not found' });
  if (conv.messages.length === 0) return res.status(400).json({ error: 'Nothing to regenerate yet.' });

  if (conv.messages[conv.messages.length - 1].role === 'assistant') {
    conv.messages.pop();
  }
  const lastUser = [...conv.messages].reverse().find((m) => m.role === 'user');
  if (!lastUser) return res.status(400).json({ error: 'No user prompt found to regenerate.' });

  const tutor = conv.tutorId ? getCustomTutor(conv.tutorId, ownerId) : null;
  try {
    const reply = await generateGeneralReply({
      message: lastUser.content,
      history: conv.messages.slice(0, -1).map((m) => ({ role: m.role, content: m.content })),
      language: conv.language,
      tutor,
      mode: req.body?.mode === 'direct' ? 'direct' : 'guide',
    });
    const aiMsg = appendConversationMessage(conv, {
      role: 'assistant',
      content: reply.text,
      demoMode: reply.demoMode,
    });
    res.json({ conversation: conv, assistantMessage: aiMsg });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Regeneration failed.' });
  }
});

app.post('/api/conversations/:id/messages/:msgId/feedback', (req, res) => {
  const ownerId = resolveOwnerId(req);
  const conv = getConversation(req.params.id, ownerId);
  if (!conv) return res.status(404).json({ error: 'Conversation not found' });
  const fb = req.body?.feedback === 'up' || req.body?.feedback === 'down' ? req.body.feedback : null;
  if (!setMessageFeedback(conv, req.params.msgId, fb)) {
    return res.status(404).json({ error: 'Message not found' });
  }
  res.json({ ok: true });
});

// --- Personalized AI Tutors ("My AI Tutors") ---
app.get('/api/tutors', (req, res) => {
  const ownerId = resolveOwnerId(req);
  res.json({ tutors: listCustomTutors(ownerId) });
});

app.post('/api/tutors', (req, res) => {
  const ownerId = resolveOwnerId(req);
  const name = sanitizeText(req.body?.name, 60);
  const subject = sanitizeText(req.body?.subject, 80);
  if (!name || !subject) return res.status(400).json({ error: 'Tutor name and subject are required.' });
  const validStyles = new Set<TeachingStyle>(['balanced', 'socratic', 'direct', 'step_by_step', 'practice']);
  const teachingStyle = validStyles.has(req.body?.teaching_style) ? req.body.teaching_style : 'balanced';
  const tutor = createCustomTutor(ownerId, {
    name,
    avatar: sanitizeText(req.body?.avatar, 8) || '🎓',
    description: sanitizeText(req.body?.description, 240),
    subject,
    instructions: sanitizeText(req.body?.instructions, 2000),
    language: sanitizeLanguage(req.body?.language),
    teachingStyle,
  });
  res.status(201).json({ tutor });
});

app.patch('/api/tutors/:id', (req, res) => {
  const ownerId = resolveOwnerId(req);
  const tutor = updateCustomTutor(req.params.id, ownerId, {
    name: req.body?.name,
    avatar: req.body?.avatar,
    description: req.body?.description,
    subject: req.body?.subject,
    instructions: req.body?.instructions,
    language: req.body?.language,
    teachingStyle: req.body?.teaching_style,
  });
  if (!tutor) return res.status(404).json({ error: 'Tutor not found' });
  res.json({ tutor });
});

app.delete('/api/tutors/:id', (req, res) => {
  const ownerId = resolveOwnerId(req);
  if (!deleteCustomTutor(req.params.id, ownerId)) {
    return res.status(404).json({ error: 'Tutor not found' });
  }
  res.json({ ok: true });
});

// --- Saved Learning ---
app.get('/api/saved', (req, res) => {
  const ownerId = resolveOwnerId(req);
  res.json({ items: listSavedItems(ownerId) });
});

app.post('/api/saved', (req, res) => {
  const ownerId = resolveOwnerId(req);
  const title = sanitizeText(req.body?.title, 120);
  const content = sanitizeText(req.body?.content, 4000);
  if (!content) return res.status(400).json({ error: 'Content is required to save.' });
  const item = saveLearningItem(ownerId, title || 'Saved Explanation', content, req.body?.conversation_id);
  res.status(201).json({ item });
});

app.delete('/api/saved/:id', (req, res) => {
  const ownerId = resolveOwnerId(req);
  if (!deleteSavedItem(req.params.id, ownerId)) {
    return res.status(404).json({ error: 'Saved item not found' });
  }
  res.json({ ok: true });
});

// --- Topic-Grounded Dynamic Quizzes ---
app.get('/api/quizzes', (req, res) => {
  const ownerId = resolveOwnerId(req);
  res.json({ quizzes: listQuizzes(ownerId) });
});

app.post('/api/quizzes/generate', async (req, res) => {
  const ownerId = resolveOwnerId(req);
  const convId = sanitizeText(req.body?.conversation_id, 80);
  const conv = getConversation(convId, ownerId);
  if (!conv) return res.status(404).json({ error: 'Conversation not found. Start a chat first.' });

  const difficulty: QuizDifficulty =
    req.body?.difficulty === 'easy' || req.body?.difficulty === 'hard' ? req.body.difficulty : 'medium';
  const language = req.body?.language !== undefined ? sanitizeLanguage(req.body.language) : conv.language;

  try {
    const quiz = await generateDynamicQuiz({ ownerId, conversation: conv, difficulty, language });
    saveQuiz(quiz);
    res.status(201).json({ quiz });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not generate quiz.' });
  }
});

app.post('/api/quizzes/:id/complete', (req, res) => {
  const ownerId = resolveOwnerId(req);
  const score = Math.max(0, Number(req.body?.score) || 0);
  const sessionId = typeof req.body?.session_id === 'string' ? req.body.session_id : undefined;
  const session = sessionId ? getSession(sessionId) : undefined;
  const quiz = recordQuizCompletion(req.params.id, ownerId, score, session);
  if (!quiz) return res.status(404).json({ error: 'Quiz not found' });
  res.json({ quiz, xp: session?.xp ?? null });
});

// --- Aggregate Analytics ---
app.get('/api/analytics', (_req, res) => {
  res.json(aggregateAnalytics());
});

export default app;

if (!process.env.VERCEL) {
  const port = Number(process.env.PORT || 4000);
  app.listen(port, () => {
    console.log(`AI Tutor server on http://localhost:${port} [${providerLabel}]`);
  });
}

/* ---------- AI Search & Deep Research ---------- */
app.get('/api/research', (req, res) => {
  const ownerId = resolveOwnerId(req);
  res.json({ reports: listResearchReports(ownerId) });
});

app.get('/api/research/:id', (req, res) => {
  const ownerId = resolveOwnerId(req);
  const report = getResearchReport(req.params.id);
  if (!report || report.ownerId !== ownerId) return res.status(404).json({ error: 'Report not found' });
  res.json({ report });
});

app.delete('/api/research/:id', (req, res) => {
  const ownerId = resolveOwnerId(req);
  const report = getResearchReport(req.params.id);
  if (!report || report.ownerId !== ownerId) return res.status(404).json({ error: 'Report not found' });
  deleteResearchReport(report.id);
  res.json({ ok: true });
});

app.post('/api/research/quick', async (req, res) => {
  const ownerId = resolveOwnerId(req);
  const query = sanitizeText(req.body?.query, 400);
  if (!query) return res.status(400).json({ error: 'Please enter a question or topic to research.' });
  const language = sanitizeLanguage(req.body?.language);
  const level = sanitizeText(req.body?.level, 20) || undefined;
  try {
    const data = await quickResearch(query, language, level);
    const report = saveResearchReport({
      ...data,
      id: crypto.randomUUID(),
      ownerId,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    res.status(201).json({ report });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Research failed.' });
  }
});

app.post('/api/research/deep', async (req, res) => {
  const ownerId = resolveOwnerId(req);
  const query = sanitizeText(req.body?.query, 400);
  if (!query) return res.status(400).json({ error: 'Please enter a question or topic to research.' });
  const language = sanitizeLanguage(req.body?.language);
  const level = sanitizeText(req.body?.level, 20) || undefined;

  // SSE stream of real progress steps
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  const send = (event: string, data: unknown) =>
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  try {
    const data = await deepResearch(query, language, level, (s) => send('step', s));
    const report = saveResearchReport({
      ...data,
      id: crypto.randomUUID(),
      ownerId,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    send('done', { report });
    res.end();
  } catch (err) {
    send('error', { error: err instanceof Error ? err.message : 'Deep research failed.' });
    res.end();
  }
});

app.post('/api/research/:id/followup', async (req, res) => {
  const ownerId = resolveOwnerId(req);
  const report = getResearchReport(req.params.id);
  if (!report || report.ownerId !== ownerId) return res.status(404).json({ error: 'Report not found' });
  const question = sanitizeText(req.body?.question, 1000);
  if (!question) return res.status(400).json({ error: 'Please enter a follow-up question.' });
  try {
    const result = await researchFollowup(report, question, report.language);
    res.json(result);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Follow-up failed.' });
  }
});
