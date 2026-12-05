import React, { useState } from 'react';
import BrandLogo from './BrandLogo';
import { UNIVERSES } from '../universes';
import { LanguageCode } from '../types';
import { LANGUAGES } from '../i18n';

interface Props {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onPick: (universeId: string) => Promise<void> | void;
  onBack?: () => void;
}

export default function UniverseSelect({ language, onLanguageChange, onPick, onBack }: Props) {
  const [uni, setUni] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const enter = async () => {
    if (!uni || busy) return;
    setBusy(true);
    try {
      await onPick(uni);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="welcome-shell universe-shell">
      <header className="welcome-nav">
        <div className="welcome-brand-inline">
          <BrandLogo size={34} />
          <span className="brand-name">Gurudev AI Tutor</span>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <select
            className="select-pill"
            value={language}
            onChange={(e) => onLanguageChange(e.target.value as LanguageCode)}
            aria-label="Preferred language"
          >
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>{l.label}</option>
            ))}
          </select>
          {onBack && (
            <button type="button" className="btn-text small" onClick={onBack}>
              ← Back
            </button>
          )}
        </div>
      </header>

      <main className="welcome-center">
        <div className="universe-pick">
          <h1 className="universe-title">Choose your learning universe</h1>
          <p className="universe-sub">
            Pick the world your AI companion lives in — it sets the theme, companion and vibe of your workspace.
            You can change it anytime without losing progress.
          </p>

          <div className="uni-grid" role="group" aria-label="Choose a learning universe">
            {UNIVERSES.map((u) => (
              <button
                type="button"
                key={u.id}
                className={`uni-card ${uni === u.id ? 'selected' : ''}`}
                aria-pressed={uni === u.id}
                onClick={() => setUni(u.id)}
                onMouseEnter={() => document.documentElement.setAttribute('data-universe', u.id)}
                onMouseLeave={() => document.documentElement.setAttribute('data-universe', 'minimal')}
                onFocus={() => document.documentElement.setAttribute('data-universe', u.id)}
                onBlur={() => document.documentElement.setAttribute('data-universe', 'minimal')}
              >
                <div className="icon">{u.icon}</div>
                <h3>{u.name}</h3>
                <p>{u.desc}</p>
                <div className="who">Meet {u.companion} — “{u.tagline}”</div>
              </button>
            ))}
          </div>

          <div style={{ marginTop: 24, display: 'flex', justifyContent: 'center' }}>
            <button
              type="button"
              className="btn-primary"
              style={{ fontSize: 16, padding: '13px 34px' }}
              disabled={!uni || busy}
              onClick={() => void enter()}
            >
              {busy
                ? 'Opening workspace…'
                : uni
                  ? `Enter ${UNIVERSES.find((u) => u.id === uni)!.name} →`
                  : 'Select a universe to continue'}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
