import React, { useEffect, useRef, useState } from 'react';
import MarkdownText from './MarkdownText';
import {
  deepResearch,
  deleteResearch,
  getResearch,
  listResearch,
  quickResearch,
  researchFollowup,
  ResearchProgress,
} from '../api';
import { LanguageCode, ResearchReport, ResearchSource } from '../types';

type Mode = 'quick' | 'deep';
type Level = 'any' | 'beginner' | 'intermediate' | 'advanced';

const STEP_LABELS: Record<string, string> = {
  understanding: 'Understanding the question',
  planning: 'Breaking into subtopics',
  searching: 'Searching the web',
  reviewing: 'Reviewing sources',
  comparing: 'Comparing information',
  writing: 'Preparing the report',
  done: 'Report ready',
};

function SourceRow({ s, index }: { s: ResearchSource; index: number }) {
  return (
    <li className="rsrc-row">
      <span className="rsrc-num">[{index + 1}]</span>
      <div className="rsrc-main">
        <a href={s.url} target="_blank" rel="noopener noreferrer" className="rsrc-title">
          {s.title}
        </a>
        <span className="rsrc-meta">
          {s.publisher ?? 'web'}{s.publishedDate ? ` · ${s.publishedDate.slice(0, 10)}` : ''} · accessed {s.accessedAt}
        </span>
        {s.snippet && <span className="rsrc-snippet">{s.snippet.slice(0, 180)}…</span>}
      </div>
    </li>
  );
}

function VideoCard({ v }: { v: ResearchReport['videos'][number] }) {
  const [showNote, setShowNote] = useState(false);
  return (
    <a className="yt-card" href={v.url} target="_blank" rel="noopener noreferrer">
      <div className="yt-thumb">
        {v.thumbnail ? <img src={v.thumbnail} alt="" loading="lazy" /> : <div className="yt-thumb-fallback">▶</div>}
        {v.duration && <span className="yt-dur">{v.duration}</span>}
      </div>
      <div className="yt-info">
        <div className="yt-title">{v.title}</div>
        <div className="yt-channel">{v.channelName}{v.publishedAt ? ` · ${v.publishedAt.slice(0, 10)}` : ''}</div>
        <button
          type="button"
          className="yt-more"
          onClick={(e) => { e.preventDefault(); setShowNote((x) => !x); }}
        >
          {showNote ? 'Hide note' : 'Why this video?'}
        </button>
        {showNote && <div className="yt-note">Matched on topic and level — open to verify fit for your level.</div>}
      </div>
    </a>
  );
}

interface Props {
  language: LanguageCode;
  onLanguageChange: (l: LanguageCode) => void;
}

export default function ResearchView({ language }: Props) {
  const [mode, setMode] = useState<Mode>('quick');
  const [level, setLevel] = useState<Level>('any');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [steps, setSteps] = useState<ResearchProgress[]>([]);
  const [report, setReport] = useState<ResearchReport | null>(null);
  const [history, setHistory] = useState<ResearchReport[]>([]);
  const [followQ, setFollowQ] = useState('');
  const [followA, setFollowA] = useState<string | null>(null);
  const [followBusy, setFollowBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listResearch().then((r) => setHistory(r.reports)).catch(() => {});
  }, [report?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [followA, steps.length]);

  const run = async () => {
    const q = query.trim();
    if (!q || busy) return;
    setErr(null); setReport(null); setFollowA(null); setSteps([]); setBusy(true);
    try {
      const r = mode === 'quick'
        ? (await quickResearch(q, language, level === 'any' ? undefined : level)).report
        : await deepResearch(q, language, level === 'any' ? undefined : level, (s) =>
            setSteps((prev) => [...prev, s]));
      setReport(r);
      setHistory((prev) => [r, ...prev.filter((x) => x.id !== r.id)]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Research failed — please try again.');
    } finally {
      setBusy(false);
    }
  };

  const openReport = async (id: string) => {
    setErr(null); setFollowA(null);
    try {
      const { report: r } = await getResearch(id);
      setReport(r); setSteps([]); setQuery(r.query);
    } catch {
      setErr('Could not load that report.');
    }
  };

  const askFollow = async () => {
    const q = followQ.trim();
    if (!q || !report || followBusy) return;
    setFollowBusy(true); setErr(null);
    try {
      const res = await researchFollowup(report.id, q);
      setFollowA(res.text);
      setFollowQ('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Follow-up failed.');
    } finally {
      setFollowBusy(false);
    }
  };

  const remove = async (id: string) => {
    await deleteResearch(id).catch(() => {});
    setHistory((prev) => prev.filter((r) => r.id !== id));
    if (report?.id === id) setReport(null);
  };

  return (
    <div className="research-view">
      {!report && (
        <div className="research-landing">
          <h1 className="research-title">AI Search &amp; Deep Research</h1>
          <p className="research-sub">
            Ask anything — get cited answers from live web sources, or run a full multi-source research report.
          </p>
          <div className="research-controls">
            <div className="mode-toggle" role="tablist" aria-label="Research mode">
              <button
                type="button" role="tab" aria-selected={mode === 'quick'}
                className={`mode-btn ${mode === 'quick' ? 'active' : ''}`}
                onClick={() => setMode('quick')}
              >
                ⚡ Quick Search
              </button>
              <button
                type="button" role="tab" aria-selected={mode === 'deep'}
                className={`mode-btn ${mode === 'deep' ? 'active' : ''}`}
                onClick={() => setMode('deep')}
              >
                🔬 Deep Research
              </button>
            </div>
            <select
              className="select-pill" value={level} aria-label="Learning level"
              onChange={(e) => setLevel(e.target.value as Level)}
            >
              <option value="any">Any level</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
          <form
            className="research-form"
            onSubmit={(e) => { e.preventDefault(); void run(); }}
          >
            <input
              className="input-field research-input" value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={mode === 'quick'
                ? 'Ask anything — e.g. "What is quantum computing?"'
                : 'Research anything — e.g. "Deep dive into electric vehicles in India"'}
              aria-label="Research query"
              maxLength={400}
            />
            <button type="submit" className="btn-primary" disabled={busy || !query.trim()}>
              {busy ? (mode === 'deep' ? 'Researching…' : 'Searching…') : mode === 'deep' ? 'Start Research' : 'Search'}
            </button>
          </form>
          {busy && mode === 'deep' && (
            <div className="research-progress" aria-live="polite">
              {steps.map((s, i) => (
                <div key={i} className="rp-step done">
                  <span className="rp-dot">✓</span>
                  <span>{STEP_LABELS[s.label] ?? s.label}{s.detail ? ` — ${s.detail}` : ''}</span>
                </div>
              ))}
              <div className="rp-step active"><span className="rp-dot spin">◌</span><span>Working…</span></div>
            </div>
          )}
          {err && <div className="error-banner">{err}</div>}
          {history.length > 0 && (
            <div className="research-history">
              <h3>Recent research</h3>
              <div className="mini-list">
                {history.slice(0, 8).map((r) => (
                  <div key={r.id} className="mini-row research-hist-row">
                    <button type="button" className="mini-title link-btn" onClick={() => void openReport(r.id)}>
                      {r.mode === 'deep' ? '🔬' : '⚡'} {r.title}
                    </button>
                    <button type="button" className="conv-action" aria-label="Delete report" onClick={() => void remove(r.id)}>✕</button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {report && (
        <article className="research-report">
          <div className="rr-head">
            <button type="button" className="btn-secondary small" onClick={() => setReport(null)}>
              ← New research
            </button>
            <span className="rr-badge">{report.mode === 'deep' ? 'Deep Research' : 'Quick Search'}</span>
          </div>
          <h1 className="rr-title">{report.title}</h1>
          <p className="rr-query">Research question: <em>{report.query}</em></p>

          {report.insufficientSources && (
            <div className="subtle-banner">
              ⚠️ Few sources were retrieved for this topic — treat the answer as AI-generated explanation
              rather than fully verified research.
            </div>
          )}

          <div className="rr-body">
            <MarkdownText text={report.report} />
          </div>

          {report.sources.length > 0 && (
            <section className="rr-sources">
              <h2>Sources ({report.sources.length})</h2>
              <ol className="rsrc-list">
                {report.sources.map((s, i) => <SourceRow key={s.url} s={s} index={i} />)}
              </ol>
              <p className="muted-xs">
                Citations [S1], [S2]… in the report map to this verified source list. All links open the original publisher.
              </p>
            </section>
          )}

          {report.videos.length > 0 && (
            <section className="rr-videos">
              <h2>📺 Learn with videos</h2>
              <div className="yt-grid">
                {report.videos.map((v) => <VideoCard key={v.videoId} v={v} />)}
              </div>
            </section>
          )}

          <section className="rr-followup">
            <h2>Ask a follow-up</h2>
            <div className="rr-follow-row">
              <input
                className="input-field" value={followQ}
                onChange={(e) => setFollowQ(e.target.value)}
                placeholder='e.g. "Explain this in simpler language" or "Create a quiz from this"'
                onKeyDown={(e) => { if (e.key === 'Enter') void askFollow(); }}
                aria-label="Follow-up question"
              />
              <button type="button" className="btn-primary" onClick={() => void askFollow()} disabled={followBusy || !followQ.trim()}>
                {followBusy ? 'Thinking…' : 'Ask'}
              </button>
            </div>
            {followA && (
              <div className="rr-follow-answer">
                <MarkdownText text={followA} />
              </div>
            )}
            {err && <div className="error-banner">{err}</div>}
          </section>
        </article>
      )}
      <div ref={bottomRef} />
    </div>
  );
}
