import { describe, it, expect } from 'vitest';
import { createSession, getSession, resetRun, recordGameResult, aggregateAnalytics } from '../src/store.js';
import { freshRun } from '../src/tutor.js';

describe('session store', () => {
  it('creates anonymous sessions with no PII', () => {
    const s = createSession('anime', 'voice');
    expect(s.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(s.theme).toBe('anime');
    expect(s.interaction).toBe('voice');
    expect(s.run).toEqual(freshRun());
    expect(JSON.stringify(s)).not.toMatch(/email|phone|name.*:/i);
  });

  it('resetRun restores a pristine run state (M6 support)', () => {
    const s = createSession('minimal', 'text');
    s.run.learnerTurns = 3;
    s.run.hintsUsed = 2;
    s.run.completed = true;
    s.history.push({ role: 'learner', text: 'x', at: 1 });
    resetRun(s);
    expect(s.run).toEqual(freshRun());
    expect(s.history).toHaveLength(0);
  });

  it('recordGameResult accumulates plays and best score', () => {
    const s = createSession('robot', 'text');
    recordGameResult(s, 'quiz', 5, 8);
    recordGameResult(s, 'quiz', 7, 8);
    expect(s.games.quiz.plays).toBe(2);
    expect(s.games.quiz.bestScore).toBe(7);
    expect(s.xp).toBeGreaterThan(0);
  });

  it('aggregateAnalytics returns anonymous totals', () => {
    const s = createSession('cartoon', 'text');
    s.run.completed = true;
    s.run.understandingLabel = 'strong_understanding';
    recordGameResult(s, 'treasure', 8, 10);
    const a = aggregateAnalytics() as {
      totalSessions: number; completedRuns: number;
      gameParticipation: Record<string, number>;
      understandingLabelDistribution: Record<string, number>;
    };
    expect(a.totalSessions).toBeGreaterThanOrEqual(1);
    expect(a.completedRuns).toBeGreaterThanOrEqual(1);
    expect(a.gameParticipation.treasure).toBeGreaterThanOrEqual(1);
    expect(a.understandingLabelDistribution.strong_understanding).toBeGreaterThanOrEqual(1);
  });
});
