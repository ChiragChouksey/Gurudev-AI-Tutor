import React, { useEffect, useState } from 'react';
import Onboarding from './components/Onboarding';
import Dashboard from './components/Dashboard';
import TutorRoom from './components/TutorRoom';
import Games from './components/Games';
import Analytics from './components/Analytics';
import { universeById } from './universes';
import { createSession, fetchSession, getStored, storeSession, health } from './api';
import { SessionInfo, TutorResponse } from './types';
import { sttSupported } from './hooks/useSpeech';

type View = 'onboard' | 'dashboard' | 'tutor' | 'games' | 'analytics';

export default function App() {
  const [view, setView] = useState<View>('onboard');
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [theme, setTheme] = useState('minimal');
  const [provider, setProvider] = useState('…');
  const [demoMode, setDemoMode] = useState(false);
  const [lastResp, setLastResp] = useState<TutorResponse | null>(null);

  useEffect(() => {
    health().then((h) => { setProvider(h.ai_provider); setDemoMode(h.demo_mode); })
      .catch(() => { setProvider('server offline'); setDemoMode(true); });
    const stored = getStored();
    if (stored) {
      fetchSession(stored.session_id)
        .then((s) => { setSession(s); setTheme(s.theme); setView('dashboard'); })
        .catch(() => storeSession(null));
    }
  }, []);

  const pick = async (universe: string, interaction: 'text' | 'voice') => {
    const res = await createSession(universe, interaction);
    setTheme(res.theme);
    setSession(null);
    setView('dashboard');
  };

  const refresh = async () => {
    const stored = getStored();
    if (!stored) return;
    try { setSession(await fetchSession(stored.session_id)); } catch { /* keep old */ }
  };

  const switchUniverse = async () => {
    // Changing universe starts a fresh anonymous session in the new world.
    storeSession(null);
    setSession(null);
    setView('onboard');
  };

  const u = universeById(theme);

  return (
    <div className="app" data-universe={theme}>
      <header className="topbar">
        <div className="logo">Teach, <span>Don't Tell</span></div>
        <div className="spacer" />
        {session && (
          <>
            <span className="chip">🪐 {u.name}</span>
            <span className="chip">⭐ <b>{session.xp}</b> XP</span>
            <span className="chip">🔥 <b>{session.streak_days}</b></span>
            <button className="btn small ghost" onClick={() => setView('analytics')}>📊 Analytics</button>
          </>
        )}
      </header>

      <main className="main">
        {view === 'onboard' && (
          <Onboarding
            onPick={pick}
            voiceSupported={sttSupported()}
            provider={provider}
            demoMode={demoMode}
          />
        )}

        {view === 'dashboard' && session && (
          <Dashboard
            session={session}
            universe={theme}
            provider={provider}
            onContinue={() => setView('tutor')}
            onNewRun={async () => { await fetch(`/api/session/${session.session_id}/reset`, { method: 'POST' }); await refresh(); setView('tutor'); }}
            onGames={() => setView('games')}
            onChangeUniverse={switchUniverse}
          />
        )}

        {view === 'tutor' && session && (
          <TutorRoom
            sessionId={session.session_id}
            universe={theme}
            companionName={u.companion}
            initialHistory={session.history ?? []}
            runCompleted={session.run.completed || lastResp?.run_completed === true}
            demoMode={demoMode}
            onRunChanged={(r) => { setLastResp(r); void refresh(); }}
            onReset={() => { setLastResp(null); void refresh(); }}
          />
        )}

        {view === 'games' && session && (
          <Games
            sessionId={session.session_id}
            universe={theme}
            badges={session.badges}
            streakDays={session.streak_days}
            games={session.games}
            onExit={() => { void refresh(); setView('dashboard'); }}
            onXp={() => void refresh()}
          />
        )}

        {view === 'analytics' && <Analytics />}
      </main>
    </div>
  );
}
