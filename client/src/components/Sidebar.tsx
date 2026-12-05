import React, { useState } from 'react';
import BrandLogo from './BrandLogo';
import { Conversation } from '../types';

export type NavSection =
  | 'home'
  | 'research'
  | 'explore_tutors'
  | 'my_tutors'
  | 'games'
  | 'history'
  | 'saved'
  | 'binary_search'
  | 'settings'
  | 'profile'
  | 'analytics';

interface Props {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  onNewChat: () => void;
  conversations: Conversation[];
  activeConvId: string | null;
  onSelectConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => void;
  onDeleteConversation: (id: string) => void;
  open: boolean;
  onClose: () => void;
}

const NAV_ITEMS: { id: NavSection; label: string; icon: string }[] = [
  { id: 'research', label: 'AI Search & Research', icon: '⌕' },
  { id: 'explore_tutors', label: 'Explore AI Tutors', icon: '✦' },
  { id: 'my_tutors', label: 'My Tutors', icon: '◎' },
  { id: 'games', label: 'Games & Practice', icon: '◈' },
  { id: 'history', label: 'Learning History', icon: '◷' },
  { id: 'saved', label: 'Saved Learning', icon: '★' },
  { id: 'binary_search', label: 'Binary Search Lab', icon: '⌖' },
  { id: 'settings', label: 'Settings', icon: '⚙' },
  { id: 'profile', label: 'User Profile', icon: '○' },
];

export default function Sidebar({
  activeSection,
  onNavigate,
  onNewChat,
  conversations,
  activeConvId,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
  open,
  onClose,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');

  const submitRename = (id: string) => {
    if (draftTitle.trim()) onRenameConversation(id, draftTitle.trim());
    setEditingId(null);
  };

  return (
    <>
      {open && <div className="sidebar-backdrop" onClick={onClose} aria-hidden="true" />}
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Main navigation">
        <div className="sidebar-header">
          <button
            type="button"
            className="sidebar-brand"
            onClick={() => { onNavigate('home'); onClose(); }}
          >
            <BrandLogo size={28} />
            <span>Teach, Don&apos;t Tell</span>
          </button>
          <button type="button" className="icon-btn mobile-only" onClick={onClose} aria-label="Close sidebar">
            ✕
          </button>
        </div>

        <button
          type="button"
          className="new-chat-btn"
          onClick={() => { onNewChat(); onClose(); }}
        >
          <span>＋</span> New Chat
        </button>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => (
            <button
              type="button"
              key={item.id}
              className={`nav-item ${activeSection === item.id ? 'active' : ''}`}
              onClick={() => { onNavigate(item.id); onClose(); }}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-section-label">Recent Conversations</div>
        <div className="conv-list">
          {conversations.length === 0 ? (
            <div className="conv-empty">No conversations yet</div>
          ) : (
            conversations.slice(0, 15).map((c) => (
              <div
                key={c.id}
                className={`conv-row ${activeConvId === c.id && activeSection === 'home' ? 'active' : ''}`}
              >
                {editingId === c.id ? (
                  <input
                    className="conv-rename-input"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    onBlur={() => submitRename(c.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') submitRename(c.id);
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    autoFocus
                  />
                ) : (
                  <>
                    <button
                      type="button"
                      className="conv-title-btn"
                      onClick={() => { onSelectConversation(c.id); onClose(); }}
                      title={c.title}
                    >
                      {c.title}
                    </button>
                    <button
                      type="button"
                      className="conv-action"
                      title="Rename"
                      aria-label={`Rename ${c.title}`}
                      onClick={() => { setEditingId(c.id); setDraftTitle(c.title); }}
                    >
                      ✎
                    </button>
                    <button
                      type="button"
                      className="conv-action"
                      title="Delete"
                      aria-label={`Delete ${c.title}`}
                      onClick={() => onDeleteConversation(c.id)}
                    >
                      ×
                    </button>
                  </>
                )}
              </div>
            ))
          )}
        </div>
      </aside>
    </>
  );
}
