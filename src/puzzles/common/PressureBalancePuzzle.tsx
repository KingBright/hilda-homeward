import { useEffect, useState } from 'react';
import {
  computeMercuryPressures,
  createMk11State,
  verifyMk11,
  type PressureBalanceState,
} from '../solvers';
import type { PuzzleComponentProps } from './types';

export function PressureBalancePuzzle({
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const [state, setState] = useState<PressureBalanceState>(() => createMk11State());
  const [note, setNote] = useState('三个配重蒸汽阀相互耦合！请调节它们使三根水银柱同时落入 65~75 绿色共振区。');

  useEffect(() => {
    setState(createMk11State());
  }, [resetNonce]);

  const pressures = computeMercuryPressures(state.valves);

  const adjust = (idx: 0 | 1 | 2, val: number) => {
    onPlaySfx('steam');
    const nextValves: [number, number, number] = [...state.valves];
    nextValves[idx] = val;
    const next = { valves: nextValves };
    setState(next);
    if (!solved && verifyMk11(next)) {
      onPlaySfx('success');
      setNote('三根水银柱齐齐稳定在 70 绿色共振区！蒸汽机房发出了平顺温暖的低鸣！');
      onComplete();
    }
  };

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <svg viewBox="0 0 420 190" role="img" aria-label="三联联动蒸汽水银压力柱">
          <rect x="12" y="10" width="396" height="170" rx="12" fill="#1e2d33" stroke="#c89d58" strokeWidth="2.5" />
          {/* 绿色共振带 65..75 */}
          <rect x="44" y={150 - 75 * 1.15} width="332" height={10 * 1.15} fill="#50a170" fillOpacity="0.35" stroke="#7fe0a5" strokeDasharray="4 3" />
          <text x="378" y={150 - 70 * 1.15} textAnchor="end" fill="#a8f3c6" fontSize="10">目标 65~75</text>

          {pressures.map((p, i) => {
            const x = 105 + i * 105;
            const ok = p >= 65 && p <= 75;
            const h = p * 1.15;
            return (
              <g key={i}>
                <rect x={x - 18} y="30" width="36" height="122" rx="10" fill="#111d22" stroke="#9e7d4f" strokeWidth="2.5" />
                <rect
                  x={x - 12}
                  y={150 - h}
                  width="24"
                  height={Math.max(6, h)}
                  rx="6"
                  fill={ok ? '#68d391' : '#e68c4c'}
                />
                <text x={x} y="168" textAnchor="middle" fill="#f7ebd2" fontSize="12" fontWeight="700">
                  柱{i + 1}: {p} {ok ? '✓' : ''}
                </text>
              </g>
            );
          })}
        </svg>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>

      <div className="pz-controls-grid">
        {(['甲号蒸汽阀', '乙号蒸汽阀', '丙号蒸汽阀'] as const).map((label, idx) => {
          const i = idx as 0 | 1 | 2;
          return (
            <div key={label} className="pz-control-box">
              <label className="pz-label" htmlFor={`mk11-v-${i}`}>
                {label}：档位 {state.valves[i]} / 6
              </label>
              <input
                id={`mk11-v-${i}`}
                type="range"
                min={0}
                max={6}
                step={1}
                value={state.valves[i]}
                onChange={(e) => adjust(i, Number(e.target.value))}
                className="pz-slider"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
