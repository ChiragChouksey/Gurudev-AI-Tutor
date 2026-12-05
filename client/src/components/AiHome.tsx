import React, { useEffect, useRef, useState } from 'react';
import MarkdownText from './MarkdownText';
import { Conversation, CustomTutor, LanguageCode } from '../types';
import { LANGUAGES, speechLocaleFor } from '../i18n';
import { useSpeechRecognition, speak, stopSpeaking, ttsSupported } from '../hooks/useSpeech';
import { NavSection } from './Sidebar';

interface Props {
  conversation: Conversation | null;
  activeTutor: CustomTutor | null;
  conversations: Conversation[];
  customTutors: CustomTutor[];
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onSend: (text: string, attachment?: { name: string; text: string }, mode?: 'guide' | 'direct') => Promise<void>;
  onRegenerate: () => Promise<void>;
  onFeedback: (msgId: string, fb: 'up' | 'down' | null) => void;
  onSaveMessage: (title: string, content: string) => void;
  onSelectConversation: (id: string) => void;
  onOpenTutor: (tutor: CustomTutor) => void;
  onNavigate: (section: NavSection) => void;
  onGenerateQuizFromChat: (convId: string) => void;
}

const SUGGESTED_PROMPTS = [
  'Explain Python functions.',
  'How does machine learning work?',
  'Help me understand calculus.',
  'Guide me through my startup idea.',
  'Help me prepare for an interview.',
  'Explain a difficult concept in simple language.',
];

export default function AiHome({
  conversation,
  activeTutor,
  conversations,
  customTutors,
  language,
  onLanguageChange,
  onSend,
  onRegenerate,
  onFeedback,
  onSaveMessage,
  onSelectConversation,
  onOpenTutor,
  onNavigate,
  onGenerateQuizFromChat,
}: Props) {
  const [input, setInput] = useState('');
  const [replyMode, setReplyMode] = useState<'guide' | 'direct'>('guide');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [attachment, setAttachment] = useState<{ name: string; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const threadEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const locale = speechLocaleFor(language);

  const messages = conversation?.messages ?? [];
  const hasMessages = messages.length > 0;

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, busy]);

  useEffect(() => () => stopSpeaking(), []);

  const voice = useSpeechRecognition({
    locale,
    onResult: (transcript) => {
      setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    },
  });

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || busy) return;
    setErr(null);
    if (!overrideText) setInput('');
    const currentAttachment = attachment;
    setAttachment(null);
    setBusy(true);
    try {
      await onSend(text, currentAttachment ?? undefined, replyMode);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Something went wrong — please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerate = async () => {
    if (busy) return;
    setErr(null);
    setBusy(true);
    try {
      await onRegenerate();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not regenerate response.');
    } finally {
      setBusy(false);
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 150_000) {
      setErr('Attachment must be under 150 KB (plain text or code files).');
      return;
    }
    try {
      const content = await file.text();
      setAttachment({ name: file.name, text: content.slice(0, 4000) });
      setErr(null);
    } catch {
      setErr('Could not read the selected file.');
    }
    e.target.value = '';
  };

  const toggleSpeak = (msgId: string, content: string) => {
    if (speakingId === msgId) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    setSpeakingId(msgId);
    speak(content, undefined, () => setSpeakingId(null), locale);
  };

  const composer = (
    <div className="composer-wrap">
      {attachment && (
        <div className="attachment-pill">
          <span>📎 {attachment.name}</span>
          <button type="button" onClick={() => setAttachment(null)} aria-label="Remove attachment">×</button>
        </div>
      )}
      <div className="composer-box">
        <textarea
          className="composer-input"
          rows={hasMessages ? 2 : 3}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleSend();
            }
          }}
          placeholder="Ask me anything — programming, mathematics, science, business, career guidance or everyday questions..."
          disabled={busy}
          aria-label="Ask me anything"
        />
        <div className="composer-bar">
          <div className="composer-tools">
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,.py,.js,.ts,.tsx,.json,.csv"
              className="hidden"
              onChange={handleFile}
            />
            <button
              type="button"
              className="tool-btn"
              title="Attach text or code file"
              aria-label="Attach file"
              onClick={() => fileInputRef.current?.click()}
            >
              📎 Attach
            </button>
            <button
              type="button"
              className={`tool-btn ${voice.listening ? 'active' : ''}`}
              title={voice.supported ? 'Voice input' : 'Voice input unsupported in this browser'}
              aria-label="Voice input"
              disabled={!voice.supported && !voice.listening}
              onClick={voice.toggle}
            >
              {voice.listening ? '⏹ Listening…' : '🎤 Voice'}
            </button>
            <div className="reply-mode" role="group" aria-label="AI response mode">
              <button
                type="button"
                className={`mode-chip ${replyMode === 'guide' ? 'active' : ''}`}
                aria-pressed={replyMode === 'guide'}
                onClick={() => setReplyMode('guide')}
                title="Guide me step by step — questions and hints before answers"
              >
                🧠 Guide Me
              </button>
              <button
                type="button"
                className={`mode-chip ${replyMode === 'direct' ? 'active' : ''}`}
                aria-pressed={replyMode === 'direct'}
                onClick={() => setReplyMode('direct')}
                title="Answer directly and completely"
              >
                ⚡ Direct Answer
              </button>
            </div>
            <select
              className="select-pill"
              value={language}
              onChange={(e) => onLanguageChange(e.target.value as LanguageCode)}
              aria-label="Response language"
            >
              {LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>{l.label}</option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="btn-primary send-btn"
            disabled={busy || !input.trim()}
            onClick={() => void handleSend()}
          >
            {busy ? 'Thinking…' : 'Send ↑'}
          </button>
        </div>
      </div>
      {voice.error && <div className="error-banner">{voice.error}</div>}
      {err && <div className="error-banner">{err}</div>}
    </div>
  );

  if (!hasMessages) {
    return (
      <div className="home-empty">
        <div className="home-hero">
          {activeTutor && (
            <div className="tutor-banner">
              <span className="tutor-avatar-sm">{activeTutor.avatar}</span>
              <div>
                <strong>{activeTutor.name}</strong> · {activeTutor.subject}
              </div>
            </div>
          )}
          <h1 className="home-heading">
            {activeTutor ? `Learn with ${activeTutor.name}` : 'What would you like to learn today?'}
          </h1>
          <p className="home-sub">
            {activeTutor
              ? activeTutor.description || `Focused ${activeTutor.subject} mentor.`
              : 'Ask anything. Explore ideas. Understand more.'}
          </p>
        </div>

        {composer}

        <div className="prompt-chips" aria-label="Suggested prompts">
          {SUGGESTED_PROMPTS.map((p) => (
            <button
              type="button"
              key={p}
              className="prompt-chip"
              onClick={() => void handleSend(p)}
            >
              {p}
            </button>
          ))}
        </div>

        <div className="home-grid">
          <div className="panel-card">
            <div className="panel-head">
              <h3>Recent Conversations</h3>
              <button type="button" className="link-btn" onClick={() => onNavigate('history')}>View all</button>
            </div>
            {conversations.length === 0 ? (
              <p className="muted-sm">Your conversations will appear here as you explore topics.</p>
            ) : (
              <div className="mini-list">
                {conversations.slice(0, 3).map((c) => (
                  <button
                    type="button"
                    key={c.id}
                    className="mini-row"
                    onClick={() => onSelectConversation(c.id)}
                  >
                    <span className="mini-title">{c.title}</span>
                    <span className="muted-xs">{c.messages.length} msgs</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="panel-card">
            <div className="panel-head">
              <h3>My AI Tutors</h3>
              <button type="button" className="link-btn" onClick={() => onNavigate('my_tutors')}>Manage</button>
            </div>
            {customTutors.length === 0 ? (
              <p className="muted-sm">
                Create custom tutors for Math, Coding, English, or Exam Prep.{' '}
                <button type="button" className="link-btn" onClick={() => onNavigate('my_tutors')}>
                  Create one →
                </button>
              </p>
            ) : (
              <div className="mini-list">
                {customTutors.slice(0, 3).map((t) => (
                  <button
                    type="button"
                    key={t.id}
                    className="mini-row"
                    onClick={() => onOpenTutor(t)}
                  >
                    <span className="mini-title">{t.avatar} {t.name}</span>
                    <span className="muted-xs">{t.subject}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="panel-card">
            <div className="panel-head">
              <h3>Recommended Activities</h3>
            </div>
            <div className="mini-list">
              <button type="button" className="mini-row" onClick={() => onNavigate('binary_search')}>
                <span className="mini-title">⌖ Binary Search Interactive Lab</span>
                <span className="muted-xs">Featured</span>
              </button>
              <button type="button" className="mini-row" onClick={() => onNavigate('games')}>
                <span className="mini-title">◈ Dynamic Practice Quizzes</span>
                <span className="muted-xs">From your chats</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="chat-workspace">
      <div className="chat-header-bar">
        <div>
          <strong>{conversation?.title ?? 'Conversation'}</strong>
          {activeTutor && <span className="muted-xs"> · {activeTutor.avatar} {activeTutor.name}</span>}
        </div>
        {conversation && (
          <button
            type="button"
            className="btn-secondary small"
            onClick={() => onGenerateQuizFromChat(conversation.id)}
          >
            ◈ Practice Quiz from this Chat
          </button>
        )}
      </div>

      <div className="thread-scroll" role="log" aria-live="polite">
        {messages.map((m, idx) => {
          const isLastAssistant = m.role === 'assistant' && idx === messages.length - 1;
          return (
            <div key={m.id} className={`chat-turn ${m.role}`}>
              <div className="turn-avatar" aria-hidden="true">
                {m.role === 'user' ? 'You' : activeTutor?.avatar ?? '✦'}
              </div>
              <div className="turn-body">
                {m.attachmentName && (
                  <div className="attachment-pill" style={{ marginBottom: 6 }}>📎 {m.attachmentName}</div>
                )}
                {m.role === 'assistant' ? (
                  <MarkdownText text={m.content} />
                ) : (
                  <div className="user-text">{m.content}</div>
                )}
                {m.role === 'assistant' && (
                  <div className="msg-actions">
                    <button
                      type="button"
                      className="msg-act-btn"
                      onClick={() => {
                        void navigator.clipboard?.writeText(m.content);
                        setCopiedId(m.id);
                        setTimeout(() => setCopiedId(null), 1600);
                      }}
                    >
                      {copiedId === m.id ? '✓ Copied' : 'Copy'}
                    </button>
                    {ttsSupported() && (
                      <button
                        type="button"
                        className="msg-act-btn"
                        onClick={() => toggleSpeak(m.id, m.content)}
                      >
                        {speakingId === m.id ? '⏹ Stop' : '🔊 Listen'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="msg-act-btn"
                      onClick={() => {
                        onSaveMessage(conversation?.title || 'Saved Learning', m.content);
                        setSavedId(m.id);
                        setTimeout(() => setSavedId(null), 1600);
                      }}
                    >
                      {savedId === m.id ? '★ Saved' : '☆ Save'}
                    </button>
                    {isLastAssistant && (
                      <button
                        type="button"
                        className="msg-act-btn"
                        disabled={busy}
                        onClick={() => void handleRegenerate()}
                      >
                        ↻ Regenerate
                      </button>
                    )}
                    <button
                      type="button"
                      className={`msg-act-btn ${m.feedback === 'up' ? 'active' : ''}`}
                      onClick={() => onFeedback(m.id, m.feedback === 'up' ? null : 'up')}
                      aria-label="Helpful"
                    >
                      👍
                    </button>
                    <button
                      type="button"
                      className={`msg-act-btn ${m.feedback === 'down' ? 'active' : ''}`}
                      onClick={() => onFeedback(m.id, m.feedback === 'down' ? null : 'down')}
                      aria-label="Needs improvement"
                    >
                      👎
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {busy && (
          <div className="chat-turn assistant">
            <div className="turn-avatar">{activeTutor?.avatar ?? '✦'}</div>
            <div className="turn-body muted-sm">Thinking…</div>
          </div>
        )}
        <div ref={threadEndRef} />
      </div>

      {composer}
    </div>
  );
}
