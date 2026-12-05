import React from 'react';
import Companion from './Companion';
import { universeById } from '../universes';
import { LanguageCode, SessionInfo } from '../types';
import { t } from '../i18n';

interface Props {
  session: SessionInfo;
  universe: string;
  language: LanguageCode;
  provider: string;
  onContinue: () => void;
  onNewRun: () => void;
  onGames: () => void;
  onHistory: () => void;
  onSearch: () => void;
  onChangeUniverse: () => void;
  onOpenLogin: () => void;
}

const ALL_BADGES = [
  { id: 'first_steps', name: 'First Steps', icon: '👣' },
  { id: 'first_mission', name: 'First Mission', icon: '🎓' },
  { id: 'binary_explorer', name: 'Binary Search Explorer', icon: '🧭' },
  { id: 'hint_free', name: 'Hint-Free Success', icon: '🧠' },
  { id: 'mistake_detective', name: 'Mistake Detective', icon: '🔍' },
  { id: 'mission_complete', name: 'Mission Complete', icon: '🚀' },
  { id: 'game_player', name: 'Game Player', icon: '🎮' },
  { id: 'consistent_learner', name: 'Learning Consistency', icon: '🔥' },
];

export default function Dashboard({
  session,
  universe,
  language,
  provider,
  onContinue,
  onNewRun,
  onGames,
  onHistory,
  onSearch,
  onChangeUniverse,
  onOpenLogin,
}: Props) {
  const u = universeById(universe);
  const dict = t(language);
  const run = session.run;
  const gamesPlayed = Object.keys(session.games ?? {}).length;
  const totalGamePlays = Object.values(session.games ?? {}).reduce((a, g) => a + g.plays, 0);

  return (
    <div>
      <div className="grid-2">
        <div className="card" style={{ textAlign: 'center' }}>
          <Companion universe={universe} state={run.completed ? 'celebrating' : 'happy'} size={170} />
          <h3 style={{ marginTop: 4 }}>Hey there, cadet!</h3>
          <p style={{ color: 'var(--muted)', fontSize: 14, margin: '4px 0 12px' }}>
            {u.tagline} You&apos;re in the <b style={{ color: 'var(--accent)' }}>{u.name}</b> with {u.companion}.
          </p>
          <div style={{ marginBottom: 10 }}>
            {session.mobile ? (
              <span className="chip">📱 Verified: <b>{session.mobile}</b></span>
            ) : (
              <button className="btn small ghost" onClick={onOpenLogin}>
                📱 Sign in with Mobile OTP
              </button>
            )}
          </div>
          <div className="btn-row" style={{ justifyContent: 'center' }}>
            <button className="btn" onClick={onContinue}>
              {run.completed ? '▶ Review / New attempt' : `▶ ${dict.continueLearning}`}
            </button>
            <button className="btn ghost" onClick={onNewRun}>↺ {dict.newRun}</button>
            <button className="btn ghost" onClick={onGames}>🎮 {dict.practiceGames}</button>
            <button className="btn ghost" onClick={onSearch}>🔎 {dict.searchBtn}</button>
            <button className="btn ghost" onClick={onHistory}>
              📚 {dict.historyBtn} ({session.researchHistory?.length ?? 0})
            </button>
            <button className="btn ghost" onClick={onChangeUniverse}>🌀 {dict.switchUniverse}</button>
          </div>
        </div>

        <div>
          <div className="dash-grid">
            <div className="card stat"><div className="num">{session.xp}</div><div className="lbl">XP earned</div></div>
            <div className="card stat"><div className="num">{session.streak_days}🔥</div><div className="lbl">day streak</div></div>
            <div className="card stat"><div className="num">{gamesPlayed}</div><div className="lbl">games tried</div></div>
            <div className="card stat"><div className="num">{totalGamePlays}</div><div className="lbl">game plays</div></div>
          </div>

          <div className="card" style={{ marginTop: 14 }}>
            <h3>Current Run</h3>
            {run.completed ? (
              <>
                <div className="summary-box">
                  {run.summary ?? 'Run complete.'}
                  {run.nextStep && `\n\nNext step: ${run.nextStep}`}
                </div>
                <div style={{ marginTop: 8, fontSize: 13, color: 'var(--muted)' }}>
                  Understanding: <b style={{ color: 'var(--accent2)' }}>{(run.understandingLabel ?? 'reviewed').replace(/_/g, ' ')}</b>
                  {' · '}hints used: {run.hintsUsed}/2
                </div>
              </>
            ) : (
              <p style={{ color: 'var(--muted)', fontSize: 14, margin: 0 }}>
                Array <b>[3, 8, 12, 17, 23, 31, 38, 42, 56]</b>, target <b>31</b>.
                You have 3 attempts, up to 2 hints, and 1 clarification question.
              </p>
            )}
          </div>

          <div className="card" style={{ marginTop: 14 }}>
            <h3>Badges</h3>
            <div>
              {ALL_BADGES.map((b) => {
                const earned = session.badges?.includes(b.id);
                return (
                  <span key={b.id} className={`badge-chip ${earned ? '' : 'locked'}`} title={earned ? 'Earned!' : 'Locked — keep learning!'}>
                    {b.icon} {b.name}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <div className="footer-note">
        AI provider: {provider} · persisted session store
      </div>
    </div>
  );
}
