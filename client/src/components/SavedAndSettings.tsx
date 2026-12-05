import React, { useState } from 'react';
import {
  Conversation,
  LanguageCode,
  SavedItem,
  SessionInfo,
  SyntheticAccount,
} from '../types';
import { LANGUAGES } from '../i18n';
import { UNIVERSES } from '../universes';
import MarkdownText from './MarkdownText';
import HistoryPanel from './HistoryPanel';

interface HistoryViewProps {
  conversations: Conversation[];
  session: SessionInfo;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onResearchHistoryChange: (entries: SessionInfo['researchHistory']) => void;
  onBack: () => void;
}

export function LearningHistoryView({
  conversations,
  session,
  onSelectConversation,
  onDeleteConversation,
  onResearchHistoryChange,
  onBack,
}: HistoryViewProps) {
  const [tab, setTab] = useState<'chats' | 'notes'>('chats');
  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Learning History</h2>
          <p className="muted-sm">Revisit your AI conversations or edit your Binary Search study notes.</p>
        </div>
        <div className="tab-switch">
          <button type="button" className={`tab-btn ${tab === 'chats' ? 'active' : ''}`} onClick={() => setTab('chats')}>
            Conversations ({conversations.length})
          </button>
          <button type="button" className={`tab-btn ${tab === 'notes' ? 'active' : ''}`} onClick={() => setTab('notes')}>
            Study Notes ({session.researchHistory?.length ?? 0})
          </button>
        </div>
      </div>

      {tab === 'chats' ? (
        conversations.length === 0 ? (
          <div className="panel-card empty-state">
            <h3>No Conversations Yet</h3>
            <p className="muted-sm">Start a chat on the home screen to see your learning history here.</p>
            <button type="button" className="btn-primary" onClick={onBack}>Go to Home</button>
          </div>
        ) : (
          <div className="stack-list">
            {conversations.map((c) => (
              <div key={c.id} className="panel-card row-between">
                <div>
                  <strong>{c.title}</strong>
                  <div className="muted-xs">
                    {c.messages.length} messages · {c.language} · Updated {new Date(c.updatedAt).toLocaleString()}
                  </div>
                </div>
                <div className="card-actions">
                  <button type="button" className="btn-primary small" onClick={() => onSelectConversation(c.id)}>
                    Open
                  </button>
                  <button type="button" className="btn-text small" onClick={() => onDeleteConversation(c.id)}>
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <HistoryPanel
          sessionId={session.session_id}
          entries={session.researchHistory ?? []}
          onChange={onResearchHistoryChange}
          onBack={onBack}
        />
      )}
    </div>
  );
}

export function SavedLearningView({
  items,
  onDelete,
  onBack,
}: {
  items: SavedItem[];
  onDelete: (id: string) => void;
  onBack: () => void;
}) {
  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Saved Learning</h2>
          <p className="muted-sm">Bookmarked explanations and key takeaways from your conversations.</p>
        </div>
        <button type="button" className="btn-secondary small" onClick={onBack}>← Back to Home</button>
      </div>
      {items.length === 0 ? (
        <div className="panel-card empty-state">
          <h3>Nothing Saved Yet</h3>
          <p className="muted-sm">Click &quot;Save&quot; on any AI response to bookmark it here for quick review.</p>
        </div>
      ) : (
        <div className="stack-list">
          {items.map((item) => (
            <div key={item.id} className="panel-card">
              <div className="panel-head">
                <strong>{item.title}</strong>
                <button type="button" className="btn-text small" onClick={() => onDelete(item.id)}>Remove</button>
              </div>
              <MarkdownText text={item.content} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SettingsView({
  language,
  universe,
  interaction,
  onUpdate,
}: {
  language: LanguageCode;
  universe: string;
  interaction: 'text' | 'voice';
  onUpdate: (u: { language?: LanguageCode; theme?: string; interaction?: 'text' | 'voice' }) => void;
}) {
  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Settings</h2>
          <p className="muted-sm">Customize your preferred language, voice mode, and featured lab universe.</p>
        </div>
      </div>

      <div className="panel-card stack-list">
        <div>
          <label className="field-label" htmlFor="set-lang">Preferred AI Language</label>
          <select
            id="set-lang"
            className="input-field"
            value={language}
            onChange={(e) => onUpdate({ language: e.target.value as LanguageCode })}
          >
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>{l.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="field-label" htmlFor="set-mode">Default Interaction Mode</label>
          <select
            id="set-mode"
            className="input-field"
            value={interaction}
            onChange={(e) => onUpdate({ interaction: e.target.value as 'text' | 'voice' })}
          >
            <option value="text">Text Mode (read responses silently)</option>
            <option value="voice">Voice Mode (auto-read tutor replies)</option>
          </select>
        </div>

        <div>
          <label className="field-label" htmlFor="set-uni">Featured Binary Search Universe</label>
          <select
            id="set-uni"
            className="input-field"
            value={universe}
            onChange={(e) => onUpdate({ theme: e.target.value })}
          >
            {UNIVERSES.map((u) => (
              <option key={u.id} value={u.id}>{u.icon} {u.name} ({u.companion})</option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}

export function ProfileView({
  account,
  session,
  onOpenAnalytics,
  onSignOut,
}: {
  account: SyntheticAccount | null;
  session: SessionInfo;
  onOpenAnalytics: () => void;
  onSignOut: () => void;
}) {
  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>User Profile</h2>
          <p className="muted-sm">Anonymous &amp; synthetic demo account — zero personal data collected.</p>
        </div>
        <div className="card-actions">
          <button type="button" className="btn-secondary small" onClick={onOpenAnalytics}>
            Platform Analytics
          </button>
          <button type="button" className="btn-text small" onClick={onSignOut}>
            Switch / Sign Out
          </button>
        </div>
      </div>

      <div className="panel-card">
        <h3 style={{ marginTop: 0 }}>{account?.displayName ?? 'Guest Learner'}</h3>
        <div className="muted-sm">
          Account Type: {account?.isGuest ? 'Anonymous Guest Session' : 'Synthetic Demo Account'} · Handle: <code>@{account?.handle ?? 'guest'}</code>
        </div>
        <div className="stats-row" style={{ marginTop: 16 }}>
          <div className="stat-box"><strong>{session.xp}</strong><span>Total XP</span></div>
          <div className="stat-box"><strong>{session.streak_days}</strong><span>Day Streak</span></div>
          <div className="stat-box"><strong>{session.badges.length}</strong><span>Badges</span></div>
        </div>
      </div>
    </div>
  );
}
