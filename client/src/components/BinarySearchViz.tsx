import React, { useMemo, useState } from 'react';

export const ARRAY = [3, 8, 12, 17, 23, 31, 38, 42, 56];
export const TARGET = 31;
export const FOUND_INDEX = 5;

interface Props {
  // When true the learner drives the trace with the step buttons.
  interactive?: boolean;
  // Optional externally-controlled highlight (e.g. learner's mid guess).
  guessIndex?: number | null;
  onFound?: () => void;
}

interface Trace {
  low: number;
  high: number;
  mid: number;
  found: number | null;
  log: string[];
}

function midOf(low: number, high: number) {
  return low + Math.floor((high - low) / 2);
}

export default function BinarySearchViz({ interactive = false, guessIndex = null, onFound }: Props) {
  const [trace, setTrace] = useState<Trace>({ low: 0, high: 8, mid: 4, found: null, log: [] });

  const { low, high, mid, found, log } = trace;
  const done = found !== null || low > high;

  const step = (dir: 'left' | 'right' | 'found') => {
    if (done) return;
    setTrace((t) => {
      const { low: l, high: h, mid: m } = t;
      const val = ARRAY[m];
      if (dir === 'found') {
        if (m === FOUND_INDEX) {
          onFound?.();
          return { ...t, found: m, log: [...t.log, `mid=${m} → arr[${m}]=${val} === ${TARGET} → FOUND!`] };
        }
        return { ...t, log: [...t.log, `mid=${m} → arr[${m}]=${val} ≠ ${TARGET} — not here yet!`] };
      }
      if (dir === 'left') {
        const nh = m - 1;
        return {
          low: l, high: nh, mid: nh >= l ? midOf(l, nh) : m, found: null,
          log: [...t.log, `arr[${m}]=${val} > ${TARGET} → target must be LEFT → high=${nh}`],
        };
      }
      const nl = m + 1;
      return {
        low: nl, high: h, mid: nl <= h ? midOf(nl, h) : m, found: null,
        log: [...t.log, `arr[${m}]=${val} < ${TARGET} → target must be RIGHT → low=${nl}`],
      };
    });
  };

  const reset = () =>
    setTrace({ low: 0, high: 8, mid: 4, found: null, log: [] });

  const cells = useMemo(
    () =>
      ARRAY.map((v, i) => {
        let cls = 'cell';
        const inRange = i >= low && i <= high && found === null;
        if (found === i) cls += ' found';
        else if (i === mid && !done) cls += ' mid';
        else if (inRange) cls += ' in-range';
        else cls += ' out-range';
        if (guessIndex === i) cls += ' guess';
        return { v, i, cls };
      }),
    [low, high, mid, found, done, guessIndex],
  );

  return (
    <div className="viz">
      <div className="viz-label">
        Sorted array · target = <b style={{ color: 'var(--accent2)' }}>{TARGET}</b>
        {interactive && ' · click a direction to trace the search yourself'}
      </div>
      <div className="array-row">
        {cells.map((c) => (
          <div key={c.i} className={c.cls} title={`index ${c.i}, value ${c.v}`}>
            <span>{c.v}</span>
            <span className="idx">i{c.i}</span>
          </div>
        ))}
      </div>
      <div className="viz-legend">
        <span><i style={{ background: 'var(--accent)' }} />mid</span>
        <span><i style={{ background: 'var(--bubble-them)', border: '1px solid var(--card-border)' }} />in range</span>
        <span><i style={{ background: 'transparent', border: '1px dashed var(--muted)', opacity: .4 }} />out of range</span>
        {guessIndex !== null && <span><i style={{ background: 'var(--accent2)' }} />your guess</span>}
      </div>
      {interactive && (
        <>
          <div className="viz-controls">
            <button className="btn small ghost" disabled={done} onClick={() => step('left')}>
              ◀ arr[mid] &gt; {TARGET} (go left)
            </button>
            <button className="btn small ghost" disabled={done} onClick={() => step('right')}>
              arr[mid] &lt; {TARGET} (go right) ▶
            </button>
            <button className="btn small ghost" disabled={done} onClick={() => step('found')}>
              ✓ arr[mid] = {TARGET}
            </button>
            <button className="btn small ghost" onClick={reset}>↺ reset trace</button>
          </div>
          <div className="viz-step">
            {found !== null
              ? `🎉 Found ${TARGET} at index ${found} in ${(log.length || 1)} comparison(s) — linear search could take up to 9!`
              : low > high
                ? `${TARGET} is not in the array (low > high).`
                : `low=${low}, high=${high}, mid=${mid} → arr[mid]=${ARRAY[mid]}`}
          </div>
          {log.length > 0 && (
            <div className="viz-step" style={{ maxHeight: 80, overflowY: 'auto' }}>
              {log.slice(-3).map((l, i) => <div key={i}>• {l}</div>)}
            </div>
          )}
        </>
      )}
    </div>
  );
}
