import React, { useEffect, useState } from 'react';
import { fetchAnalytics } from '../api';

// Demo admin analytics — synthetic/anonymous aggregate stats only.
export default function Analytics() {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetchAnalytics().then(setData).catch((e) => setErr(String(e)));
  }, []);

  if (err) return <div className="card"><p>⚠️ {err}</p></div>;
  if (!data) return <div className="card"><p>Loading analytics…</p></div>;

  const d = data as {
    totalSessions: number; completedRuns: number; completionRate: number;
    totalHintsUsed: number; avgHintsPerCompletedRun: number;
    clarificationQuestionsUsed: number; understandingLabelDistribution: Record<string, number>;
    gameParticipation: Record<string, number>; injectionAttemptsBlocked: number;
    totalXPAwarded: number; note: string;
  };

  return (
    <div className="analytics">
      <h2>📊 Demo Analytics <span style={{ fontSize: 13, color: 'var(--muted)', fontWeight: 400 }}>(admin view — synthetic anonymous data)</span></h2>
      <div className="notice">{d.note}</div>
      <div className="grid">
        <div className="card stat"><div className="num">{d.totalSessions}</div><div className="lbl">demo sessions</div></div>
        <div className="card stat"><div className="num">{d.completedRuns}</div><div className="lbl">completed runs</div></div>
        <div className="card stat"><div className="num">{Math.round(d.completionRate * 100)}%</div><div className="lbl">completion rate</div></div>
        <div className="card stat"><div className="num">{d.totalHintsUsed}</div><div className="lbl">hints used</div></div>
        <div className="card stat"><div className="num">{d.avgHintsPerCompletedRun.toFixed(1)}</div><div className="lbl">avg hints / run</div></div>
        <div className="card stat"><div className="num">{d.injectionAttemptsBlocked}</div><div className="lbl">injections blocked</div></div>
        <div className="card stat"><div className="num">{d.totalXPAwarded}</div><div className="lbl">XP awarded</div></div>
      </div>
      <div className="card">
        <h3>Understanding label distribution</h3>
        <table className="dist">
          <tbody>
            {Object.entries(d.understandingLabelDistribution).map(([k, v]) => (
              <tr key={k}><td>{k.replace(/_/g, ' ')}</td><td>{String(v)}</td></tr>
            ))}
            {Object.keys(d.understandingLabelDistribution).length === 0 && (
              <tr><td colSpan={2} style={{ color: 'var(--muted)' }}>No completed runs yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="card" style={{ marginTop: 14 }}>
        <h3>Game participation</h3>
        <table className="dist">
          <tbody>
            {Object.entries(d.gameParticipation).map(([k, v]) => (
              <tr key={k}><td>{k}</td><td>{String(v)} plays</td></tr>
            ))}
            {Object.keys(d.gameParticipation).length === 0 && (
              <tr><td colSpan={2} style={{ color: 'var(--muted)' }}>No games played yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
