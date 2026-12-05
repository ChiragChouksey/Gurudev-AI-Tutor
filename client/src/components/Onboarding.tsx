import React, { useState } from 'react';
import { UNIVERSES } from '../universes';

interface Props {
  onPick: (universe: string, interaction: 'text' | 'voice') => void;
  voiceSupported: boolean;
  provider: string;
  demoMode: boolean;
}

export default function Onboarding({ onPick, voiceSupported, provider, demoMode }: Props) {
  const [uni, setUni] = useState<string | null>(null);
  const [mode, setMode] = useState<'text' | 'voice'>('text');

  return (
    <div className="onboard">
      <h1>Teach, <span>Don't Tell</span></h1>
      <p className="sub">
        An immersive AI learning universe. Your companion won't hand you answers —
        it'll ask the right questions until <em>you</em> discover them.
      </p>
      {demoMode && (
        <div className="notice" style={{ maxWidth: 560, margin: '0 auto 18px' }}>
          Demo mode active — no Gemini API key found. The app works fully, but tutor replies
          come from a clearly-labelled fallback. Add <code>GEMINI_API_KEY</code> to <code>server/.env</code> for the real AI.
        </div>
      )}
      <div className="uni-grid">
        {UNIVERSES.map((u) => (
          <div
            key={u.id}
            className="uni-card"
            style={uni === u.id ? { borderColor: 'var(--accent)', transform: 'translateY(-4px)' } : undefined}
            onClick={() => setUni(u.id)}
          >
            <div className="icon">{u.icon}</div>
            <h3>{u.name}</h3>
            <p>{u.desc}</p>
            <div className="who">Meet {u.companion} — “{u.tagline}”</div>
          </div>
        ))}
      </div>
      <div className="mode-pick">
        <button
          className={`btn ${mode === 'text' ? '' : 'ghost'}`}
          onClick={() => setMode('text')}
        >⌨️ Text mode</button>
        <button
          className={`btn ${mode === 'voice' ? '' : 'ghost'}`}
          onClick={() => voiceSupported && setMode('voice')}
          disabled={!voiceSupported}
          title={voiceSupported ? 'Talk to your companion' : 'Voice not supported in this browser'}
        >🎤 Voice mode</button>
      </div>
      <div style={{ marginTop: 22 }}>
        <button
          className="btn"
          style={{ fontSize: 16, padding: '14px 34px' }}
          disabled={!uni}
          onClick={() => uni && onPick(uni, mode)}
        >
          {uni ? `Enter ${UNIVERSES.find((u) => u.id === uni)!.name} →` : 'Choose a universe to begin'}
        </button>
      </div>
      <div className="footer-note">AI: {provider} · anonymous session · no sign-up, no personal data</div>
    </div>
  );
}
