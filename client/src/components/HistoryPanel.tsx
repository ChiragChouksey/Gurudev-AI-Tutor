import React, { useMemo, useState } from 'react';
import { HistoryEntry } from '../types';
import { createHistoryEntry, editHistoryEntry, removeHistoryEntry } from '../api';

interface Props {
  sessionId: string;
  entries: HistoryEntry[];
  onChange: (entries: HistoryEntry[]) => void;
  onBack: () => void;
}

export default function HistoryPanel({ sessionId, entries, onChange, onBack }: Props) {
  const [filter, setFilter] = useState('');
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newQuery, setNewQuery] = useState('');
  const [newNotes, setNewNotes] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editQuery, setEditQuery] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.query.toLowerCase().includes(q) ||
        e.notes.toLowerCase().includes(q),
    );
  }, [entries, filter]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!newTitle.trim() && !newQuery.trim() && !newNotes.trim()) {
      setErr('Please enter a title, search attempt, or note.');
      return;
    }
    setBusy(true);
    try {
      const { entry } = await createHistoryEntry(sessionId, {
        title: newTitle.trim() || 'Binary Search Note',
        query: newQuery.trim(),
        notes: newNotes.trim(),
      });
      onChange([entry, ...entries]);
      setNewTitle('');
      setNewQuery('');
      setNewNotes('');
      setAdding(false);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Could not save entry.');
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (item: HistoryEntry) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditQuery(item.query);
    setEditNotes(item.notes);
    setErr(null);
  };

  const saveEdit = async (id: string) => {
    setErr(null);
    if (!editTitle.trim() && !editQuery.trim() && !editNotes.trim()) {
      setErr('Title, query, and notes cannot all be empty.');
      return;
    }
    setBusy(true);
    try {
      const { entry } = await editHistoryEntry(sessionId, id, {
        title: editTitle.trim(),
        query: editQuery.trim(),
        notes: editNotes.trim(),
      });
      onChange(entries.map((x) => (x.id === id ? entry : x)));
      setEditingId(null);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Could not update entry.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setErr(null);
    setBusy(true);
    try {
      await removeHistoryEntry(sessionId, id);
      onChange(entries.filter((x) => x.id !== id));
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Could not delete entry.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="analytics">
      <div className="row-between" style={{ marginBottom: 14 }}>
        <h2 style={{ margin: 0 }}>Search &amp; Research History</h2>
        <div className="btn-row" style={{ marginTop: 0 }}>
          <button className="btn small" onClick={() => setAdding((a) => !a)}>
            {adding ? 'Cancel' : '+ New Note'}
          </button>
          <button className="btn small ghost" onClick={onBack}>← Dashboard</button>
        </div>
      </div>

      {err && <div className="err-box" style={{ marginBottom: 12 }}>{err}</div>}

      {adding && (
        <form className="card" style={{ marginBottom: 14 }} onSubmit={handleAdd}>
          <h3>Add Research / Study Entry</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input
              className="field"
              placeholder="Title (e.g. Binary Search Midpoint Insight)"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              maxLength={140}
            />
            <input
              className="field"
              placeholder="Search query or attempt (e.g. mid = 4, arr[4]=23 < 31)"
              value={newQuery}
              onChange={(e) => setNewQuery(e.target.value)}
              maxLength={1000}
            />
            <textarea
              className="field"
              rows={3}
              placeholder="Notes or takeaway…"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              maxLength={2000}
            />
            <div>
              <button className="btn small" type="submit" disabled={busy}>
                {busy ? 'Saving…' : 'Save Entry'}
              </button>
            </div>
          </div>
        </form>
      )}

      {entries.length > 0 && (
        <div style={{ marginBottom: 14 }}>
          <input
            className="field"
            placeholder="Filter your past attempts and research notes…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label="Filter history"
          />
        </div>
      )}

      {entries.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 36 }}>
          <h3 style={{ marginBottom: 6 }}>No Search or Research History Yet</h3>
          <p style={{ color: 'var(--muted)', fontSize: 14, margin: '0 0 14px' }}>
            Completed tutoring runs are saved here automatically, or you can add your own study notes above.
          </p>
          <button className="btn small" onClick={() => setAdding(true)}>+ Create First Note</button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <p style={{ color: 'var(--muted)', margin: 0 }}>No entries match “{filter}”.</p>
        </div>
      ) : (
        filtered.map((item) => {
          const isEditing = editingId === item.id;
          return (
            <div key={item.id} className="history-item">
              {isEditing ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <input
                    className="field"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    aria-label="Edit title"
                  />
                  <input
                    className="field"
                    value={editQuery}
                    onChange={(e) => setEditQuery(e.target.value)}
                    aria-label="Edit query"
                  />
                  <textarea
                    className="field"
                    rows={3}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    aria-label="Edit notes"
                  />
                  <div className="btn-row" style={{ marginTop: 4 }}>
                    <button className="btn small" disabled={busy} onClick={() => saveEdit(item.id)}>
                      Save Changes
                    </button>
                    <button className="btn small ghost" onClick={() => setEditingId(null)}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="row-between">
                    <strong style={{ color: 'var(--accent)', fontSize: 15 }}>{item.title}</strong>
                    <span className="chip">
                      {item.universe} · {item.language}
                    </span>
                  </div>
                  {item.query && (
                    <div style={{ fontSize: 13.5, marginTop: 6 }}>
                      <span style={{ color: 'var(--muted)' }}>Attempt/Query: </span>
                      {item.query}
                    </div>
                  )}
                  {item.notes && (
                    <div className="summary-box" style={{ marginTop: 8 }}>{item.notes}</div>
                  )}
                  <div className="row-between" style={{ marginTop: 10 }}>
                    <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                      Updated {new Date(item.updatedAt).toLocaleString()}
                    </span>
                    <div className="btn-row" style={{ marginTop: 0 }}>
                      <button className="btn small ghost" onClick={() => startEdit(item)}>Edit</button>
                      <button className="btn small ghost" disabled={busy} onClick={() => handleDelete(item.id)}>
                        Delete
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
