import { Session } from './types.js';
import { freshRun, awardXP, updateBadges } from './tutor.js';

const sessions = new Map<string, Session>();

export function createSession(theme: string, interaction: 'text' | 'voice'): Session {
  const id = crypto.randomUUID();
  const today = new Date().toISOString().slice(0, 10);
  const session: Session = {
    id,
    theme,
    interaction,
    createdAt: Date.now(),
    run: freshRun(),
    history: [],
    xp: 0,
    streakDays: 1,
    lastActiveDay: today,
    badges: [],
    games: {},
    events: [{ type: 'session_created', at: Date.now(), meta: { theme } }],
  };
  updateBadges(session);
  sessions.set(id, session);
  return session;
}

export function getSession(id: string): Session | undefined {
  return sessions.get(id);
}

export function resetRun(session: Session) {
  session.run = freshRun();
  session.history = [];
  session.events.push({ type: 'run_reset', at: Date.now() });
}

export function recordGameResult(
  session: Session,
  game: string,
  score: number,
  maxScore: number,
) {
  const g = session.games[game] ?? { plays: 0, bestScore: 0 };
  g.plays += 1;
  g.bestScore = Math.max(g.bestScore, score);
  session.games[game] = g;
  const xpGain = Math.round((score / Math.max(1, maxScore)) * 40);
  awardXP(session, xpGain);
  session.events.push({
    type: 'game_played',
    at: Date.now(),
    meta: { game, score, maxScore },
  });
  if (game === 'mission' && score >= maxScore) {
    if (!session.badges.includes('mission_complete')) session.badges.push('mission_complete');
  }
  if (game === 'mistake' && score >= Math.ceil(maxScore * 0.7)) {
    if (!session.badges.includes('mistake_detective')) session.badges.push('mistake_detective');
  }
}

// --- Anonymous aggregate analytics (no PII, no per-user exposure) ---
export function aggregateAnalytics() {
  const all = [...sessions.values()];
  const completed = all.filter((s) => s.run.completed);
  const labels: Record<string, number> = {};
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
    note: 'Anonymous aggregate demo analytics. Sessions are random UUIDs with no personal data.',
    totalSessions: all.length,
    completedRuns: completed.length,
    completionRate: all.length ? completed.length / all.length : 0,
    totalHintsUsed: hintUsage,
    avgHintsPerCompletedRun: completed.length ? hintUsage / completed.length : 0,
    clarificationQuestionsUsed: clarifications,
    understandingLabelDistribution: labels,
    gameParticipation: gamePlays,
    injectionAttemptsBlocked: injectionAttempts,
    totalXPAwarded: all.reduce((a, s) => a + s.xp, 0),
  };
}
