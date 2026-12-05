import { useCallback, useEffect, useRef, useState } from 'react';

// Thin wrappers over the Web Speech API with graceful fallbacks.
// STT: SpeechRecognition / webkitSpeechRecognition.
// TTS: speechSynthesis. No audio is stored or sent anywhere.

export function sttSupported(): boolean {
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function ttsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

interface UseVoiceOptions {
  onResult: (text: string) => void;
  onStateChange?: (state: 'idle' | 'listening') => void;
  locale?: string;
}

export function useSpeechRecognition({ onResult, onStateChange, locale = 'en-US' }: UseVoiceOptions) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<{ stop: () => void; start: () => void } | null>(null);
  const supported = sttSupported();

  const stop = useCallback(() => {
    try { recRef.current?.stop(); } catch { /* noop */ }
    setListening(false);
    onStateChange?.('idle');
  }, [onStateChange]);

  const start = useCallback(() => {
    if (!supported) {
      setError('Speech recognition is not supported in this browser — please type instead.');
      return;
    }
    setError(null);
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = locale;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      const text = e.results?.[0]?.[0]?.transcript ?? '';
      if (text.trim()) onResult(text.trim());
    };
    rec.onend = () => { setListening(false); onStateChange?.('idle'); };
    rec.onerror = (e: { error?: string }) => {
      setListening(false);
      onStateChange?.('idle');
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        setError('Microphone permission denied — you can keep typing, or allow mic access in your browser settings.');
      } else if (e.error !== 'aborted' && e.error !== 'no-speech') {
        setError(`Voice input error: ${e.error}`);
      }
    };
    recRef.current = rec as unknown as { stop: () => void; start: () => void };
    try {
      rec.start();
      setListening(true);
      onStateChange?.('listening');
    } catch {
      setError('Could not start the microphone — please type instead.');
    }
  }, [supported, onResult, onStateChange, locale]);

  useEffect(() => () => { try { recRef.current?.stop(); } catch { /* noop */ } }, []);

  const toggle = useCallback(() => {
    if (listening) stop(); else start();
  }, [listening, start, stop]);

  return { supported, listening, error, start, stop, toggle, clearError: () => setError(null) };
}

// Minimal structural type for the parts of SpeechRecognition we use.
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  start: () => void;
  stop: () => void;
}

export function speak(text: string, onStart?: () => void, onEnd?: () => void, locale = 'en-US'): boolean {
  if (!ttsSupported()) return false;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = locale;
  utter.rate = 1.02;
  utter.pitch = 1.05;
  const voices = window.speechSynthesis.getVoices();
  const langPrefix = locale.split('-')[0];
  const preferred =
    voices.find((v) => v.lang.toLowerCase() === locale.toLowerCase()) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix)) ??
    voices.find((v) => /en/i.test(v.lang));
  if (preferred) utter.voice = preferred;
  utter.onstart = () => onStart?.();
  utter.onend = () => onEnd?.();
  utter.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utter);
  return true;
}

export function stopSpeaking() {
  if (ttsSupported()) window.speechSynthesis.cancel();
}
