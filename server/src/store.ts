import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  Conversation,
  ConversationMessage,
  CustomTutor,
  DynamicQuiz,
  HistoryEntry,
  LanguageCode,
  ResearchReport,
  SavedItem,
  Session,
  SyntheticAccount,
  TeachingStyle,
} from './types.js';
import { freshRun, awardXP, updateBadges } from './tutor.js';
import { sanitizeLanguage, sanitizeText } from './sanitize.js';

interface PersistedData {
  sessions: Record<string, Session>;
  accounts: Record<string, SyntheticAccount>;
  conversations: Record<string, Conversation>;
  customTutors: Record<string, CustomTutor>;
  savedItems: Record<string, SavedItem>;
  quizzes: Record<string, DynamicQuiz>;
  researchReports: Record<string, ResearchReport>;
}

const DATA_DIR = process.env.VERCEL ? '/tmp/aitutor-data' : path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const sessions = new Map<string, Session>();
const accounts = new Map<string, SyntheticAccount>();
const conversations = new Map<string, Conversation>();
const customTutors = new Map<string, CustomTutor>();
const savedItems = new Map<string, SavedItem>();
const quizzes = new Map<string, DynamicQuiz>();
const researchReports = new Map<string, ResearchReport>();

// Seed synthetic demo accounts (no PII — no real phone numbers or emails).
function seedSyntheticAccounts() {
  if (!accounts.has('demo-student')) {
    accounts.set('demo-student', {
      id: 'demo-student',
      displayName: 'Alex Rivera (Demo Learner)',
      handle: 'alex-demo',
      isGuest: false,
      preferredLanguage: 'en',
      preferredUniverse: 'minimal',
      createdAt: Date.now(),
    });
  }
}

function loadDb() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedData>;
      for (const [id, s] of Object.entries(parsed.sessions ?? {})) {
        if (!s.researchHistory) s.researchHistory = [];
        if (!s.language) s.language = 'en';
        sessions.set(id, s);
      }
      for (const [id, a] of Object.entries(parsed.accounts ?? {})) accounts.set(id, a);
      for (const [id, c] of Object.entries(parsed.conversations ?? {})) conversations.set(id, c);
      for (const [id, t] of Object.entries(parsed.customTutors ?? {})) customTutors.set(id, t);
      for (const [id, sv] of Object.entries(parsed.savedItems ?? {})) savedItems.set(id, sv);
      for (const [id, q] of Object.entries(parsed.quizzes ?? {})) quizzes.set(id, q);
      for (const [id, r] of Object.entries(parsed.researchReports ?? {})) researchReports.set(id, r);
    }
  } catch (err) {
    console.error('Failed to load persisted store:', err);
  }
  seedSyntheticAccounts();
}

export function persistDb() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const payload: PersistedData = {
      sessions: Object.fromEntries(sessions.entries()),
      accounts: Object.fromEntries(accounts.entries()),
      conversations: Object.fromEntries(conversations.entries()),
      customTutors: Object.fromEntries(customTutors.entries()),
      savedItems: Object.fromEntries(savedItems.entries()),
      quizzes: Object.fromEntries(quizzes.entries()),
      researchReports: Object.fromEntries(researchReports.entries()),
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(payload, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to persist store:', err);
  }
}

loadDb();

/* ---------- Accounts (Anonymous & Synthetic Demo Only) ---------- */

export function enterAnonymousOrSynthetic(
  mode: 'guest' | 'demo' | 'create',
  displayName?: string,
  language: LanguageCode = 'en',
): { account: SyntheticAccount; session: Session } {
  let account: SyntheticAccount;
  if (mode === 'demo') {
    account = accounts.get('demo-student')!;
  } else {
    const id = `acct_${crypto.randomUUID()}`;
    const safeName = sanitizeText(displayName, 60) || (mode === 'guest' ? 'Guest Learner' : 'Demo Learner');
    account = {
      id,
      displayName: safeName,
      handle: safeName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24) || 'learner',
      isGuest: mode === 'guest',
      preferredLanguage: sanitizeLanguage(language),
      preferredUniverse: 'minimal',
      createdAt: Date.now(),
    };
    accounts.set(id, account);
  }

  // Reuse latest session for demo-student if present, else create one.
  let session: Session | undefined;
  for (const s of sessions.values()) {
    if (s.userId === account.id && (!session || s.createdAt > session.createdAt)) {
      session = s;
    }
  }
  if (!session) {
    session = createSession(account.preferredUniverse, 'text', account.preferredLanguage, account.id);
  }
  persistDb();
  return { account, session };
}

export function getAccount(id: string): SyntheticAccount | undefined {
  return accounts.get(id);
}

/* ---------- Binary Search Sessions (Preserved) ---------- */

export function createSession(
  theme: string,
  interaction: 'text' | 'voice',
  language: LanguageCode = 'en',
  userId?: string,
): Session {
  const id = crypto.randomUUID();
  const today = new Date().toISOString().slice(0, 10);
  const session: Session = {
    id,
    userId,
    theme,
    language,
    interaction,
    createdAt: Date.now(),
    run: freshRun(),
    history: [],
    researchHistory: [],
    xp: 0,
    streakDays: 1,
    lastActiveDay: today,
    badges: [],
    games: {},
    events: [{ type: 'session_created', at: Date.now(), meta: { theme, language } }],
  };
  updateBadges(session);
  sessions.set(id, session);
  persistDb();
  return session;
}

export function getSession(id: string): Session | undefined {
  return sessions.get(id);
}

export function updateSessionPreferences(
  session: Session,
  updates: { theme?: string; language?: LanguageCode; interaction?: 'text' | 'voice' },
) {
  if (updates.theme) session.theme = updates.theme;
  if (updates.language) session.language = updates.language;
  if (updates.interaction) session.interaction = updates.interaction;
  if (session.userId) {
    const acct = accounts.get(session.userId);
    if (acct) {
      if (updates.theme) acct.preferredUniverse = updates.theme;
      if (updates.language) acct.preferredLanguage = updates.language;
    }
  }
  persistDb();
}

export function resetRun(session: Session) {
  session.run = freshRun();
  session.history = [];
  session.events.push({ type: 'run_reset', at: Date.now() });
  persistDb();
}

export function addHistoryEntry(
  session: Session,
  rawTitle: string,
  rawQuery: string,
  rawNotes: string,
): HistoryEntry {
  const now = Date.now();
  const entry: HistoryEntry = {
    id: crypto.randomUUID(),
    title: sanitizeText(rawTitle, 140) || 'Learning Note',
    query: sanitizeText(rawQuery, 1000),
    notes: sanitizeText(rawNotes, 2000),
    universe: session.theme,
    language: session.language,
    understandingLabel: session.run.understandingLabel,
    createdAt: now,
    updatedAt: now,
  };
  session.researchHistory.unshift(entry);
  persistDb();
  return entry;
}

export function updateHistoryEntry(
  session: Session,
  entryId: string,
  updates: { title?: unknown; query?: unknown; notes?: unknown },
): HistoryEntry | null {
  const entry = session.researchHistory.find((e) => e.id === entryId);
  if (!entry) return null;
  if (updates.title !== undefined) {
    const t = sanitizeText(updates.title, 140);
    if (t) entry.title = t;
  }
  if (updates.query !== undefined) entry.query = sanitizeText(updates.query, 1000);
  if (updates.notes !== undefined) entry.notes = sanitizeText(updates.notes, 2000);
  entry.updatedAt = Date.now();
  persistDb();
  return entry;
}

export function deleteHistoryEntry(session: Session, entryId: string): boolean {
  const idx = session.researchHistory.findIndex((e) => e.id === entryId);
  if (idx === -1) return false;
  session.researchHistory.splice(idx, 1);
  persistDb();
  return true;
}

export function recordGameResult(session: Session, game: string, score: number, maxScore: number) {
  const g = session.games[game] ?? { plays: 0, bestScore: 0 };
  g.plays += 1;
  g.bestScore = Math.max(g.bestScore, score);
  session.games[game] = g;
  const xpGain = Math.round((score / Math.max(1, maxScore)) * 40);
  awardXP(session, xpGain);
  session.events.push({ type: 'game_played', at: Date.now(), meta: { game, score, maxScore } });
  if (game === 'mission' && score >= maxScore && !session.badges.includes('mission_complete')) {
    session.badges.push('mission_complete');
  }
  if (game === 'mistake' && score >= Math.ceil(maxScore * 0.7) && !session.badges.includes('mistake_detective')) {
    session.badges.push('mistake_detective');
  }
  persistDb();
}

/* ---------- General Conversations ---------- */

export function listConversations(ownerId: string): Conversation[] {
  return [...conversations.values()]
    .filter((c) => c.ownerId === ownerId)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getConversation(id: string, ownerId: string): Conversation | undefined {
  const c = conversations.get(id);
  return c && c.ownerId === ownerId ? c : undefined;
}

export function createConversation(
  ownerId: string,
  title: string,
  language: LanguageCode,
  tutorId?: string | null,
): Conversation {
  const now = Date.now();
  const conv: Conversation = {
    id: crypto.randomUUID(),
    ownerId,
    title: sanitizeText(title, 80) || 'New Conversation',
    tutorId: tutorId ?? null,
    language: sanitizeLanguage(language),
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
  conversations.set(conv.id, conv);
  persistDb();
  return conv;
}

export function renameConversation(id: string, ownerId: string, title: string): Conversation | null {
  const c = getConversation(id, ownerId);
  if (!c) return null;
  const clean = sanitizeText(title, 80);
  if (clean) c.title = clean;
  c.updatedAt = Date.now();
  persistDb();
  return c;
}

export function deleteConversation(id: string, ownerId: string): boolean {
  const c = getConversation(id, ownerId);
  if (!c) return false;
  conversations.delete(id);
  persistDb();
  return true;
}

export function appendConversationMessage(
  conv: Conversation,
  msg: Omit<ConversationMessage, 'id' | 'createdAt'>,
): ConversationMessage {
  const full: ConversationMessage = {
    ...msg,
    id: crypto.randomUUID(),
    createdAt: Date.now(),
  };
  conv.messages.push(full);
  if (conv.messages.length === 1 && msg.role === 'user' && conv.title === 'New Conversation') {
    conv.title = msg.content.slice(0, 52) + (msg.content.length > 52 ? '…' : '');
  }
  conv.updatedAt = Date.now();
  persistDb();
  return full;
}

export function setMessageFeedback(
  conv: Conversation,
  msgId: string,
  feedback: 'up' | 'down' | null,
): boolean {
  const m = conv.messages.find((x) => x.id === msgId);
  if (!m) return false;
  m.feedback = feedback;
  persistDb();
  return true;
}

/* ---------- Custom AI Tutors ("My AI Tutors") ---------- */

export function listCustomTutors(ownerId: string): CustomTutor[] {
  return [...customTutors.values()]
    .filter((t) => t.ownerId === ownerId)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getCustomTutor(id: string, ownerId: string): CustomTutor | undefined {
  const t = customTutors.get(id);
  return t && t.ownerId === ownerId ? t : undefined;
}

export function createCustomTutor(
  ownerId: string,
  input: {
    name: string;
    avatar?: string;
    description?: string;
    subject: string;
    instructions: string;
    language?: LanguageCode;
    teachingStyle?: TeachingStyle;
  },
): CustomTutor {
  const now = Date.now();
  const tutor: CustomTutor = {
    id: crypto.randomUUID(),
    ownerId,
    name: sanitizeText(input.name, 60) || 'Custom Tutor',
    avatar: sanitizeText(input.avatar, 8) || '🎓',
    description: sanitizeText(input.description, 240),
    subject: sanitizeText(input.subject, 80) || 'General',
    instructions: sanitizeText(input.instructions, 2000),
    language: sanitizeLanguage(input.language),
    teachingStyle: input.teachingStyle ?? 'balanced',
    createdAt: now,
    updatedAt: now,
  };
  customTutors.set(tutor.id, tutor);
  persistDb();
  return tutor;
}

export function updateCustomTutor(
  id: string,
  ownerId: string,
  updates: Partial<{
    name: string;
    avatar: string;
    description: string;
    subject: string;
    instructions: string;
    language: LanguageCode;
    teachingStyle: TeachingStyle;
  }>,
): CustomTutor | null {
  const t = getCustomTutor(id, ownerId);
  if (!t) return null;
  if (updates.name !== undefined) t.name = sanitizeText(updates.name, 60) || t.name;
  if (updates.avatar !== undefined) t.avatar = sanitizeText(updates.avatar, 8) || t.avatar;
  if (updates.description !== undefined) t.description = sanitizeText(updates.description, 240);
  if (updates.subject !== undefined) t.subject = sanitizeText(updates.subject, 80) || t.subject;
  if (updates.instructions !== undefined) t.instructions = sanitizeText(updates.instructions, 2000);
  if (updates.language !== undefined) t.language = sanitizeLanguage(updates.language);
  if (updates.teachingStyle !== undefined) t.teachingStyle = updates.teachingStyle;
  t.updatedAt = Date.now();
  persistDb();
  return t;
}

export function deleteCustomTutor(id: string, ownerId: string): boolean {
  const t = getCustomTutor(id, ownerId);
  if (!t) return false;
  customTutors.delete(id);
  persistDb();
  return true;
}

/* ---------- Saved Learning ---------- */

export function listSavedItems(ownerId: string): SavedItem[] {
  return [...savedItems.values()]
    .filter((s) => s.ownerId === ownerId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function saveLearningItem(
  ownerId: string,
  title: string,
  content: string,
  conversationId?: string,
): SavedItem {
  const item: SavedItem = {
    id: crypto.randomUUID(),
    ownerId,
    title: sanitizeText(title, 120) || 'Saved Note',
    content: sanitizeText(content, 4000),
    conversationId,
    createdAt: Date.now(),
  };
  savedItems.set(item.id, item);
  persistDb();
  return item;
}

export function deleteSavedItem(id: string, ownerId: string): boolean {
  const item = savedItems.get(id);
  if (!item || item.ownerId !== ownerId) return false;
  savedItems.delete(id);
  persistDb();
  return true;
}

/* ---------- Dynamic Quizzes ---------- */

export function saveQuiz(quiz: DynamicQuiz): DynamicQuiz {
  quizzes.set(quiz.id, quiz);
  persistDb();
  return quiz;
}

export function listQuizzes(ownerId: string): DynamicQuiz[] {
  return [...quizzes.values()]
    .filter((q) => q.ownerId === ownerId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function recordQuizCompletion(
  quizId: string,
  ownerId: string,
  score: number,
  session?: Session,
): DynamicQuiz | null {
  const q = quizzes.get(quizId);
  if (!q || q.ownerId !== ownerId) return null;
  q.score = score;
  q.completedAt = Date.now();
  if (session) {
    const xpGain = Math.round((score / Math.max(1, q.questions.length)) * 50);
    awardXP(session, xpGain);
  }
  persistDb();
  return q;
}

/* ---------- Aggregate Analytics ---------- */

export function aggregateAnalytics() {
  const all = [...sessions.values()];
  const completed = all.filter((s) => s.run.completed);
  const labels: Record<string, number> = {};
  const languageDistribution: Record<string, number> = {};
  for (const s of all) {
    languageDistribution[s.language ?? 'en'] = (languageDistribution[s.language ?? 'en'] ?? 0) + 1;
  }
  for (const s of completed) {
    const l = s.run.understandingLabel ?? 'unknown';
    labels[l] = (labels[l] ?? 0) + 1;
  }
  const hintUsage = all.reduce((acc, s) => acc + s.run.hintsUsed, 0);
  const clarifications = all.filter((s) => s.run.clarificationUsed).length;
  const gamePlays: Record<string, number> = {};
  for (const s of all) {
    for (const [g, v] of Object.entries(s.games)) {
      gamePlays[g] = (gamePlays[g] ?? 0) + v.plays;
    }
  }
  const injectionAttempts = all.reduce(
    (acc, s) => acc + s.events.filter((e) => e.type === 'injection_attempt').length,
    0,
  );
  return {
    note: 'Anonymous & synthetic demo analytics only. No personal data is collected.',
    totalSessions: all.length,
    totalConversations: conversations.size,
    totalCustomTutors: customTutors.size,
    totalDynamicQuizzes: quizzes.size,
    completedRuns: completed.length,
    completionRate: all.length ? completed.length / all.length : 0,
    totalHintsUsed: hintUsage,
    avgHintsPerCompletedRun: completed.length ? hintUsage / completed.length : 0,
    clarificationQuestionsUsed: clarifications,
    understandingLabelDistribution: labels,
    languageDistribution,
    gameParticipation: gamePlays,
    injectionAttemptsBlocked: injectionAttempts,
    totalXPAwarded: all.reduce((a, s) => a + s.xp, 0),
  };
}

/* ---------- AI Search & Deep Research Reports ---------- */

export function saveResearchReport(r: ResearchReport): ResearchReport {
  researchReports.set(r.id, r);
  persistDb();
  return r;
}

export function getResearchReport(id: string): ResearchReport | undefined {
  return researchReports.get(id);
}

export function listResearchReports(ownerId: string): ResearchReport[] {
  return [...researchReports.values()]
    .filter((r) => r.ownerId === ownerId)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 50);
}

export function deleteResearchReport(id: string): boolean {
  const ok = researchReports.delete(id);
  if (ok) persistDb();
  return ok;
}
