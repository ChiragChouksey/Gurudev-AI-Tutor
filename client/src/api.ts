import { TutorResponse, SessionInfo } from './types';

const LS_KEY = 'aitutor_session_v1';

interface StoredSession {
  session_id: string;
  theme: string;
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

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function createSession(theme: string, interaction: 'text' | 'voice') {
  const data = await req<{ session_id: string; theme: string; provider: string }>(
    '/session',
    { method: 'POST', body: JSON.stringify({ theme, interaction }) },
  );
  const stored: StoredSession = {
    session_id: data.session_id,
    theme: data.theme,
    interaction,
  };
  storeSession(stored);
  return { ...data, stored };
}

export async function fetchSession(id: string): Promise<SessionInfo> {
  return req<SessionInfo>(`/session/${id}`);
}

export async function sendMessage(id: string, message: string): Promise<TutorResponse> {
  return req<TutorResponse>(`/session/${id}/message`, {
    method: 'POST',
    body: JSON.stringify({ message }),
  });
}

export async function resetRun(id: string) {
  return req<{ ok: boolean; message: string }>(`/session/${id}/reset`, { method: 'POST' });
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

export async function fetchAnalytics() {
  return req<Record<string, unknown>>('/analytics');
}

export async function health() {
  return req<{ ok: boolean; ai_provider: string; demo_mode: boolean }>('/health');
}
