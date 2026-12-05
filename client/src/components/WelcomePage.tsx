import React, { useState } from 'react';
import BrandLogo from './BrandLogo';
import { enterAccount } from '../api';
import { LanguageCode, SessionInfo, SyntheticAccount } from '../types';
import { LANGUAGES } from '../i18n';

interface Props {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onEnter: (account: SyntheticAccount, session: SessionInfo) => void;
  provider: string;
  demoMode: boolean;
}

export default function WelcomePage({
  language,
  onLanguageChange,
  onEnter,
  provider,
  demoMode,
}: Props) {
  const [mode, setMode] = useState<'none' | 'create'>('none');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const launch = async (kind: 'guest' | 'demo' | 'create') => {
    setErr(null);
    if (kind === 'create' && !displayName.trim()) {
      setErr('Please enter a display name for your synthetic demo profile.');
      return;
    }
    setBusy(true);
    try {
      const res = await enterAccount(kind, displayName.trim(), language);
      onEnter(res.account, res.session);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to connect to the server.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="welcome-shell">
      <span className="wp-particle" style={{ left: '12%', width: 6, height: 6, animationDuration: '22s', animationDelay: '0s' }} />
      <span className="wp-particle" style={{ left: '28%', width: 4, height: 4, animationDuration: '30s', animationDelay: '6s' }} />
      <span className="wp-particle" style={{ left: '55%', width: 7, height: 7, animationDuration: '26s', animationDelay: '3s' }} />
      <span className="wp-particle" style={{ left: '74%', width: 4, height: 4, animationDuration: '34s', animationDelay: '9s' }} />
      <span className="wp-particle" style={{ left: '88%', width: 5, height: 5, animationDuration: '24s', animationDelay: '12s' }} />
      <header className="welcome-nav">
        <div className="welcome-brand-inline">
          <BrandLogo size={34} />
          <span className="brand-name">Gurudev AI Tutor</span>
        </div>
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
      </header>

      <main className="welcome-center">
        <div className="welcome-hero">
          <div className="welcome-identity">
            <BrandLogo size={48} />
            <div>
              <h1 className="welcome-title">Gurudev AI Tutor</h1>
              <p className="welcome-tagline">Teach, Don&apos;t Tell.</p>
            </div>
          </div>

          <p className="welcome-desc">
            Your personal AI learning companion. Ask questions, explore new ideas,
            understand difficult concepts and learn at your own pace.
          </p>

          {demoMode && (
            <div className="subtle-banner">
              Demo AI mode active ({provider}) — add <code>GEMINI_API_KEY</code> in <code>server/.env</code> for live Gemini responses.
            </div>
          )}

          {mode === 'none' ? (
            <div className="welcome-actions">
              <button
                type="button"
                className="btn-primary"
                disabled={busy}
                onClick={() => void launch('guest')}
              >
                {busy ? 'Opening workspace…' : 'Continue as Guest'}
              </button>
              <button
                type="button"
                className="btn-secondary"
                disabled={busy}
                onClick={() => { setMode('create'); setErr(null); }}
              >
                Create Account
              </button>

            </div>
          ) : (
            <form
              className="create-box"
              onSubmit={(e) => { e.preventDefault(); void launch('create'); }}
            >
              <label className="field-label" htmlFor="demo-name">
                Choose a display name (no email or phone required)
              </label>
              <input
                id="demo-name"
                className="input-field"
                placeholder="e.g. Priya, Aarav, Alex"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={60}
                autoFocus
              />
              <div className="welcome-actions" style={{ marginTop: 12 }}>
                <button type="submit" className="btn-primary" disabled={busy}>
                  {busy ? 'Creating…' : 'Create & Open Workspace'}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => { setMode('none'); setErr(null); }}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {err && <div className="error-banner">{err}</div>}
        </div>
      </main>

      <footer className="welcome-footer">
        Privacy-first · Anonymous sessions · No personal data collected
      </footer>
    </div>
  );
}
