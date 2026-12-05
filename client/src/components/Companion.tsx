import React from 'react';
import { CharacterState } from '../types';
import { universeById } from '../universes';

interface Props {
  universe: string;
  state: CharacterState;
  size?: number;
}

// Original animated companion. One SVG rig, four universe "skins", eight
// animation states driven by CSS classes. Mouth animates while speaking.
export default function Companion({ universe, state, size = 180 }: Props) {
  const u = universeById(universe);
  const cls = `companion companion-${universe} state-${state}`;

  return (
    <div className={cls} style={{ width: size, height: size }} aria-label={`${u.companion} the AI companion`} role="img">
      <svg viewBox="0 0 200 200" width={size} height={size}>
        <defs>
          <linearGradient id={`body-${universe}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--c1)" />
            <stop offset="100%" stopColor="var(--c2)" />
          </linearGradient>
        </defs>

        {/* ground shadow */}
        <ellipse className="comp-shadow" cx="100" cy="182" rx="52" ry="9" fill="rgba(0,0,0,0.25)" />

        <g className="comp-body-bob">
          {/* ---------- ANIME : Kaze ---------- */}
          {universe === 'anime' && (
            <g>
              {/* spiky hair */}
              <path className="comp-hair" d="M55 78 L38 30 L72 52 L86 18 L104 46 L126 14 L134 50 L168 34 L148 74 Q150 96 138 104 L62 104 Q50 96 55 78 Z" fill="var(--hair)" />
              <path d="M62 96 Q100 116 138 96 L134 108 Q100 126 66 108 Z" fill="var(--hair-dark)" opacity="0.6" />
              {/* headband tails */}
              <path className="comp-band" d="M60 62 Q30 50 22 22 Q44 30 62 44 Z" fill="var(--accent)" />
              <path className="comp-band comp-band-r" d="M140 62 Q170 50 178 22 Q156 30 138 44 Z" fill="var(--accent)" />
              {/* face */}
              <ellipse cx="100" cy="92" rx="46" ry="42" fill="url(#body-anime)" />
              {/* headband strap */}
              <rect x="54" y="58" width="92" height="10" rx="5" fill="var(--accent)" />
              {/* ahoge */}
              <path className="comp-ahoge" d="M100 22 Q96 8 108 6 Q104 16 112 20 Z" fill="var(--hair-dark)" />
            </g>
          )}

          {/* ---------- CARTOON : Bloop ---------- */}
          {universe === 'cartoon' && (
            <g>
              {/* blob body — slightly squishy */}
              <path d="M52 118 Q44 66 100 58 Q156 66 148 118 Q146 152 100 156 Q54 152 52 118 Z" fill="url(#body-cartoon)" />
              {/* curl antenna */}
              <path className="comp-antenna" d="M100 58 Q100 40 114 38 Q126 36 124 26" fill="none" stroke="var(--accent)" strokeWidth="5" strokeLinecap="round" />
              <circle className="comp-antenna-tip" cx="124" cy="24" r="7" fill="var(--accent)" />
              {/* freckles */}
              <circle cx="72" cy="104" r="3" fill="rgba(0,0,0,0.18)" />
              <circle cx="128" cy="104" r="3" fill="rgba(0,0,0,0.18)" />
              <circle cx="80" cy="114" r="2.4" fill="rgba(0,0,0,0.18)" />
              <circle cx="120" cy="114" r="2.4" fill="rgba(0,0,0,0.18)" />
            </g>
          )}

          {/* ---------- ROBOT : NOVA-7 ---------- */}
          {universe === 'robot' && (
            <g>
              {/* antenna */}
              <line x1="100" y1="34" x2="100" y2="16" stroke="var(--c2)" strokeWidth="5" strokeLinecap="round" />
              <circle className="comp-antenna-tip" cx="100" cy="12" r="6" fill="var(--accent)" />
              {/* head */}
              <rect x="52" y="34" width="96" height="86" rx="20" fill="url(#body-robot)" />
              <rect x="60" y="42" width="80" height="70" rx="14" fill="var(--visor-bg)" />
              {/* ear pods */}
              <rect x="40" y="66" width="12" height="26" rx="6" fill="var(--c2)" />
              <rect x="148" y="66" width="12" height="26" rx="6" fill="var(--c2)" />
              {/* chest core */}
              <circle className="comp-core" cx="100" cy="140" r="12" fill="var(--accent)" opacity="0.9" />
            </g>
          )}

          {/* ---------- MINIMAL : Sage ---------- */}
          {universe === 'minimal' && (
            <g>
              {/* sprout */}
              <path className="comp-sprout" d="M100 44 Q100 30 100 26" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" fill="none" />
              <path className="comp-sprout-leaf" d="M100 30 Q84 18 74 26 Q86 34 100 30 Z" fill="var(--accent)" opacity="0.85" />
              <path className="comp-sprout-leaf comp-sprout-leaf-r" d="M100 30 Q116 18 126 26 Q114 34 100 30 Z" fill="var(--accent)" opacity="0.85" />
              {/* smooth head */}
              <ellipse cx="100" cy="94" rx="48" ry="44" fill="url(#body-minimal)" />
            </g>
          )}

          {/* ---------- shared face ---------- */}
          <g className="comp-face">
            {/* eyes group — blink via eyelid scale */}
            <g className="comp-eyes">
              {universe === 'robot' ? (
                <>
                  <rect className="comp-eye comp-eye-l" x="70" y="66" width="22" height="16" rx="8" fill="var(--eye)" />
                  <rect className="comp-eye comp-eye-r" x="108" y="66" width="22" height="16" rx="8" fill="var(--eye)" />
                </>
              ) : (
                <>
                  <g className="comp-eye comp-eye-l">
                    <ellipse cx="78" cy="84" rx="9" ry="11" fill="var(--eye)" />
                    <circle cx="81" cy="80" r="3" fill="#fff" opacity="0.9" />
                  </g>
                  <g className="comp-eye comp-eye-r">
                    <ellipse cx="122" cy="84" rx="9" ry="11" fill="var(--eye)" />
                    <circle cx="125" cy="80" r="3" fill="#fff" opacity="0.9" />
                  </g>
                </>
              )}
              {/* eyelids for blink */}
              <rect className="comp-lid comp-lid-l" x="66" y="70" width="26" height="0" rx="8" fill="var(--skin-lid, #000)" opacity="0" />
            </g>
            {/* brows */}
            <g className="comp-brows">
              <path className="comp-brow comp-brow-l" d="M66 62 Q78 56 90 62" stroke="var(--line)" strokeWidth="4" fill="none" strokeLinecap="round" />
              <path className="comp-brow comp-brow-r" d="M110 62 Q122 56 134 62" stroke="var(--line)" strokeWidth="4" fill="none" strokeLinecap="round" />
            </g>
            {/* cheeks */}
            <circle className="comp-cheek comp-cheek-l" cx="62" cy="102" r="7" fill="var(--blush)" opacity="0.55" />
            <circle className="comp-cheek comp-cheek-r" cx="138" cy="102" r="7" fill="var(--blush)" opacity="0.55" />

            {/* mouth — shape per state */}
            <g className="comp-mouth">
              {state === 'speaking' || state === 'explaining' ? (
                <ellipse className="comp-mouth-open" cx="100" cy="116" rx="10" ry="7" fill="var(--mouth)" />
              ) : state === 'celebrating' ? (
                <path d="M84 110 Q100 132 116 110 Q100 118 84 110 Z" fill="var(--mouth)" />
              ) : state === 'happy' || state === 'encouraging' ? (
                <path d="M86 112 Q100 124 114 112" stroke="var(--mouth)" strokeWidth="4" fill="none" strokeLinecap="round" />
              ) : state === 'listening' ? (
                <ellipse cx="100" cy="114" rx="6" ry="4" fill="var(--mouth)" />
              ) : state === 'thinking' ? (
                <path d="M92 116 Q100 120 108 116" stroke="var(--mouth)" strokeWidth="4" fill="none" strokeLinecap="round" />
              ) : (
                <path d="M90 114 Q100 120 110 114" stroke="var(--mouth)" strokeWidth="4" fill="none" strokeLinecap="round" />
              )}
            </g>
          </g>

          {/* ---------- arms (cartoon/anime/minimal/robot chibi body) ---------- */}
          {universe !== 'robot' && (
            <g className="comp-arms">
              <ellipse className="comp-arm comp-arm-l" cx="52" cy="140" rx="12" ry="18" fill="var(--c2)" />
              <ellipse className="comp-arm comp-arm-r" cx="148" cy="140" rx="12" ry="18" fill="var(--c2)" />
            </g>
          )}
          {/* torso */}
          <ellipse className="comp-torso" cx="100" cy="146" rx="40" ry="26" fill="var(--c2)" opacity="0.9" />
        </g>

        {/* state overlays */}
        {state === 'thinking' && (
          <g className="comp-think">
            <circle cx="152" cy="46" r="5" fill="var(--accent)" className="think-dot d1" />
            <circle cx="160" cy="36" r="7" fill="var(--accent)" className="think-dot d2" />
            <circle cx="170" cy="24" r="9" fill="var(--accent)" className="think-dot d3" />
          </g>
        )}
        {state === 'listening' && (
          <g className="comp-listen-waves">
            <path d="M30 84 q-8 8 0 16" stroke="var(--accent)" strokeWidth="3" fill="none" className="wave w1" />
            <path d="M22 76 q-12 16 0 32" stroke="var(--accent)" strokeWidth="3" fill="none" className="wave w2" />
            <path d="M170 84 q8 8 0 16" stroke="var(--accent)" strokeWidth="3" fill="none" className="wave w1" />
            <path d="M178 76 q12 16 0 32" stroke="var(--accent)" strokeWidth="3" fill="none" className="wave w2" />
          </g>
        )}
        {state === 'celebrating' && (
          <g className="comp-confetti">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <rect key={i} x={60 + i * 16} y="18" width="6" height="10" fill={['#ff5d8f', '#ffd166', '#4cc9f0', '#b388ff', '#7bf1a8', '#ff9f1c'][i]} className={`confetti c${i}`} rx="2" />
            ))}
          </g>
        )}
      </svg>
      <div className="comp-name">{u.companion}</div>
    </div>
  );
}
