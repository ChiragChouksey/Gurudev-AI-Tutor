import React, { useEffect, useRef, useState } from 'react';
import Companion from './Companion';
import BinarySearchViz from './BinarySearchViz';
import { ChatMsg, TutorResponse, CharacterState } from '../types';
import { sendMessage, resetRun } from '../api';
import { useSpeechRecognition, speak, stopSpeaking, ttsSupported } from '../hooks/useSpeech';

interface Props {
  sessionId: string;
  universe: string;
  companionName: string;
  initialHistory: ChatMsg[];
  runCompleted: boolean;
  demoMode: boolean;
  onRunChanged: (r: TutorResponse) => void;
  onReset: () => void;
}

const TAGS: Record<string, string> = {
  hint: '💡 Hint', question: '❓ Question', explanation: '📖 Explanation',
  redirect: '🧭 Redirect', solution: '🗝️ Solution', summary: '🏁 Summary',
};

export default function TutorRoom({
  sessionId, universe, companionName, initialHistory, runCompleted, demoMode,
  onRunChanged, onReset,
}: Props) {
  const [messages, setMessages] = useState<ChatMsg[]>(initialHistory);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [charState, setCharState] = useState<CharacterState>('idle');
  const [lastResponse, setLastResponse] = useState<TutorResponse | null>(null);
  const [runDone, setRunDone] = useState(runCompleted);
  const [guessIdx, setGuessIdx] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollDown = () => {
    requestAnimationFrame(() => {
      boxRef.current?.scrollTo({ top: boxRef.current.scrollHeight, behavior: 'smooth' });
    });
  };
  useEffect(scrollDown, [messages, busy]);

  const deliver = (text: string, resp: TutorResponse) => {
    setMessages((m) => [
      ...m,
      { role: 'tutor', text: `${TAGS[resp.response_type] ?? ''} ${resp.response}`, at: Date.now() },
    ]);
    setCharState(resp.character_state);
    setLastResponse(resp);
    setRunDone(resp.run_completed);
    onRunChanged(resp);
    if (ttsSupported()) {
      setCharState('speaking');
      speak(resp.response, undefined, () => setCharState(resp.character_state));
    }
    scrollDown();
  };

  const send = async (raw?: string) => {
    const text = (raw ?? input).trim();
    if (!text || busy || runDone) return;
    setInput('');
    setBusy(true);
    setCharState('thinking');
    setMessages((m) => [...m, { role: 'learner', text, at: Date.now() }]);
    scrollDown();
    try {
      const resp = await sendMessage(sessionId, text);
      deliver(text, resp);
    } catch (e) {
      setMessages((m) => [
        ...m,
        { role: 'tutor', text: `⚠️ ${e instanceof Error ? e.message : 'Something went wrong — try again.'}`, at: Date.now() },
      ]);
      setCharState('idle');
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  const voice = useSpeechRecognition({
    onResult: (text) => { void send(text); },
    onStateChange: (s) => { if (s === 'listening') setCharState('listening'); },
  });

  const doReset = async () => {
    stopSpeaking();
    await resetRun(sessionId);
    setMessages([]);
    setLastResponse(null);
    setRunDone(false);
    setCharState('idle');
    onReset();
  };

  const turnsLeft = Math.max(0, 3 - (lastResponse?.turn_number ?? 0));

  return (
    <div className="grid-2">
      {/* companion column */}
      <div className="card companion-wrap" style={{ position: 'sticky', top: 70 }}>
        <Companion universe={universe} state={charState} size={190} />
        <div style={{ fontSize: 13, color: 'var(--muted)', textAlign: 'center' }}>
          {companionName} · {charState}
        </div>
        <BinarySearchViz
          interactive
          guessIndex={guessIdx}
          onFound={() => { setGuessIdx(FOUND_GUESS); }}
        />
        <div className="viz-label" style={{ marginTop: 8 }}>
          Try the trace above — or tell {companionName} your reasoning in the chat.
        </div>
      </div>

      {/* chat column */}
      <div className="card chat-col">
        {demoMode && (
          <div className="notice">
            ⚠️ Demo mode: no GEMINI_API_KEY configured, so replies come from a labelled fallback tutor,
            not the generative AI. Add a key to server/.env for the real companion.
          </div>
        )}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span className="chip">Turn <b>{Math.min((lastResponse?.turn_number ?? 0) + (runDone ? 0 : 1), 3)}/3</b></span>
          <span className="chip">Hints <b>{lastResponse?.hint_number ?? 0}/2</b></span>
          {runDone && <span className="chip" style={{ color: 'var(--good)' }}>✅ Run complete</span>}
          <div style={{ flex: 1 }} />
          <button className="btn small ghost" onClick={doReset}>↺ Start New Run</button>
        </div>

        <div className="chat-box" ref={boxRef}>
          {messages.length === 0 && (
            <div className="typing">
              {companionName} is ready. The array <b>[3, 8, 12, 17, 23, 31, 38, 42, 56]</b> is sorted,
              target is <b>31</b>. Tell me your first attempt — e.g. "I think mid is __ and arr[mid] is __ 31, so I'll search ___".
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`msg ${m.role}`}>
              {m.role === 'tutor' && <span className="tag">{companionName}</span>}
              {m.text}
            </div>
          ))}
          {busy && <div className="typing">{companionName} is thinking…</div>}
        </div>

        {voice.error && <div className="notice" style={{ margin: 0 }}>{voice.error}</div>}

        <div className="chat-input">
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send()}
            placeholder={runDone ? 'Run complete — start a new run or try games ↑' : 'Type your attempt or question…'}
            disabled={busy || runDone}
          />
          <button
            className={`btn mic-btn ${voice.listening ? 'listening' : ''}`}
            onClick={voice.toggle}
            title={voice.supported ? 'Voice input' : 'Voice not supported — type instead'}
            disabled={!voice.supported && !voice.listening}
          >
            {voice.listening ? '⏹' : '🎤'}
          </button>
          <button className="btn" onClick={() => send()} disabled={busy || !input.trim() || runDone}>
            Send
          </button>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center' }}>
          {ttsSupported() && (
            <button
              className="speak-btn"
              title="Stop speech"
              onClick={() => { stopSpeaking(); setCharState(lastResponse?.character_state ?? 'idle'); }}
            >⏹ stop voice</button>
          )}
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>
            {voice.supported ? '🎤 voice + text enabled' : '⌨️ text mode (voice unsupported in this browser)'}
            {runDone && ' · run finished — New Run or Games available above'}
          </span>
        </div>
      </div>
    </div>
  );
}

const FOUND_GUESS = 5;
