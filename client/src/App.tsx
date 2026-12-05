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
  const [bootError, setBootError] = useState<string | null>(null);

  // H1: put the theme on <html> so CSS variables cover body/background too,
  // not just the .app subtree.
  useEffect(() => {
    document.documentElement.dataset.universe = theme;
  }, [theme]);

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
    setBootError(null);
    try {
      const res = await createSession(universe, interaction);
      setTheme(res.theme);
      // C1: fetch the full session before rendering the dashboard.
      const full = await fetchSession(res.session_id);
      setSession(full);
      setLastResp(null);
      setView('dashboard');
    } catch (e) {
      storeSession(null);
      setBootError(
        `Couldn't reach the server (${e instanceof Error ? e.message : 'unknown error'}). ` +
        'Make sure `npm run dev:server` is running, then try again.',
      );
    }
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
    setLastResp(null);
    setView('onboard');
  };

  const goBack = () => { void refresh(); setView('dashboard'); };

  const u = universeById(theme);

  return (
    <div className="app" data-universe={theme}>
      <header className="topbar">
        <div className="logo">Teach, <span>Don't Tell</span></div>
        <div className="spacer" />
        {session && view !== 'onboard' && view !== 'analytics' && (
          <button className="btn small ghost topbar-back" onClick={goBack}>← Dashboard</button>
        )}
        {session && (
          <>
            <span className="chip topbar-hide-sm">🪐 {u.name}</span>
            <span className="chip">⭐ <b>{session.xp}</b> XP</span>
            <span className="chip topbar-hide-sm">🔥 <b>{session.streak_days}</b></span>
            <button className="btn small ghost" onClick={() => setView(view === 'analytics' ? 'dashboard' : 'analytics')}>
              {view === 'analytics' ? '← Back' : '📊 Analytics'}
            </button>
          </>
        )}
      </header>

      <main className="main">
        {bootError && <div className="notice">{bootError}</div>}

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
            onNewRun={async () => {
              try {
                const res = await fetch(`/api/session/${session.session_id}/reset`, { method: 'POST' });
                if (!res.ok) throw new Error('reset failed');
                setLastResp(null);
                await refresh();
                setView('tutor');
              } catch {
                setBootError('Could not start a new run — is the server running?');
              }
            }}
            onGames={() => setView('games')}
            onChangeUniverse={switchUniverse}
          />
        )}

        {view === 'tutor' && session && (
          <TutorRoom
            key={session.session_id}
            sessionId={session.session_id}
            universe={theme}
            companionName={u.companion}
            initialHistory={session.history ?? []}
            initialRun={session.run}
            interaction={session.interaction ?? 'text'}
            runCompleted={session.run.completed || lastResp?.run_completed === true}
            demoMode={demoMode}
            onRunChanged={(r) => { setLastResp(r); void refresh(); }}
            onReset={() => { setLastResp(null); void refresh(); }}
            onExit={goBack}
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
