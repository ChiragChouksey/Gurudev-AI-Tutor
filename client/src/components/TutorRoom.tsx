import React, { useEffect, useRef, useState } from 'react';
import Companion from './Companion';
import BinarySearchViz from './BinarySearchViz';
import { ChatMsg, TutorResponse, CharacterState, RunState } from '../types';
import { sendMessage, resetRun } from '../api';
import { useSpeechRecognition, speak, stopSpeaking, ttsSupported } from '../hooks/useSpeech';

interface Props {
  sessionId: string;
  universe: string;
  companionName: string;
  initialHistory: ChatMsg[];
  initialRun?: RunState;
  interaction?: 'text' | 'voice';
  runCompleted: boolean;
  demoMode: boolean;
  onRunChanged: (r: TutorResponse) => void;
  onReset: () => void;
  onExit: () => void;
}

const TAGS: Record<string, string> = {
  hint: '💡 Hint', question: '❓ Question', explanation: '📖 Explanation',
  redirect: '🧭 Redirect', solution: '🗝️ Solution', summary: '🏁 Summary',
};

export default function TutorRoom({
  sessionId, universe, companionName, initialHistory, initialRun, interaction = 'text',
  runCompleted, demoMode, onRunChanged, onReset, onExit,
}: Props) {
  const [messages, setMessages] = useState<ChatMsg[]>(initialHistory);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [charState, setCharState] = useState<CharacterState>('idle');
  const [lastResponse, setLastResponse] = useState<TutorResponse | null>(null);
  const [runDone, setRunDone] = useState(runCompleted);
  // M6: counters survive reload — seed from the persisted run state.
  const [turnsUsed, setTurnsUsed] = useState(initialRun?.learnerTurns ?? 0);
  const [hintsUsed, setHintsUsed] = useState(initialRun?.hintsUsed ?? 0);
  const [guessIdx, setGuessIdx] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const autoVoiceTried = useRef(false);

  const scrollDown = () => {
    requestAnimationFrame(() => {
      boxRef.current?.scrollTo({ top: boxRef.current.scrollHeight, behavior: 'smooth' });
    });
  };
  useEffect(scrollDown, [messages, busy]);

  const deliver = (resp: TutorResponse) => {
    setMessages((m) => [
      ...m,
      { role: 'tutor', text: `${TAGS[resp.response_type] ?? ''} ${resp.response}`, at: Date.now() },
    ]);
    setCharState(resp.character_state);
    setLastResponse(resp);
    setTurnsUsed(resp.turn_number);
    setHintsUsed(resp.hint_number);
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
    onResult: (text) => { void send(text); },
    // H6: when recognition stops/errors the companion returns to idle
    // (only if it is still in the listening pose — don't clobber 'thinking').
    onStateChange: (s) => {
      if (s === 'listening') setCharState('listening');
      else setCharState((prev) => (prev === 'listening' ? 'idle' : prev));
    },
  });

  // H5: honour the chosen interaction mode — voice-first users get the mic
  // armed automatically (once); text-first users get a focused text box.
  useEffect(() => {
    if (interaction === 'voice' && voice.supported && !autoVoiceTried.current && !runDone) {
      autoVoiceTried.current = true;
      voice.start();
    }
    if (interaction === 'text') inputRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interaction, voice.supported, runDone]);

  const doReset = async () => {
    stopSpeaking();
    await resetRun(sessionId);
    setMessages([]);
    setLastResponse(null);
    setTurnsUsed(0);
    setHintsUsed(0);
    setRunDone(false);
    setCharState('idle');
    onReset();
  };

  const turnDisplay = Math.min(turnsUsed + (runDone ? 0 : 1), 3);

  return (
    <div className="grid-2">
      {/* companion column — H4: sticky only on desktop via CSS class */}
      <div className="card companion-wrap companion-sticky">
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
          <button className="btn small ghost" onClick={onExit} aria-label="Back to dashboard">← Dashboard</button>
          <span className="chip">Turn <b>{turnDisplay}/3</b></span>
          <span className="chip">Hints <b>{hintsUsed}/2</b></span>
          {runDone && <span className="chip" style={{ color: 'var(--good)' }}>✅ Run complete</span>}
          <div style={{ flex: 1 }} />
          <button className="btn small ghost" onClick={doReset}>↺ Start New Run</button>
        </div>

        <div className="chat-box" ref={boxRef} aria-live="polite" aria-label="Conversation with your AI companion">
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
            placeholder={
              runDone
                ? 'Run complete — start a new run or try games ↑'
                : interaction === 'voice'
                  ? `Speak or type to ${companionName}…`
                  : 'Type your attempt or question…'
            }
            disabled={busy || runDone}
            aria-label="Message to your AI companion"
          />
          <button
            className={`btn mic-btn ${voice.listening ? 'listening' : ''}`}
            onClick={voice.toggle}
            aria-label={voice.listening ? 'Stop listening' : 'Start voice input'}
            aria-pressed={voice.listening}
            title={voice.supported ? 'Voice input' : 'Voice not supported — type instead'}
            disabled={!voice.supported && !voice.listening}
          >
            {voice.listening ? '⏹' : '🎤'}
          </button>
          <button className="btn" onClick={() => send()} disabled={busy || !input.trim() || runDone} aria-label="Send message">
            Send
          </button>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center' }}>
          {ttsSupported() && (
            <button
              className="speak-btn"
              title="Stop speech"
              aria-label="Stop companion speech"
              onClick={() => { stopSpeaking(); setCharState(lastResponse?.character_state ?? 'idle'); }}
            >⏹ stop voice</button>
          )}
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>
            {interaction === 'voice' ? '🎤 voice-first mode' : voice.supported ? '🎤 voice + text enabled' : '⌨️ text mode (voice unsupported in this browser)'}
            {runDone && ' · run finished — New Run or Games available above'}
          </span>
        </div>
      </div>
    </div>
  );
}

const FOUND_GUESS = 5;
