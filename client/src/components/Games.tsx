import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ARRAY, TARGET, FOUND_INDEX } from './BinarySearchViz';
import { recordGame } from '../api';
import BinarySearchViz from './BinarySearchViz';

export { ARRAY, TARGET, FOUND_INDEX };

interface GameProps {
  sessionId: string;
  universe: string;
  onExit: () => void;
  onXp: () => void;
  badges?: string[];
  streakDays?: number;
  games?: Record<string, { plays: number; bestScore: number }>;
}

type GameId = 'quiz' | 'challenge' | 'treasure' | 'mistake' | 'speed' | 'mission';

const GAMES: { id: GameId; name: string; icon: string; desc: string }[] = [
  { id: 'quiz', name: 'Quick Quiz', icon: '🧠', desc: 'Multiple-choice questions on binary search.' },
  { id: 'challenge', name: 'Midpoint Challenge', icon: '🎯', desc: 'Trace the search by choosing each step.' },
  { id: 'treasure', name: 'Find the Treasure', icon: '🗺️', desc: 'Narrow the search zone to locate the prize.' },
  { id: 'mistake', name: 'Fix the Mistake', icon: '🔍', desc: 'Spot the bug in a broken binary search trace.' },
  { id: 'speed', name: 'Speed Challenge', icon: '⚡', desc: 'Timed quiz — speed is a bonus, not the goal.' },
  { id: 'mission', name: 'Mission Mode', icon: '🚀', desc: 'Complete objectives, earn badges.' },
];

export default function Games(props: GameProps) {
  const [active, setActive] = useState<GameId | null>(null);
  return (
    <div>
      <div className="game-tabs">
        {GAMES.map((g) => (
          <button
            key={g.id}
            className={`game-tab ${active === g.id ? 'active' : ''}`}
            onClick={() => setActive(active === g.id ? null : g.id)}
          >
            {g.icon} {g.name}
          </button>
        ))}
        <button className="game-tab" onClick={props.onExit}>← Dashboard</button>
      </div>
      {active === 'quiz' && <QuickQuiz {...props} />}
      {active === 'challenge' && <MidpointChallenge {...props} />}
      {active === 'treasure' && <TreasureHunt {...props} />}
      {active === 'mistake' && <FixTheMistake {...props} />}
      {active === 'speed' && <SpeedChallenge {...props} />}
      {active === 'mission' && <MissionMode {...props} badges={props.badges ?? []} streakDays={props.streakDays ?? 0} games={props.games ?? {}} />}
    </div>
  );
}

/* ---------------- shared quiz bank (grounded in concept card) ---------------- */
const QUIZ_BANK = [
  { q: 'What must be true about the array before running Binary Search?', opts: ['It must be sorted', 'It must have odd length', 'It must contain no duplicates', 'It must be of strings'], a: 0, why: 'Binary search halves the range — only valid on sorted data.' },
  { q: 'Array [3,8,12,17,23,31,38,42,56], target 31. low=0, high=8. What is mid?', opts: ['3', '4', '5', '6'], a: 1, why: 'mid = 0 + floor((8-0)/2) = 4.' },
  { q: 'At mid=4, arr[4]=23 < 31. What happens next?', opts: ['high = mid - 1', 'low = mid + 1', 'return not found', 'check mid again'], a: 1, why: 'Target is greater → it must be to the right, so low = mid+1 = 5.' },
  { q: 'What is the time complexity of Binary Search?', opts: ['O(n)', 'O(log n)', 'O(n²)', 'O(1)'], a: 1, why: 'Each step halves the search space.' },
  { q: 'arr[mid] === target. What should the algorithm do?', opts: ['Keep searching left', 'Keep searching right', 'Return mid — found', 'Restart'], a: 2, why: 'Exact match ends the search.' },
  { q: 'If low > high, it means…', opts: ['Array is corrupted', 'Target is absent', 'Mid was wrong', 'Array is unsorted'], a: 1, why: 'The range collapsed — target not present.' },
  { q: 'Why mid+1 / mid-1 instead of mid?', opts: ['To skip the element already checked', 'To make it faster randomly', 'Because mid is always even', 'No reason'], a: 0, why: 'arr[mid] was already compared — re-checking wastes a step.' },
  { q: 'Which is NOT a valid use of binary search?', opts: ['Finding a word in a dictionary', 'Lookup in a sorted database index', 'Searching an unsorted array', 'Finding insertion point in sorted list'], a: 2, why: 'Unsorted data breaks the halving invariant.' },
];

function QuickQuiz({ sessionId, onXp }: GameProps) {
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const q = QUIZ_BANK[idx];

  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === q.a) setScore((s) => s + 1);
  };
  const next = () => {
    if (idx + 1 >= QUIZ_BANK.length) {
      setDone(true); // Result records the score exactly once (C2 fix)
    } else {
      setIdx(idx + 1); setPicked(null);
    }
  };
  if (done) return <Result title="Quick Quiz" score={score} max={QUIZ_BANK.length} onXp={onXp} sessionId={sessionId} game="quiz" />;
  return (
    <div className="card">
      <div className="quiz-q">Q{idx + 1}/{QUIZ_BANK.length}: {q.q}</div>
      <div className="quiz-opts">
        {q.opts.map((o, i) => (
          <button key={i} className={`quiz-opt ${picked !== null ? (i === q.a ? 'correct' : i === picked ? 'wrong' : '') : ''}`} onClick={() => pick(i)} disabled={picked !== null}>
            {String.fromCharCode(65 + i)}. {o}
          </button>
        ))}
      </div>
      {picked !== null && <div className="feedback">{picked === q.a ? '✅ ' : '❌ '}{q.why}</div>}
      {picked !== null && <button className="btn small" style={{ marginTop: 10 }} onClick={next}>{idx + 1 >= QUIZ_BANK.length ? 'Finish' : 'Next →'}</button>}
    </div>
  );
}

function Result({ title, score, max, sessionId, game, onXp }: { title: string; score: number; max: number; sessionId: string; game: string; onXp: () => void }) {
  const [sent, setSent] = useState(false);
  React.useEffect(() => {
    if (!sent) { setSent(true); void recordGame(sessionId, game, score, max).then(onXp); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="card" style={{ textAlign: 'center', padding: 40 }}>
      <div style={{ fontSize: 46 }}>{score === max ? '🏆' : score >= max / 2 ? '🎉' : '💪'}</div>
      <h2 style={{ margin: '8px 0' }}>{title}: {score}/{max}</h2>
      <p style={{ color: 'var(--muted)' }}>{score === max ? 'Perfect — Binary Search Explorer material!' : 'Every attempt makes the range smaller — keep going!'}</p>
    </div>
  );
}

/* ---------------- Midpoint Challenge ---------------- */
function MidpointChallenge({ sessionId, onXp }: GameProps) {
  const [won, setWon] = useState(false);
  const [tries, setTries] = useState(0);
  const finish = (found: boolean) => {
    if (found && !won) {
      setWon(true);
      setTries((t) => t + 1);
      void recordGame(sessionId, 'challenge', 10 - Math.min(tries, 9), 10).then(onXp);
    }
  };
  return (
    <div className="card">
      <h3>🎯 Midpoint Challenge</h3>
      <p style={{ color: 'var(--muted)', fontSize: 14 }}>
        Use the trace controls to find <b>{TARGET}</b>. Each correct halving is worth points — fewer tries = more XP.
      </p>
      <BinarySearchViz interactive onFound={() => finish(true)} />
      {won && <div className="feedback">🏆 Challenge complete! The range collapsed exactly like Binary Search should.</div>}
    </div>
  );
}

/* ---------------- Find the Treasure ---------------- */
function TreasureHunt({ sessionId, onXp }: GameProps) {
  const [low, setLow] = useState(0);
  const [high, setHigh] = useState(8);
  const [revealed, setRevealed] = useState<Record<number, 'higher' | 'lower' | 'got'>>({});
  const [checks, setChecks] = useState(0);
  const [won, setWon] = useState(false);
  const lost = low > high;

  const check = (i: number) => {
    if (won || lost || revealed[i] || i < low || i > high) return;
    const v = ARRAY[i];
    let res: 'higher' | 'lower' | 'got';
    if (i === FOUND_INDEX) { res = 'got'; setWon(true); }
    else if (v < TARGET) { res = 'higher'; setLow(i + 1); }
    else { res = 'lower'; setHigh(i - 1); }
    setRevealed((r) => ({ ...r, [i]: res }));
    setChecks((c) => c + 1);
    if (res === 'got') void recordGame(sessionId, 'treasure', Math.max(2, 10 - checks - 1), 10).then(onXp);
  };

  return (
    <div className="card">
      <h3>🗺️ Find the Treasure</h3>
      <p style={{ color: 'var(--muted)', fontSize: 14 }}>
        A treasure chest hides value <b>{TARGET}</b> in the sorted row. Click a chest inside the glowing range to inspect it — higher/lower clues shrink your zone. Smart players check the middle!
      </p>
      <div className="array-row">
        {ARRAY.map((v, i) => {
          const inRange = i >= low && i <= high && !won;
          const cls = ['cell'];
          if (revealed[i] === 'got') cls.push('found');
          else if (revealed[i]) cls.push('out-range');
          else if (inRange) cls.push('in-range', 'clickable');
          else cls.push('out-range');
          return (
            <div
              key={i}
              className={cls.join(' ')}
              onClick={() => check(i)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); check(i); } }}
              role="button"
              tabIndex={inRange && !won && !lost ? 0 : -1}
              aria-label={revealed[i] ? `Chest ${i} already checked` : `Inspect chest at index ${i}`}
              title={revealed[i] ? `checked: ${revealed[i]}` : `index ${i}`}
            >
              <span>{revealed[i] ? (revealed[i] === 'got' ? '👑' : revealed[i] === 'higher' ? '▲' : '▼') : '?'}</span>
              <span className="idx">i{i}</span>
            </div>
          );
        })}
      </div>
      <div className="viz-step" style={{ marginTop: 10 }}>
        {won
          ? `🏆 Treasure found after ${checks} checks! Binary search would check the middle each time.`
          : lost
            ? '💨 The zone collapsed — treasure not here. Try again!'
            : `Zone: indices ${low}–${high} · checks: ${checks}`}
      </div>
      {(won || lost) && <button className="btn small ghost" style={{ marginTop: 8 }} onClick={() => { setLow(0); setHigh(8); setRevealed({}); setChecks(0); setWon(false); }}>↺ new hunt</button>}
    </div>
  );
}

/* ---------------- Fix the Mistake ---------------- */
const MISTAKES = [
  {
    trace: 'low=0, high=8 → mid=4, arr[4]=23 < 31 → set low = mid (4)',
    options: ['low should be mid+1 (5), not mid — arr[4] was already checked', 'high should be mid-1', 'mid should be 5', 'The array is unsorted'],
    a: 0,
    why: 'Classic off-by-one: re-checking arr[mid] wastes a step and can loop forever.',
  },
  {
    trace: 'low=0, high=8 → mid=4, arr[4]=23 > 31 → set high = mid (4)',
    options: ['low should be mid+1', 'high should be mid-1 (3), not mid — arr[4] already compared', 'mid was computed wrong', 'target is absent'],
    a: 1,
    why: 'Same off-by-one on the other side: skip mid with mid-1.',
  },
  {
    trace: 'Array [56,42,38,31,23,17,12,8,3] (descending), target 31 → mid=4, arr[4]=23 < 31 → low=5',
    options: ['Nothing wrong', 'Descending arrays need high/low swapped logic — "less than" means go LEFT here', 'mid is wrong', 'target absent'],
    a: 1,
    why: 'Binary search works on sorted data — direction of "less/greater" flips for descending order.',
  },
  {
    trace: 'To find 31, check index 0, then 1, then 2… one by one.',
    options: ['This is binary search', 'This is linear search — binary search halves the range via mid', 'This is faster than binary search', 'Nothing wrong'],
    a: 1,
    why: 'Checking every element is O(n) linear search, not O(log n) binary search.',
  },
];

function FixTheMistake({ sessionId, onXp }: GameProps) {
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const m = MISTAKES[idx];
  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === m.a) setScore((s) => s + 1);
  };
  const next = () => {
    if (idx + 1 >= MISTAKES.length) setDone(true);
    else { setIdx(idx + 1); setPicked(null); }
  };
  if (done) return <Result title="Fix the Mistake" score={score} max={MISTAKES.length} sessionId={sessionId} game="mistake" onXp={onXp} />;
  return (
    <div className="card">
      <div className="quiz-q">Case {idx + 1}/{MISTAKES.length} — what went wrong?</div>
      <div className="summary-box" style={{ fontFamily: 'monospace', fontSize: 13 }}>{m.trace}</div>
      <div className="quiz-opts" style={{ marginTop: 12 }}>
        {m.options.map((o, i) => (
          <button key={i} className={`quiz-opt ${picked !== null ? (i === m.a ? 'correct' : i === picked ? 'wrong' : '') : ''}`} onClick={() => pick(i)} disabled={picked !== null}>
            {String.fromCharCode(65 + i)}. {o}
          </button>
        ))}
      </div>
      {picked !== null && <div className="feedback">{picked === m.a ? '✅ ' : '❌ '}{m.why}</div>}
      {picked !== null && <button className="btn small" style={{ marginTop: 10 }} onClick={next}>{idx + 1 >= MISTAKES.length ? 'Finish' : 'Next →'}</button>}
    </div>
  );
}

/* ---------------- Speed Challenge ---------------- */
function SpeedChallenge({ sessionId, onXp }: GameProps) {
  const [timeLeft, setTimeLeft] = useState(60);
  const [score, setScore] = useState(0);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [started, setStarted] = useState(false);
  const [done, setDone] = useState(false);
  const bank = useMemo(() => [...QUIZ_BANK].sort(() => Math.random() - 0.5).slice(0, 8), []);
  const answeredRef = useRef(0);

  // M5: single interval, cleaned up on unmount/stop; finishing all questions
  // ends the round early so score can never exceed bank.length.
  useEffect(() => {
    if (!started || done) return;
    const t = setInterval(() => setTimeLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [started, done]);

  useEffect(() => {
    if (started && timeLeft === 0 && !done) setDone(true);
  }, [timeLeft, started, done]);

  const q = bank[Math.min(idx, bank.length - 1)];
  const pick = (i: number) => {
    if (picked !== null || done) return;
    setPicked(i);
    if (i === q.a) {
      setScore((s) => s + 1);
      answeredRef.current += 1;
      if (answeredRef.current >= bank.length) {
        // All questions answered — end now; score <= bank.length guaranteed.
        setTimeout(() => setDone(true), 500);
      } else {
        setTimeout(() => { setIdx((x) => x + 1); setPicked(null); }, 500);
      }
    } else {
      setTimeout(() => setPicked(null), 600);
    }
  };

  if (done) return <Result title="Speed Challenge" score={score} max={bank.length} sessionId={sessionId} game="speed" onXp={onXp} />;
  if (!started) return (
    <div className="card" style={{ textAlign: 'center', padding: 30 }}>
      <h3>⚡ Speed Challenge</h3>
      <p style={{ color: 'var(--muted)' }}>60 seconds. Answer as many as you can — but accuracy still matters more than speed.</p>
      <button className="btn" onClick={() => setStarted(true)}>Start ⏱</button>
    </div>
  );
  return (
    <div className="card">
      <div className="timer-bar"><i style={{ width: `${(timeLeft / 60) * 100}%` }} /></div>
      <div style={{ fontSize: 13, color: 'var(--muted)' }}>{timeLeft}s · score {score}</div>
      <div className="quiz-q">{q.q}</div>
      <div className="quiz-opts">
        {q.opts.map((o, i) => (
          <button key={i} className={`quiz-opt ${picked !== null ? (i === q.a ? 'correct' : i === picked ? 'wrong' : '') : ''}`} onClick={() => pick(i)}>
            {String.fromCharCode(65 + i)}. {o}
          </button>
        ))}
      </div>
      {picked !== null && picked !== q.a && <div className="feedback">❌ {q.why}</div>}
    </div>
  );
}

/* ---------------- Mission Mode ---------------- */
const MISSIONS = [
  { id: 'run', icon: '🎓', name: 'First Mission', desc: 'Complete a tutoring run', xp: 30 },
  { id: 'hintfree', icon: '🧠', name: 'Hint-Free Success', desc: 'Finish a run with zero hints', xp: 40 },
  { id: 'treasure', icon: '🗺️', name: 'Treasure Hunter', desc: 'Win Find the Treasure', xp: 25 },
  { id: 'detective', icon: '🔍', name: 'Mistake Detective', desc: 'Score 3+ in Fix the Mistake', xp: 25 },
  { id: 'games3', icon: '🎮', name: 'Game Explorer', desc: 'Play 3 different games', xp: 20 },
  { id: 'streak', icon: '🔥', name: 'Learning Consistency', desc: 'Keep a 3-day streak', xp: 30 },
];

function MissionMode({ sessionId, badges = [], streakDays = 0, games = {}, onXp }: GameProps) {
  const done = (id: string) => {
    switch (id) {
      case 'run': return badges.includes('first_mission') || badges.includes('binary_explorer');
      case 'hintfree': return badges.includes('hint_free');
      case 'treasure': return (games.treasure?.plays ?? 0) > 0;
      case 'detective': return badges.includes('mistake_detective');
      case 'games3': return Object.keys(games).length >= 3;
      case 'streak': return streakDays >= 3;
      default: return false;
    }
  };
  return (
    <div className="card">
      <h3>🚀 Mission Mode</h3>
      <p style={{ color: 'var(--muted)', fontSize: 14 }}>Complete missions to earn XP and unlock badges. Missions reflect real learning — not just showing up.</p>
      <div className="mission-list">
        {MISSIONS.map((m) => {
          const d = done(m.id);
          return (
            <div key={m.id} className={`mission-item ${d ? 'done' : ''}`}>
              <div className="m-icon">{m.icon}</div>
              <div className="m-info"><b>{m.name}</b><span>{m.desc}</span></div>
              <span className="badge-chip">+{m.xp} XP</span>
              <span>{d ? '✅' : '⬜'}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
