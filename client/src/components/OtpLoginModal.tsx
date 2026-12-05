import React, { useState } from 'react';
import { requestOtp, verifyOtp } from '../api';
import { SessionInfo } from '../types';

interface Props {
  sessionId?: string;
  onSuccess: (session: SessionInfo) => void;
  onClose?: () => void;
}

function isValidMobileInput(raw: string): boolean {
  const cleaned = raw.replace(/[\s\-()]/g, '');
  return /^\+[1-9]\d{9,14}$/.test(cleaned) || /^[6-9]\d{9}$/.test(cleaned);
}

export default function OtpLoginModal({ sessionId, onSuccess, onClose }: Props) {
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'mobile' | 'otp'>('mobile');
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [masked, setMasked] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const sendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!isValidMobileInput(mobile)) {
      setErr('Enter a valid 10-digit mobile number (e.g. 9876543210) or E.164 format (+919876543210).');
      return;
    }
    setBusy(true);
    try {
      const res = await requestOtp(mobile.trim());
      setMasked(res.maskedMobile);
      setDevOtpHint(res.devOtp ?? null);
      setStep('otp');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'OTP delivery failed — please try again.');
    } finally {
      setBusy(false);
    }
  };

  const submitOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!/^\d{6}$/.test(otp.trim())) {
      setErr('Please enter the 6-digit OTP.');
      return;
    }
    setBusy(true);
    try {
      const res = await verifyOtp(mobile.trim(), otp.trim(), sessionId);
      onSuccess(res.session);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'OTP verification failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card otp-card">
      <div className="row-between" style={{ marginBottom: 8 }}>
        <h3 style={{ margin: 0 }}>Mobile OTP Sign-In</h3>
        {onClose && (
          <button className="btn small ghost" type="button" onClick={onClose}>Close</button>
        )}
      </div>
      <p style={{ color: 'var(--muted)', fontSize: 13, margin: '0 0 12px' }}>
        Verify your mobile number to save your XP, streaks, and research history across devices.
      </p>

      {step === 'mobile' ? (
        <form onSubmit={sendOtp} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <input
            className="field"
            type="tel"
            placeholder="Mobile number (e.g. 9876543210 or +919876543210)"
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            aria-label="Mobile number"
          />
          <button className="btn" type="submit" disabled={busy}>
            {busy ? 'Sending OTP…' : 'Send OTP'}
          </button>
        </form>
      ) : (
        <form onSubmit={submitOtp} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 13, color: 'var(--muted)' }}>
            OTP sent to <b>{masked}</b>.
          </div>
          {devOtpHint && (
            <div className="notice" style={{ marginBottom: 0 }}>
              Local dev OTP: <b>{devOtpHint}</b> (no external SMS provider configured)
            </div>
          )}
          <input
            className="field"
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="Enter 6-digit OTP"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
            aria-label="6-digit OTP"
          />
          <div className="btn-row" style={{ marginTop: 2 }}>
            <button className="btn" type="submit" disabled={busy}>
              {busy ? 'Verifying…' : 'Verify & Continue'}
            </button>
            <button
              className="btn ghost"
              type="button"
              onClick={() => { setStep('mobile'); setOtp(''); setErr(null); }}
            >
              Change Number
            </button>
          </div>
        </form>
      )}

      {err && <div className="err-box">{err}</div>}
    </div>
  );
}
