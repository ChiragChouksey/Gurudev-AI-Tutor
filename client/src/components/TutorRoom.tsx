import React, { useEffect, useRef, useState } from 'react';
import Companion from './Companion';
import BinarySearchViz from './BinarySearchViz';
import { ChatMsg, TutorResponse, CharacterState, LanguageCode } from '../types';
import { sendMessage, resetRun, createHistoryEntry } from '../api';
import { useSpeechRecognition, speak, stopSpeaking, ttsSupported } from '../hooks/useSpeech';
import { speechLocaleFor, t } from '../i18n';

interface Props {
  sessionId: string;
  universe: string;
  language: LanguageCode;
  interaction: 'text' | 'voice';
  companionName: string;
  initialHistory: ChatMsg[];
  initialTurns: number;
  initialHints: number;
  runCompleted: boolean;
  demoMode: boolean;
  onRunChanged: (r: TutorResponse) => void;
  onReset: () => void;
  onBack: () => void;
  onGames: () => void;
  onSavedHistory: () => void;
}

const TAGS: Record<string, string> = {
  hint: '💡 Hint', question: '❓ Question', explanation: '📖 Explanation',
  redirect: '🧭 Redirect', solution: '🗝️ Solution', summary: '🏁 Summary',
};

export default function TutorRoom({
  sessionId,
  universe,
  language,
  interaction,
  companionName,
  initialHistory,
  initialTurns,
  initialHints,
  runCompleted,
  demoMode,
  onRunChanged,
  onReset,
  onBack,
  onGames,
  onSavedHistory,
}: Props) {
  const [messages, setMessages] = useState<ChatMsg[]>(initialHistory);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [charState, setCharState] = useState<CharacterState>('idle');
  const [lastResponse, setLastResponse] = useState<TutorResponse | null>(null);
  const [runDone, setRunDone] = useState(runCompleted);
  const [guessIdx, setGuessIdx] = useState<number | null>(null);
  const [voiceAuto, setVoiceAuto] = useState(interaction === 'voice');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dict = t(language);
  const locale = speechLocaleFor(language);

  const scrollDown = () => {
    requestAnimationFrame(() => {
      boxRef.current?.scrollTo({ top: boxRef.current.scrollHeight, behavior: 'smooth' });
    });
  };
  useEffect(scrollDown, [messages, busy]);
  useEffect(() => () => stopSpeaking(), []);

  const deliver = (resp: TutorResponse) => {
    setMessages((m) => [
      ...m,
      { role: 'tutor', text: `${TAGS[resp.response_type] ?? ''} ${resp.response}`, at: Date.now() },
    ]);
    setCharState(resp.character_state);
    setLastResponse(resp);
    setRunDone(resp.run_completed);
    onRunChanged(resp);
    if (voiceAuto && ttsSupported()) {
      setCharState('speaking');
      speak(resp.response, undefined, () => setCharState(resp.character_state), locale);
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
      deliver(resp);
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
    locale,
    onResult: (text) => { void send(text); },
    onStateChange: (s) => {
      if (s === 'listening') setCharState('listening');
      else if (s === 'idle') setCharState((prev) => (prev === 'listening' ? 'idle' : prev));
    },
  });

  const doReset = async () => {
    stopSpeaking();
    try {
      await resetRun(sessionId);
      setMessages([]);
      setLastResponse(null);
      setRunDone(false);
      setGuessIdx(null);
      setCharState('idle');
      onReset();
    } catch (e) {
      setMessages((m) => [
        ...m,
        { role: 'tutor', text: `⚠️ ${e instanceof Error ? e.message : 'Could not reset run.'}`, at: Date.now() },
      ]);
    }
  };

  const saveCurrentToHistory = async () => {
    const lastLearner = [...messages].reverse().find((m) => m.role === 'learner')?.text ?? '';
    const lastTutor = [...messages].reverse().find((m) => m.role === 'tutor')?.text ?? '';
    try {
      await createHistoryEntry(sessionId, {
        title: `Binary Search Session (${companionName})`,
        query: lastLearner || 'Array [3, 8, 12, 17, 23, 31, 38, 42, 56], target 31',
        notes: lastTutor || 'Saved during tutoring session.',
      });
      setSavedNotice('Saved to History!');
      onSavedHistory();
      setTimeout(() => setSavedNotice(null), 2500);
    } catch {
      setSavedNotice('Failed to save note.');
    }
  };

  const currentTurns = lastResponse?.turn_number ?? initialTurns;
  const currentHints = lastResponse?.hint_number ?? initialHints;

  return (
    <div className="grid-2">
      <div className="card companion-wrap companion-sticky">
        <Companion universe={universe} state={charState} size={185} />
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

      <div className="card chat-col">
        {demoMode && (
          <div className="notice">
            ⚠️ Demo mode: no GEMINI_API_KEY configured, so replies come from a labelled fallback tutor.
          </div>
        )}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button className="btn small ghost" onClick={onBack}>← {dict.backToDashboard}</button>
          <span className="chip">Turn <b>{Math.min(currentTurns + (runDone ? 0 : 1), 3)}/3</b></span>
          <span className="chip">Hints <b>{currentHints}/2</b></span>
          {runDone && <span className="chip" style={{ color: 'var(--good)' }}>✅ Run complete</span>}
          <div style={{ flex: 1 }} />
          <button className="btn small ghost" onClick={onGames}>🎮 {dict.practiceGames}</button>
          <button className="btn small ghost" onClick={doReset}>↺ {dict.newRun}</button>
        </div>

        <div className="chat-box" ref={boxRef} role="log" aria-live="polite" aria-label="Tutor conversation">
          {messages.length === 0 && (
            <div className="typing">
              {companionName} is ready. The array <b>[3, 8, 12, 17, 23, 31, 38, 42, 56]</b> is sorted,
              target is <b>31</b>. Tell me your first attempt — e.g. &quot;I think mid is 4 and arr[4]=23 &lt; 31, so I&apos;ll search right&quot;.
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
            placeholder={runDone ? dict.runCompletePlaceholder : dict.typePlaceholder}
            disabled={busy || runDone}
            aria-label="Message to companion"
          />
          <button
            className={`btn mic-btn ${voice.listening ? 'listening' : ''}`}
            onClick={voice.toggle}
            aria-label={voice.listening ? 'Stop voice input' : 'Start voice input'}
            aria-pressed={voice.listening}
            title={voice.supported ? 'Voice input' : 'Voice not supported — type instead'}
            disabled={!voice.supported && !voice.listening}
          >
            {voice.listening ? '⏹' : '🎤'}
          </button>
          <button className="btn" onClick={() => send()} disabled={busy || !input.trim() || runDone}>
            {dict.send}
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, marginTop: 4, alignItems: 'center', flexWrap: 'wrap' }}>
          {ttsSupported() && (
            <>
              <button
                className="speak-btn"
                onClick={() => setVoiceAuto((v) => !v)}
              >
                {voiceAuto ? '🔊 Voice reply: ON' : '🔇 Voice reply: OFF'}
              </button>
              <button
                className="speak-btn"
                title="Stop speech"
                onClick={() => { stopSpeaking(); setCharState(lastResponse?.character_state ?? 'idle'); }}
              >
                ⏹ stop voice
              </button>
            </>
          )}
          {messages.length > 0 && (
            <button className="speak-btn" onClick={saveCurrentToHistory}>
              💾 {dict.saveToHistory}
            </button>
          )}
          {savedNotice && <span style={{ fontSize: 12, color: 'var(--good)' }}>{savedNotice}</span>}
        </div>
      </div>
    </div>
  );
}

const FOUND_GUESS = 5;
