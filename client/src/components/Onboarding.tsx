import React, { useState } from 'react';
import { UNIVERSES } from '../universes';
import { LanguageCode, SessionInfo } from '../types';
import { LANGUAGES, t } from '../i18n';
import OtpLoginModal from './OtpLoginModal';

interface Props {
  onPick: (universe: string, interaction: 'text' | 'voice', language: LanguageCode) => Promise<void> | void;
  onPreviewTheme?: (universe: string) => void;
  onOtpSuccess: (session: SessionInfo) => void;
  voiceSupported: boolean;
  provider: string;
  demoMode: boolean;
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  error?: string | null;
}

export default function Onboarding({
  onPick,
  onPreviewTheme,
  onOtpSuccess,
  voiceSupported,
  provider,
  demoMode,
  language,
  onLanguageChange,
  error,
}: Props) {
  const [uni, setUni] = useState<string | null>(null);
  const [mode, setMode] = useState<'text' | 'voice'>('text');
  const [busy, setBusy] = useState(false);
  const [showOtp, setShowOtp] = useState(false);
  const dict = t(language);

  const selectUniverse = (id: string) => {
    setUni(id);
    onPreviewTheme?.(id);
  };

  const handleEnter = async () => {
    if (!uni || busy) return;
    setBusy(true);
    try {
      await onPick(uni, mode, language);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="onboard">
      <h1>Teach, <span>Don't Tell</span></h1>
      <p className="sub">{dict.taglineSub}</p>

      {demoMode && (
        <div className="notice" style={{ maxWidth: 580, margin: '0 auto 18px' }}>
          Demo mode active — no Gemini API key found. The app works fully with a clearly-labelled
          fallback tutor. Add <code>GEMINI_API_KEY</code> to <code>server/.env</code> for the live AI.
        </div>
      )}

      {error && <div className="err-box" style={{ maxWidth: 560, margin: '0 auto 16px' }}>{error}</div>}

      <div className="uni-grid" role="group" aria-label="Choose a learning universe">
        {UNIVERSES.map((u) => {
          const selected = uni === u.id;
          return (
            <button
              type="button"
              key={u.id}
              className={`uni-card ${selected ? 'selected' : ''}`}
              aria-pressed={selected}
              onClick={() => selectUniverse(u.id)}
            >
              <div className="icon">{u.icon}</div>
              <h3>{u.name}</h3>
              <p>{u.desc}</p>
              <div className="who">Meet {u.companion} — “{u.tagline}”</div>
            </button>
          );
        })}
      </div>

      <div className="mode-pick" role="group" aria-label="Choose language">
        {LANGUAGES.map((l) => (
          <button
            type="button"
            key={l.id}
            className={`btn small ${language === l.id ? '' : 'ghost'}`}
            onClick={() => onLanguageChange(l.id)}
          >
            {l.label}
          </button>
        ))}
      </div>

      <div className="mode-pick">
        <button
          type="button"
          className={`btn ${mode === 'text' ? '' : 'ghost'}`}
          onClick={() => setMode('text')}
        >
          ⌨️ {dict.textMode}
        </button>
        <button
          type="button"
          className={`btn ${mode === 'voice' ? '' : 'ghost'}`}
          onClick={() => voiceSupported && setMode('voice')}
          disabled={!voiceSupported}
          title={voiceSupported ? 'Talk to your companion' : 'Voice not supported in this browser'}
        >
          🎤 {dict.voiceMode}
        </button>
      </div>

      <div style={{ marginTop: 22, display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn"
          style={{ fontSize: 16, padding: '13px 30px' }}
          disabled={!uni || busy}
          onClick={handleEnter}
        >
          {busy
            ? 'Starting session…'
            : uni
              ? `Enter ${UNIVERSES.find((u) => u.id === uni)!.name} →`
              : dict.chooseUniverse}
        </button>
        <button
          type="button"
          className="btn ghost"
          onClick={() => setShowOtp((s) => !s)}
        >
          {showOtp ? 'Hide Mobile Sign-In' : '📱 Mobile OTP Sign-In'}
        </button>
      </div>

      {showOtp && (
        <OtpLoginModal
          onSuccess={onOtpSuccess}
          onClose={() => setShowOtp(false)}
        />
      )}

      <div className="footer-note">
        AI: {provider} · anonymous guest session or verified mobile OTP
      </div>
    </div>
  );
}
