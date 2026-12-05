import React, { useEffect, useState } from 'react';
import WelcomePage from './components/WelcomePage';
import Sidebar, { NavSection } from './components/Sidebar';
import AiHome from './components/AiHome';
import ResearchView from './components/ResearchView';
import UniverseSelect from './components/UniverseSelect';
import TutorsView from './components/TutorsView';
import DynamicGames from './components/DynamicGames';
import TutorRoom from './components/TutorRoom';
import Analytics from './components/Analytics';
import {
  LearningHistoryView,
  ProfileView,
  SavedLearningView,
  SettingsView,
} from './components/SavedAndSettings';
import { UNIVERSES, universeById } from './universes';
import {
  createConversation,
  deleteConversation,
  deleteSaved,
  fetchSession,
  getStored,
  health,
  listConversations,
  listQuizzes,
  listSaved,
  listTutors,
  renameConversation,
  saveItem,
  sendConversationMessage,
  sendMessageFeedback,
  regenerateConversation,
  storeSession,
  updatePreferences,
} from './api';
import {
  Conversation,
  CustomTutor,
  DynamicQuiz,
  LanguageCode,
  SavedItem,
  SessionInfo,
  SyntheticAccount,
  TutorResponse,
} from './types';

export default function App() {
  const [entered, setEntered] = useState(false);
  const [awaitingUniverse, setAwaitingUniverse] = useState(false);
  const [section, setSection] = useState<NavSection>('home');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [account, setAccount] = useState<SyntheticAccount | null>(null);
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [theme, setTheme] = useState('minimal');
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [provider, setProvider] = useState('…');
  const [demoMode, setDemoMode] = useState(false);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [activeTutor, setActiveTutor] = useState<CustomTutor | null>(null);
  const [tutors, setTutors] = useState<CustomTutor[]>([]);
  const [savedItems, setSavedItems] = useState<SavedItem[]>([]);
  const [quizzes, setQuizzes] = useState<DynamicQuiz[]>([]);
  const [quizConvId, setQuizConvId] = useState<string | null>(null);
  const [lastBsResp, setLastBsResp] = useState<TutorResponse | null>(null);
  const [lastReplyMode, setLastReplyMode] = useState<'guide' | 'direct'>('guide');

  useEffect(() => {
    document.documentElement.setAttribute('data-universe', theme);
  }, [theme]);

  const loadWorkspaceData = async () => {
    try {
      const [cRes, tRes, sRes, qRes] = await Promise.all([
        listConversations(),
        listTutors(),
        listSaved(),
        listQuizzes(),
      ]);
      setConversations(cRes.conversations);
      setTutors(tRes.tutors);
      setSavedItems(sRes.items);
      setQuizzes(qRes.quizzes);
    } catch {
      /* ignore partial load failure */
    }
  };

  useEffect(() => {
    health()
      .then((h) => { setProvider(h.ai_provider); setDemoMode(h.demo_mode); })
      .catch(() => { setProvider('server offline'); setDemoMode(true); });

    const stored = getStored();
    if (stored) {
      fetchSession(stored.session_id)
        .then(async (s) => {
          setSession(s);
          setAccount(s.account ?? null);
          setTheme(s.theme);
          setLanguage(s.language ?? 'en');
          setEntered(true);
          await loadWorkspaceData();
        })
        .catch(() => storeSession(null));
    }
  }, []);

  const handleEnter = async (acct: SyntheticAccount, sess: SessionInfo) => {
    setAccount(acct);
    setSession(sess);
    setTheme(sess.theme);
    setLanguage(sess.language ?? 'en');
    // Journey: landing → universe selection → workspace
    setAwaitingUniverse(true);
  };

  const handlePickUniverse = async (universeId: string) => {
    if (!session) return;
    try {
      const updated = await updatePreferences(session.session_id, { theme: universeId });
      setSession(updated);
      setTheme(universeId);
    } catch {
      setTheme(universeId); // still apply locally if persistence fails
    }
    setAwaitingUniverse(false);
    setEntered(true);
    setSection('home');
    await loadWorkspaceData();
  };

  const refreshSession = async () => {
    if (!session) return;
    try {
      const s = await fetchSession(session.session_id);
      setSession(s);
    } catch {
      /* keep current */
    }
  };

  const handleLanguageChange = async (lang: LanguageCode) => {
    setLanguage(lang);
    if (session) {
      try {
        const updated = await updatePreferences(session.session_id, { language: lang });
        setSession(updated);
      } catch {
        /* keep local */
      }
    }
  };

  const handlePreferencesUpdate = async (updates: {
    language?: LanguageCode;
    theme?: string;
    interaction?: 'text' | 'voice';
  }) => {
    if (updates.language) setLanguage(updates.language);
    if (updates.theme) setTheme(updates.theme);
    if (session) {
      try {
        const updated = await updatePreferences(session.session_id, updates);
        setSession(updated);
      } catch {
        /* ignore */
      }
    }
  };

  const startNewChat = (tutor: CustomTutor | null = null) => {
    setActiveTutor(tutor);
    setActiveConvId(null);
    setSection('home');
  };

  const handleSendChat = async (text: string, attachment?: { name: string; text: string }, mode?: 'guide' | 'direct') => {
    setLastReplyMode(mode ?? 'guide');
    let convId = activeConvId;
    if (!convId) {
      const created = await createConversation(
        text.slice(0, 52),
        activeTutor?.language ?? language,
        activeTutor?.id ?? null,
      );
      convId = created.conversation.id;
      setActiveConvId(convId);
      setConversations((prev) => [created.conversation, ...prev]);
    }
    const res = await sendConversationMessage(convId, {
      message: text,
      language: activeTutor?.language ?? language,
      attachment_name: attachment?.name,
      attachment_text: attachment?.text,
      mode,
    });
    setConversations((prev) => {
      const rest = prev.filter((c) => c.id !== res.conversation.id);
      return [res.conversation, ...rest];
    });
  };

  const handleRegenerate = async () => {
    if (!activeConvId) return;
    const res = await regenerateConversation(activeConvId, lastReplyMode);
    setConversations((prev) => prev.map((c) => (c.id === res.conversation.id ? res.conversation : c)));
  };

  const handleFeedback = async (msgId: string, fb: 'up' | 'down' | null) => {
    if (!activeConvId) return;
    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConvId
          ? { ...c, messages: c.messages.map((m) => (m.id === msgId ? { ...m, feedback: fb } : m)) }
          : c,
      ),
    );
    await sendMessageFeedback(activeConvId, msgId, fb).catch(() => {});
  };

  const handleRenameConv = async (id: string, title: string) => {
    const res = await renameConversation(id, title).catch(() => null);
    if (res) {
      setConversations((prev) => prev.map((c) => (c.id === id ? res.conversation : c)));
    }
  };

  const handleDeleteConv = async (id: string) => {
    await deleteConversation(id).catch(() => {});
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConvId === id) setActiveConvId(null);
  };

  const handleSaveMessage = async (title: string, content: string) => {
    const res = await saveItem(title, content, activeConvId ?? undefined).catch(() => null);
    if (res) setSavedItems((prev) => [res.item, ...prev]);
  };

  const handleOpenTutor = (tutor: CustomTutor) => {
    setActiveTutor(tutor);
    const existing = conversations.find((c) => c.tutorId === tutor.id);
    setActiveConvId(existing ? existing.id : null);
    setSection('home');
  };

  const handleSignOut = () => {
    storeSession(null);
    setEntered(false);
    setSession(null);
    setAccount(null);
    setConversations([]);
    setActiveConvId(null);
    setActiveTutor(null);
  };

  if (!entered || !session) {
    if (awaitingUniverse && session) {
      return (
        <UniverseSelect
          language={language}
          onLanguageChange={handleLanguageChange}
          onPick={handlePickUniverse}
          onBack={() => setAwaitingUniverse(false)}
        />
      );
    }
    return (
      <WelcomePage
        language={language}
        onLanguageChange={handleLanguageChange}
        onEnter={handleEnter}
        provider={provider}
        demoMode={demoMode}
      />
    );
  }

  const activeConv = conversations.find((c) => c.id === activeConvId) ?? null;
  const effectiveTutor =
    activeTutor ?? (activeConv?.tutorId ? tutors.find((t) => t.id === activeConv.tutorId) ?? null : null);
  const u = universeById(theme);

  return (
    <div className="platform-shell" data-universe={theme}>
      <Sidebar
        activeSection={section}
        onNavigate={setSection}
        onNewChat={() => startNewChat(null)}
        conversations={conversations}
        activeConvId={activeConvId}
        onSelectConversation={(id) => {
          setActiveConvId(id);
          const conv = conversations.find((c) => c.id === id);
          setActiveTutor(conv?.tutorId ? tutors.find((t) => t.id === conv.tutorId) ?? null : null);
          setSection('home');
        }}
        onRenameConversation={(id, title) => void handleRenameConv(id, title)}
        onDeleteConversation={(id) => void handleDeleteConv(id)}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="workspace-main">
        <header className="workspace-topbar">
          <button
            type="button"
            className="icon-btn mobile-only"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation"
          >
            ☰
          </button>
          <span className="topbar-context">
            {section === 'home' && (effectiveTutor ? `${effectiveTutor.avatar} ${effectiveTutor.name}` : 'AI Companion')}
            {section === 'research' && 'AI Search & Deep Research'}
            {section === 'explore_tutors' && 'Explore AI Tutors'}
            {section === 'my_tutors' && 'My AI Tutors'}
            {section === 'games' && 'Games & Practice'}
            {section === 'history' && 'Learning History'}
            {section === 'saved' && 'Saved Learning'}
            {section === 'binary_search' && 'Featured Lab: Binary Search'}
            {section === 'settings' && 'Settings'}
            {section === 'profile' && 'User Profile'}
            {section === 'analytics' && 'Platform Analytics'}
          </span>
          <div className="spacer" />
          <span className="chip">⭐ <b>{session.xp}</b> XP</span>
          <span className="chip">🔥 <b>{session.streak_days}</b></span>
          <button type="button" className="btn-secondary small" onClick={() => setSection('profile')}>
            {account?.displayName?.split(' ')[0] ?? 'Learner'}
          </button>
        </header>

        <main className="workspace-content">
          {section === 'home' && (
            <AiHome
              conversation={activeConv}
              activeTutor={effectiveTutor}
              conversations={conversations}
              customTutors={tutors}
              language={language}
              onLanguageChange={handleLanguageChange}
              onSend={handleSendChat}
              onRegenerate={handleRegenerate}
              onFeedback={(msgId, fb) => void handleFeedback(msgId, fb)}
              onSaveMessage={(title, content) => void handleSaveMessage(title, content)}
              onSelectConversation={(id) => {
                setActiveConvId(id);
                setSection('home');
              }}
              onOpenTutor={handleOpenTutor}
              onNavigate={setSection}
              onGenerateQuizFromChat={(convId) => {
                setQuizConvId(convId);
                setSection('games');
              }}
            />
          )}

          {section === 'research' && <ResearchView language={language} onLanguageChange={handleLanguageChange} />}

          {(section === 'explore_tutors' || section === 'my_tutors') && (
            <TutorsView
              mode={section === 'explore_tutors' ? 'explore' : 'my'}
              tutors={tutors}
              defaultLanguage={language}
              onTutorsChange={setTutors}
              onOpenTutor={handleOpenTutor}
            />
          )}

          {section === 'games' && (
            <DynamicGames
              sessionId={session.session_id}
              universe={theme}
              language={language}
              conversations={conversations}
              initialConversationId={quizConvId}
              quizzes={quizzes}
              onQuizCreated={(q) => setQuizzes((prev) => [q, ...prev])}
              onQuizCompleted={(q) => setQuizzes((prev) => prev.map((x) => (x.id === q.id ? q : x)))}
              onXpRefresh={() => void refreshSession()}
              badges={session.badges}
              streakDays={session.streak_days}
              games={session.games}
              onStartChat={() => startNewChat(null)}
            />
          )}

          {section === 'history' && (
            <LearningHistoryView
              conversations={conversations}
              session={session}
              onSelectConversation={(id) => {
                setActiveConvId(id);
                setSection('home');
              }}
              onDeleteConversation={(id) => void handleDeleteConv(id)}
              onResearchHistoryChange={(entries) =>
                setSession((prev) => (prev ? { ...prev, researchHistory: entries } : prev))
              }
              onBack={() => setSection('home')}
            />
          )}

          {section === 'saved' && (
            <SavedLearningView
              items={savedItems}
              onDelete={(id) => {
                void deleteSaved(id);
                setSavedItems((prev) => prev.filter((x) => x.id !== id));
              }}
              onBack={() => setSection('home')}
            />
          )}

          {section === 'binary_search' && (
            <div className="page-container">
              <div className="page-header">
                <div>
                  <h2>Featured Interactive Lab: Binary Search</h2>
                  <p className="muted-sm">
                    Strict Socratic tutoring (3 turns, 2 hints, 1 clarification) with animated universe companions.
                  </p>
                </div>
                <select
                  className="select-pill"
                  value={theme}
                  onChange={(e) => void handlePreferencesUpdate({ theme: e.target.value })}
                  aria-label="Choose learning universe"
                >
                  {UNIVERSES.map((uni) => (
                    <option key={uni.id} value={uni.id}>{uni.icon} {uni.name}</option>
                  ))}
                </select>
              </div>
              <TutorRoom
                sessionId={session.session_id}
                universe={theme}
                language={language}
                interaction={session.interaction ?? 'text'}
                companionName={u.companion}
                initialHistory={session.history ?? []}
                initialTurns={session.run.learnerTurns}
                initialHints={session.run.hintsUsed}
                runCompleted={session.run.completed || lastBsResp?.run_completed === true}
                demoMode={demoMode}
                onRunChanged={(r) => { setLastBsResp(r); void refreshSession(); }}
                onReset={() => { setLastBsResp(null); void refreshSession(); }}
                onBack={() => setSection('home')}
                onGames={() => setSection('games')}
                onSavedHistory={() => void refreshSession()}
              />
            </div>
          )}

          {section === 'settings' && (
            <SettingsView
              language={language}
              universe={theme}
              interaction={session.interaction ?? 'text'}
              onUpdate={(u2) => void handlePreferencesUpdate(u2)}
            />
          )}

          {section === 'profile' && (
            <ProfileView
              account={account}
              session={session}
              onOpenAnalytics={() => setSection('analytics')}
              onSignOut={handleSignOut}
            />
          )}

          {section === 'analytics' && (
            <Analytics onBack={() => setSection('profile')} />
          )}
        </main>
      </div>
    </div>
  );
}
