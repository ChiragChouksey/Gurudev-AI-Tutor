import React, { useEffect, useState } from 'react';
import { fetchAnalytics } from '../api';

interface Props {
  onBack?: () => void;
}

export default function Analytics({ onBack }: Props) {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetchAnalytics().then(setData).catch((e) => setErr(String(e)));
  }, []);

  if (err) {
    return (
      <div className="analytics">
        <div className="card">
          <p>⚠️ {err}</p>
          {onBack && <button className="btn small ghost" onClick={onBack}>← Back</button>}
        </div>
      </div>
    );
  }
  if (!data) return <div className="analytics"><div className="card"><p>Loading analytics…</p></div></div>;

  const d = data as {
    totalSessions: number;
    totalUsers?: number;
    completedRuns: number;
    completionRate: number;
    totalHintsUsed: number;
    avgHintsPerCompletedRun: number;
    clarificationQuestionsUsed: number;
    understandingLabelDistribution: Record<string, number>;
    languageDistribution?: Record<string, number>;
    universeDistribution?: Record<string, number>;
    gameParticipation: Record<string, number>;
    injectionAttemptsBlocked: number;
    historyEntriesCount?: number;
    totalXPAwarded: number;
    recentUsers?: {
      id: string;
      mobile: string;
      preferredUniverse: string;
      preferredLanguage: string;
      lastLoginAt: number;
    }[];
    note: string;
  };

  return (
    <div className="analytics">
      <div className="row-between" style={{ marginBottom: 14 }}>
        <h2 style={{ margin: 0 }}>
          Admin Analytics &amp; Monitoring{' '}
          <span style={{ fontSize: 13, color: 'var(--muted)', fontWeight: 400 }}>
            (persisted platform telemetry)
          </span>
        </h2>
        {onBack && (
          <button className="btn small ghost" onClick={onBack}>← Back</button>
        )}
      </div>

      <div className="notice">{d.note}</div>

      <div className="grid">
        <div className="card stat"><div className="num">{d.totalUsers ?? 0}</div><div className="lbl">verified users</div></div>
        <div className="card stat"><div className="num">{d.totalSessions}</div><div className="lbl">total sessions</div></div>
        <div className="card stat"><div className="num">{d.completedRuns}</div><div className="lbl">completed runs</div></div>
        <div className="card stat"><div className="num">{Math.round(d.completionRate * 100)}%</div><div className="lbl">completion rate</div></div>
        <div className="card stat"><div className="num">{d.totalHintsUsed}</div><div className="lbl">hints used</div></div>
        <div className="card stat"><div className="num">{(d.avgHintsPerCompletedRun ?? 0).toFixed(1)}</div><div className="lbl">avg hints / run</div></div>
        <div className="card stat"><div className="num">{d.historyEntriesCount ?? 0}</div><div className="lbl">history notes</div></div>
        <div className="card stat"><div className="num">{d.injectionAttemptsBlocked}</div><div className="lbl">injections blocked</div></div>
        <div className="card stat"><div className="num">{d.totalXPAwarded}</div><div className="lbl">XP awarded</div></div>
      </div>

      <div className="grid-equal">
        <div className="card">
          <h3>Understanding label distribution</h3>
          <table className="dist">
            <tbody>
              {Object.entries(d.understandingLabelDistribution ?? {}).map(([k, v]) => (
                <tr key={k}><td>{k.replace(/_/g, ' ')}</td><td>{String(v)}</td></tr>
              ))}
              {Object.keys(d.understandingLabelDistribution ?? {}).length === 0 && (
                <tr><td colSpan={2} style={{ color: 'var(--muted)' }}>No completed runs yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="card">
          <h3>Language &amp; Game Activity</h3>
          <table className="dist">
            <tbody>
              {Object.entries(d.languageDistribution ?? {}).map(([k, v]) => (
                <tr key={`lang-${k}`}><td>Language: {k}</td><td>{String(v)} sessions</td></tr>
              ))}
              {Object.entries(d.gameParticipation ?? {}).map(([k, v]) => (
                <tr key={`game-${k}`}><td>Game: {k}</td><td>{String(v)} plays</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <h3>Recent Verified Users (Masked for Privacy)</h3>
        <table className="dist">
          <thead>
            <tr>
              <th>User</th>
              <th>Mobile</th>
              <th>Universe</th>
              <th>Language</th>
              <th>Last Login</th>
            </tr>
          </thead>
          <tbody>
            {(d.recentUsers ?? []).map((u) => (
              <tr key={u.id}>
                <td><code>{u.id}</code></td>
                <td>{u.mobile}</td>
                <td>{u.preferredUniverse}</td>
                <td>{u.preferredLanguage}</td>
                <td>{new Date(u.lastLoginAt).toLocaleString()}</td>
              </tr>
            ))}
            {(d.recentUsers ?? []).length === 0 && (
              <tr><td colSpan={5} style={{ color: 'var(--muted)' }}>No verified mobile logins yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
