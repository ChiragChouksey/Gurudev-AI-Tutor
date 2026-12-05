import React, { useState } from 'react';
import { Conversation, DynamicQuiz, LanguageCode, QuizDifficulty } from '../types';
import { completeQuiz, generateQuiz } from '../api';
import Games from './Games';

interface Props {
  sessionId: string;
  universe: string;
  language: LanguageCode;
  conversations: Conversation[];
  initialConversationId?: string | null;
  quizzes: DynamicQuiz[];
  onQuizCreated: (q: DynamicQuiz) => void;
  onQuizCompleted: (q: DynamicQuiz) => void;
  onXpRefresh: () => void;
  badges: string[];
  streakDays: number;
  games: Record<string, { plays: number; bestScore: number }>;
  onStartChat: () => void;
}

export default function DynamicGames({
  sessionId,
  universe,
  language,
  conversations,
  initialConversationId,
  quizzes,
  onQuizCreated,
  onQuizCompleted,
  onXpRefresh,
  badges,
  streakDays,
  games,
  onStartChat,
}: Props) {
  const discussedConvs = conversations.filter((c) => c.messages.some((m) => m.role === 'user'));
  const [tab, setTab] = useState<'dynamic' | 'binary'>('dynamic');
  const [selectedConvId, setSelectedConvId] = useState<string>(
    initialConversationId && discussedConvs.some((c) => c.id === initialConversationId)
      ? initialConversationId
      : discussedConvs[0]?.id ?? '',
  );
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('medium');
  const [activeQuiz, setActiveQuiz] = useState<DynamicQuiz | null>(quizzes[0] ?? null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!selectedConvId) {
      setErr('Start a learning conversation first so quizzes match what you actually studied.');
      return;
    }
    setErr(null);
    setBusy(true);
    try {
      const { quiz } = await generateQuiz(selectedConvId, difficulty, language);
      onQuizCreated(quiz);
      setActiveQuiz(quiz);
      setAnswers({});
      setSubmitted(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not generate quiz.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async () => {
    if (!activeQuiz || submitted) return;
    const score = activeQuiz.questions.reduce(
      (acc, q) => acc + (answers[q.id] === q.correctIndex ? 1 : 0),
      0,
    );
    setSubmitted(true);
    try {
      const { quiz } = await completeQuiz(activeQuiz.id, score, sessionId);
      onQuizCompleted(quiz);
      onXpRefresh();
    } catch {
      /* local result still shown */
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Games &amp; Practice</h2>
          <p className="muted-sm">
            Generate practice quizzes directly from your conversations, or play the Binary Search challenge suite.
          </p>
        </div>
        <div className="tab-switch">
          <button
            type="button"
            className={`tab-btn ${tab === 'dynamic' ? 'active' : ''}`}
            onClick={() => setTab('dynamic')}
          >
            ◈ Conversation Quizzes
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'binary' ? 'active' : ''}`}
            onClick={() => setTab('binary')}
          >
            ⌖ Binary Search Games
          </button>
        </div>
      </div>

      {tab === 'binary' ? (
        <Games
          sessionId={sessionId}
          universe={universe}
          badges={badges}
          streakDays={streakDays}
          games={games}
          onExit={() => setTab('dynamic')}
          onXp={onXpRefresh}
        />
      ) : discussedConvs.length === 0 ? (
        <div className="panel-card empty-state">
          <h3>Discuss a Topic First</h3>
          <p className="muted-sm">
            To guarantee quizzes match what you are actually learning (and never show unrelated questions),
            start a conversation in New Chat first.
          </p>
          <button type="button" className="btn-primary" onClick={onStartChat}>
            Start a Learning Chat →
          </button>
        </div>
      ) : (
        <>
          <div className="panel-card" style={{ marginBottom: 16 }}>
            <div className="quiz-controls">
              <div style={{ flex: 1, minWidth: 200 }}>
                <label className="field-label" htmlFor="quiz-conv">Topic Conversation</label>
                <select
                  id="quiz-conv"
                  className="input-field"
                  value={selectedConvId}
                  onChange={(e) => setSelectedConvId(e.target.value)}
                >
                  {discussedConvs.map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="quiz-diff">Difficulty</label>
                <select
                  id="quiz-diff"
                  className="input-field"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as QuizDifficulty)}
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
              <div style={{ alignSelf: 'flex-end' }}>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={busy}
                  onClick={() => void handleGenerate()}
                >
                  {busy ? 'Generating…' : activeQuiz ? '↻ Regenerate Quiz' : 'Generate Quiz'}
                </button>
              </div>
            </div>
            {err && <div className="error-banner">{err}</div>}
          </div>

          {activeQuiz && (
            <div className="panel-card">
              <div className="panel-head">
                <div>
                  <h3 style={{ margin: 0 }}>{activeQuiz.topic}</h3>
                  <div className="muted-xs">
                    Difficulty: {activeQuiz.difficulty} · Language: {activeQuiz.language}
                    {activeQuiz.demoMode ? ' · Demo fallback quiz' : ''}
                  </div>
                </div>
                {submitted && (
                  <span className="score-pill">
                    Score:{' '}
                    {activeQuiz.questions.reduce(
                      (acc, q) => acc + (answers[q.id] === q.correctIndex ? 1 : 0),
                      0,
                    )}
                    /{activeQuiz.questions.length}
                  </span>
                )}
              </div>

              <div className="quiz-q-list">
                {activeQuiz.questions.map((q, qi) => {
                  const chosen = answers[q.id];
                  return (
                    <div key={q.id} className="quiz-item">
                      <div className="quiz-item-head">
                        <span className="type-badge">{q.type.toUpperCase()}</span>
                        <strong>Q{qi + 1}. {q.prompt}</strong>
                      </div>
                      <div className="quiz-opts">
                        {q.options.map((opt, oi) => {
                          let cls = 'quiz-opt';
                          if (submitted) {
                            if (oi === q.correctIndex) cls += ' correct';
                            else if (chosen === oi) cls += ' wrong';
                          } else if (chosen === oi) {
                            cls += ' selected';
                          }
                          return (
                            <button
                              type="button"
                              key={oi}
                              className={cls}
                              disabled={submitted}
                              onClick={() => setAnswers((a) => ({ ...a, [q.id]: oi }))}
                            >
                              {String.fromCharCode(65 + oi)}. {opt}
                            </button>
                          );
                        })}
                      </div>
                      {submitted && (
                        <div className="quiz-exp">
                          {chosen === q.correctIndex ? '✓ ' : '✕ '}
                          {q.explanation}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {!submitted && (
                <button
                  type="button"
                  className="btn-primary"
                  style={{ marginTop: 14 }}
                  disabled={Object.keys(answers).length < activeQuiz.questions.length}
                  onClick={() => void handleSubmit()}
                >
                  Check Answers
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
