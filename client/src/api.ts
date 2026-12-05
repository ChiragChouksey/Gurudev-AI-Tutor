import {
  ResearchReport,
  Conversation,
  ConversationMessage,
  CustomTutor,
  DynamicQuiz,
  HistoryEntry,
  LanguageCode,
  QuizDifficulty,
  SavedItem,
  SessionInfo,
  SyntheticAccount,
  TeachingStyle,
  TutorResponse,
} from './types';

const LS_KEY = 'aitutor_session_v2';

export interface StoredSession {
  session_id: string;
  owner_id: string;
  theme: string;
  language: LanguageCode;
  interaction: 'text' | 'voice';
}

export function getStored(): StoredSession | null {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}

export function storeSession(s: StoredSession | null) {
  if (s) localStorage.setItem(LS_KEY, JSON.stringify(s));
  else localStorage.removeItem(LS_KEY);
}

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

async function req<T>(path: string, init?: RequestInit, ownerId?: string): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const resolvedOwner = ownerId ?? getStored()?.owner_id;
  if (resolvedOwner) headers['x-owner-id'] = resolvedOwner;
  const res = await fetch(`${API_BASE}/api${path}`, {
    ...init,
    headers: { ...headers, ...(init?.headers as Record<string, string> | undefined) },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

/* ---------- Anonymous / Synthetic Demo Entry ---------- */
export async function enterAccount(
  mode: 'guest' | 'demo' | 'create',
  displayName?: string,
  language: LanguageCode = 'en',
): Promise<{ account: SyntheticAccount; session: SessionInfo }> {
  const data = await req<{ ok: boolean; account: SyntheticAccount; session: SessionInfo }>(
    '/auth/enter',
    {
      method: 'POST',
      body: JSON.stringify({ mode, display_name: displayName, language }),
    },
  );
  storeSession({
    session_id: data.session.session_id,
    owner_id: data.account.id,
    theme: data.session.theme,
    language: data.session.language,
    interaction: data.session.interaction,
  });
  return { account: data.account, session: data.session };
}

/* ---------- Binary Search Sessions ---------- */
export async function createSession(
  theme: string,
  interaction: 'text' | 'voice',
  language: LanguageCode = 'en',
  ownerId?: string,
): Promise<SessionInfo> {
  const data = await req<SessionInfo>('/session', {
    method: 'POST',
    body: JSON.stringify({ theme, interaction, language, owner_id: ownerId }),
  });
  storeSession({
    session_id: data.session_id,
    owner_id: data.owner_id ?? ownerId ?? data.session_id,
    theme: data.theme,
    language: data.language ?? language,
    interaction: data.interaction ?? interaction,
  });
  return data;
}

async function recreateSession(): Promise<SessionInfo> {
  const stored = getStored();
  return createSession(
    stored?.theme ?? 'minimal',
    stored?.interaction ?? 'text',
    stored?.language ?? 'en',
    stored?.owner_id,
  );
}

function isSessionGone(err: unknown): boolean {
  return err instanceof Error && /session not found/i.test(err.message);
}

export async function fetchSession(id: string): Promise<SessionInfo> {
  try {
    return await req<SessionInfo>(`/session/${id}`);
  } catch (err) {
    if (!isSessionGone(err)) throw err;
    // Serverless cold start may have dropped the in-memory session — recreate transparently.
    return recreateSession();
  }
}

export async function updatePreferences(
  id: string,
  updates: { theme?: string; language?: LanguageCode; interaction?: 'text' | 'voice' },
): Promise<SessionInfo> {
  const data = await req<SessionInfo>(`/session/${id}/preferences`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
  storeSession({
    session_id: data.session_id,
    owner_id: data.owner_id ?? getStored()?.owner_id ?? data.session_id,
    theme: data.theme,
    language: data.language,
    interaction: data.interaction,
  });
  return data;
}

export async function sendMessage(id: string, message: string): Promise<TutorResponse> {
  try {
    return await req<TutorResponse>(`/session/${id}/message`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  } catch (err) {
    if (!isSessionGone(err)) throw err;
    const fresh = await recreateSession();
    return req<TutorResponse>(`/session/${fresh.session_id}/message`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  }
}

export async function resetRun(id: string) {
  try {
    return await req<{ ok: boolean; message: string }>(`/session/${id}/reset`, { method: 'POST' });
  } catch (err) {
    if (!isSessionGone(err)) throw err;
    const fresh = await recreateSession();
    return req<{ ok: boolean; message: string }>(`/session/${fresh.session_id}/reset`, { method: 'POST' });
  }
}

export async function recordGame(
  id: string,
  game: string,
  score: number,
  maxScore: number,
): Promise<{ ok: boolean; xp: number; badges: string[] }> {
  return req(`/session/${id}/game`, {
    method: 'POST',
    body: JSON.stringify({ game, score, max_score: maxScore }),
  });
}

/* ---------- General Conversations ---------- */
export async function listConversations() {
  return req<{ conversations: Conversation[] }>('/conversations');
}

export async function createConversation(title: string, language: LanguageCode, tutorId?: string | null) {
  return req<{ conversation: Conversation }>('/conversations', {
    method: 'POST',
    body: JSON.stringify({ title, language, tutor_id: tutorId }),
  });
}

export async function renameConversation(id: string, title: string) {
  return req<{ conversation: Conversation }>(`/conversations/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ title }),
  });
}

export async function deleteConversation(id: string) {
  return req<{ ok: boolean }>(`/conversations/${id}`, { method: 'DELETE' });
}

export async function sendConversationMessage(
  id: string,
  payload: { message: string; language?: LanguageCode; mode?: 'guide' | 'direct'; attachment_text?: string; attachment_name?: string },
) {
  return req<{ conversation: Conversation; userMessage: ConversationMessage; assistantMessage: ConversationMessage }>(
    `/conversations/${id}/message`,
    { method: 'POST', body: JSON.stringify(payload) },
  );
}

export async function regenerateConversation(id: string, mode?: 'guide' | 'direct') {
  return req<{ conversation: Conversation; assistantMessage: ConversationMessage }>(
    `/conversations/${id}/regenerate`,
    { method: 'POST', body: JSON.stringify({ mode }) },
  );
}

export async function sendMessageFeedback(convId: string, msgId: string, feedback: 'up' | 'down' | null) {
  return req<{ ok: boolean }>(`/conversations/${convId}/messages/${msgId}/feedback`, {
    method: 'POST',
    body: JSON.stringify({ feedback }),
  });
}

/* ---------- Custom AI Tutors ---------- */
export async function listTutors() {
  return req<{ tutors: CustomTutor[] }>('/tutors');
}

export async function createTutor(payload: {
  name: string;
  avatar?: string;
  description?: string;
  subject: string;
  instructions: string;
  language?: LanguageCode;
  teaching_style?: TeachingStyle;
}) {
  return req<{ tutor: CustomTutor }>('/tutors', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateTutor(
  id: string,
  payload: Partial<{
    name: string;
    avatar: string;
    description: string;
    subject: string;
    instructions: string;
    language: LanguageCode;
    teaching_style: TeachingStyle;
  }>,
) {
  return req<{ tutor: CustomTutor }>(`/tutors/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export async function deleteTutor(id: string) {
  return req<{ ok: boolean }>(`/tutors/${id}`, { method: 'DELETE' });
}

/* ---------- Saved Learning ---------- */
export async function listSaved() {
  return req<{ items: SavedItem[] }>('/saved');
}

export async function saveItem(title: string, content: string, conversationId?: string) {
  return req<{ item: SavedItem }>('/saved', {
    method: 'POST',
    body: JSON.stringify({ title, content, conversation_id: conversationId }),
  });
}

export async function deleteSaved(id: string) {
  return req<{ ok: boolean }>(`/saved/${id}`, { method: 'DELETE' });
}

/* ---------- Dynamic Quizzes ---------- */
export async function listQuizzes() {
  return req<{ quizzes: DynamicQuiz[] }>('/quizzes');
}

export async function generateQuiz(conversationId: string, difficulty: QuizDifficulty, language: LanguageCode) {
  return req<{ quiz: DynamicQuiz }>('/quizzes/generate', {
    method: 'POST',
    body: JSON.stringify({ conversation_id: conversationId, difficulty, language }),
  });
}

export async function completeQuiz(quizId: string, score: number, sessionId?: string) {
  return req<{ quiz: DynamicQuiz; xp: number | null }>(`/quizzes/${quizId}/complete`, {
    method: 'POST',
    body: JSON.stringify({ score, session_id: sessionId }),
  });
}

/* ---------- Research History ---------- */
export async function createHistoryEntry(id: string, payload: { title: string; query: string; notes: string }) {
  return req<{ entry: HistoryEntry }>(`/session/${id}/history`, { method: 'POST', body: JSON.stringify(payload) });
}

export async function editHistoryEntry(
  id: string,
  entryId: string,
  payload: { title?: string; query?: string; notes?: string },
) {
  return req<{ entry: HistoryEntry }>(`/session/${id}/history/${entryId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function removeHistoryEntry(id: string, entryId: string) {
  return req<{ ok: boolean }>(`/session/${id}/history/${entryId}`, { method: 'DELETE' });
}

export async function fetchAnalytics() {
  return req<Record<string, unknown>>('/analytics');
}

export async function health() {
  return req<{ ok: boolean; ai_provider: string; demo_mode: boolean }>('/health');
}

/* ---------- AI Search & Deep Research ---------- */
export async function listResearch() {
  return req<{ reports: ResearchReport[] }>('/research');
}

export async function getResearch(id: string) {
  return req<{ report: ResearchReport }>(`/research/${id}`);
}

export async function deleteResearch(id: string) {
  return req<{ ok: boolean }>(`/research/${id}`, { method: 'DELETE' });
}

export async function quickResearch(query: string, language: LanguageCode, level?: string) {
  return req<{ report: ResearchReport }>('/research/quick', {
    method: 'POST',
    body: JSON.stringify({ query, language, level }),
  });
}

export interface ResearchProgress {
  label: string;
  detail?: string;
}

export async function deepResearch(
  query: string,
  language: LanguageCode,
  level: string | undefined,
  onStep: (s: ResearchProgress) => void,
): Promise<ResearchReport> {
  const stored = getStored();
  const res = await fetch(`${API_BASE}/api/research/deep`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(stored?.owner_id ? { 'x-owner-id': stored.owner_id } : {}),
    },
    body: JSON.stringify({ query, language, level }),
  });
  if (!res.ok || !res.body) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error ?? `Request failed (${res.status})`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let report: ResearchReport | null = null;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';
    for (const ev of events) {
      const eventMatch = ev.match(/^event: (\w+)/m);
      const dataMatch = ev.match(/^data: (.+)$/m);
      if (!eventMatch || !dataMatch) continue;
      const evt = eventMatch[1];
      const payload = JSON.parse(dataMatch[1]) as Record<string, unknown>;
      if (evt === 'step') onStep(payload as unknown as ResearchProgress);
      else if (evt === 'done') report = (payload as { report: ResearchReport }).report;
      else if (evt === 'error') throw new Error(String(payload.error ?? 'Deep research failed'));
    }
  }
  if (!report) throw new Error('Research stream ended without a report.');
  return report;
}

export async function researchFollowup(id: string, question: string) {
  return req<{ text: string; demoMode: boolean }>(`/research/${id}/followup`, {
    method: 'POST',
    body: JSON.stringify({ question }),
  });
}
