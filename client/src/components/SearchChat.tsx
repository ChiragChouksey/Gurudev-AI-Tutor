import React, { useEffect, useRef, useState } from 'react';
import { ResearchChatMessage } from '../types';
import { sendChatMessage, clearChat, createHistoryEntry } from '../api';
import { useSpeechRecognition } from '../hooks/useSpeech';
import { t } from '../i18n';
import { LanguageCode } from '../types';

interface Props {
  sessionId: string;
  language: LanguageCode;
  initialChat?: ResearchChatMessage[];
  onBack: () => void;
  onSavedHistory?: () => void;
}

type Mode = 'guide' | 'answer';

const SUGGESTIONS: Record<LanguageCode, string[]> = {
  en: [
    'Explain how binary search differs from linear search',
    'Quiz me on time complexity with a quick puzzle',
    'What are good study techniques for exams?',
    'Help me understand recursion with an analogy',
  ],
  hi: [
    'Binary search और linear search में क्या अंतर है?',
    'मुझे time complexity पर एक पहेली से पूछो',
    'परीक्षा की तैयारी के लिए अच्छे तरीके बताओ',
    'Recursion को एक उदाहरण से समझाओ',
  ],
  hinglish: [
    'Binary search aur linear search me kya farak hai?',
    'Time complexity par ek puzzle se quiz karo',
    'Exam prep ke liye best techniques batao',
    'Recursion ko ek example se samjhao',
  ],
  mr: [
    'Binary search आणि linear search मध्ये काय फरक आहे?',
    'Time complexity वर एक कोडी secteur विचारा',
    'परीक्षेच्या तयारीसाठी चांगल्या पद्धती सांगा',
    'Recursion ला एका उदाहरणाने समजावून सांगा',
  ],
};

// Tiny markdown renderer: fenced code, headings, bullets, bold, inline code.
function renderMd(text: string): React.ReactNode[] {
  const blocks = text.split(/```(\w*)\n?([\s\S]*?)```/g);
  const out: React.ReactNode[] = [];
  for (let i = 0; i < blocks.length; i += 3) {
    const prose = blocks[i];
    if (prose) {
      prose.split('\n').forEach((line, li) => {
        const key = `p${i}-${li}`;
        if (line.startsWith('### ')) out.push(<h4 key={key} className="sr-md-h">{inline(line.slice(4))}</h4>);
        else if (line.startsWith('## ')) out.push(<h4 key={key} className="sr-md-h">{inline(line.slice(3))}</h4>);
        else if (line.startsWith('# ')) out.push(<h4 key={key} className="sr-md-h">{inline(line.slice(2))}</h4>);
        else if (/^\s*[-*•]\s+/.test(line)) out.push(<div key={key} className="sr-md-li">• {inline(line.replace(/^\s*[-*•]\s+/, ''))}</div>);
        else if (line.trim() === '') out.push(<div key={key} className="sr-md-gap" />);
        else out.push(<div key={key}>{inline(line)}</div>);
      });
    }
    if (i + 2 < blocks.length) {
      out.push(<pre key={`c${i}`} className="sr-code"><code>{blocks[i + 2]}</code></pre>);
    }
  }
  return out;
}

function inline(s: string): React.ReactNode[] {
  // **bold** and `code`
  const parts = s.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**')) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith('`') && p.endsWith('`')) return <code key={i} className="sr-inline-code">{p.slice(1, -1)}</code>;
    return <React.Fragment key={i}>{p}</React.Fragment>;
  });
}

export default function SearchChat({ sessionId, language, initialChat = [], onBack, onSavedHistory }: Props) {
  const [messages, setMessages] = useState<ResearchChatMessage[]>(initialChat);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<Mode>('guide');
  const [savedIdx, setSavedIdx] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dict = t(language);

  useEffect(() => {
    requestAnimationFrame(() => {
      boxRef.current?.scrollTo({ top: boxRef.current.scrollHeight, behavior: 'smooth' });
    });
  }, [messages, busy]);

  const send = async (raw?: string) => {
    const text = (raw ?? input).trim();
    if (!text || busy) return;
    setInput('');
    setBusy(true);
    setMessages((m) => [...m, { role: 'user', text, at: Date.now() }]);
    try {
      const res = await sendChatMessage(sessionId, text, mode);
      setMessages(res.chat);
    } catch (e) {
      setMessages((m) => [
        ...m,
        { role: 'assistant', text: `⚠️ ${e instanceof Error ? e.message : 'Search failed — try again.'}`, at: Date.now() },
      ]);
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  const voice = useSpeechRecognition({
    onResult: (text) => { void send(text); },
    onStateChange: () => {},
  });

  const newChat = async () => {
    setMessages([]);
    try { await clearChat(sessionId); } catch { /* local clear already done */ }
  };

  const saveAnswer = async (m: ResearchChatMessage, idx: number) => {
    const prevUser = [...messages.slice(0, idx)].reverse().find((x) => x.role === 'user');
    try {
      await createHistoryEntry(sessionId, {
        title: `Research: ${(prevUser?.text ?? m.text).slice(0, 60)}`,
        query: prevUser?.text ?? '',
        notes: m.text.slice(0, 2000),
      });
      setSavedIdx(idx);
      onSavedHistory?.();
      setTimeout(() => setSavedIdx((v) => (v === idx ? null : v)), 2000);
    } catch { /* ignore */ }
  };

  return (
    <div className="search-shell">
      <div className="sr-header">
        <div>
          <div className="sr-title">🔎 Atlas Search</div>
          <div className="sr-sub">Ask anything — research, learn, brainstorm. Multi-turn, context-aware.</div>
        </div>
        <div className="sr-header-actions">
          <div className="sr-mode" role="tablist" aria-label="Response mode">
            <button
              role="tab" aria-selected={mode === 'guide'}
              className={`sr-mode-btn ${mode === 'guide' ? 'active' : ''}`}
              onClick={() => setMode('guide')}
              title="Socratic guidance — discover answers yourself"
            >🧭 {dict?.searchGuide ?? 'Guide me'}</button>
            <button
              role="tab" aria-selected={mode === 'answer'}
              className={`sr-mode-btn ${mode === 'answer' ? 'active' : ''}`}
              onClick={() => setMode('answer')}
              title="Direct, comprehensive answers"
            >💬 {dict?.searchAnswer ?? 'Answer directly'}</button>
          </div>
          <button className="btn small ghost" onClick={newChat}>✦ {dict?.searchNewChat ?? 'New chat'}</button>
          <button className="btn small ghost" onClick={onBack}>← {dict?.backToDashboard ?? 'Dashboard'}</button>
        </div>
      </div>

      <div className="sr-thread" ref={boxRef} role="log" aria-live="polite" aria-label="AI search conversation">
        {messages.length === 0 && (
          <div className="sr-empty">
            <div className="sr-empty-logo">🔎</div>
            <h2>What would you like to explore?</h2>
            <p>Ask a question, request an explanation, or start a guided learning conversation.</p>
            <div className="sr-suggest">
              {(SUGGESTIONS[language] ?? SUGGESTIONS.en).map((s) => (
                <button key={s} className="sr-suggest-chip" onClick={() => void send(s)}>{s}</button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`sr-msg ${m.role}`}>
            <div className="sr-avatar" aria-hidden="true">{m.role === 'user' ? '🧑' : '🔮'}</div>
            <div className="sr-bubble">
              <div className="sr-bubble-text">{m.role === 'assistant' ? renderMd(m.text) : m.text}</div>
              {m.role === 'assistant' && (
                <button
                  className="sr-save"
                  onClick={() => void saveAnswer(m, i)}
                  title="Save this answer to History"
                >
                  {savedIdx === i ? '✅ Saved' : '💾 Save to History'}
                </button>
              )}
            </div>
          </div>
        ))}
        {busy && (
          <div className="sr-msg assistant">
            <div className="sr-avatar" aria-hidden="true">🔮</div>
            <div className="sr-bubble"><div className="typing">Atlas is thinking…</div></div>
          </div>
        )}
      </div>

      <div className="sr-composer">
        {voice.error && <div className="sr-voice-err">{voice.error}</div>}
        <div className="sr-input-row">
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send()}
            placeholder={mode === 'guide' ? 'Ask a question — Atlas will guide you…' : 'Ask anything…'}
            disabled={busy}
            aria-label="Ask Atlas"
          />
          {voice.supported && (
            <button
              className={`btn mic-btn ${voice.listening ? 'listening' : ''}`}
              onClick={voice.toggle}
              aria-label={voice.listening ? 'Stop voice input' : 'Voice input'}
              aria-pressed={voice.listening}
            >{voice.listening ? '⏹' : '🎤'}</button>
          )}
          <button className="btn" onClick={() => void send()} disabled={busy || !input.trim()} aria-label="Send">
            ➤
          </button>
        </div>
        <div className="sr-hint">
          {mode === 'guide' ? '🧭 Guide mode: Atlas asks questions to help you discover answers.' : '💬 Answer mode: direct, structured answers.'}
          {' '}· <kbd>Enter</kbd> to send · {messages.length} message{messages.length === 1 ? '' : 's'}
        </div>
      </div>
    </div>
  );
}
