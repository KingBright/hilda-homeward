import { useEffect, useState } from 'react';
import {
  createMk14State,
  traceMk14Beam,
  verifyMk14,
  type MirrorSlash,
  type PrismOpticsState,
} from '../solvers';
import type { PuzzleComponentProps } from './types';

const MIRROR_COORDS = [
  { idx: 0 as const, r: 0, c: 2, label: '水晶镜 A' },
  { idx: 1 as const, r: 2, c: 2, label: '水晶镜 B' },
  { idx: 2 as const, r: 2, c: 0, label: '水晶镜 C' },
  { idx: 3 as const, r: 3, c: 0, label: '水晶镜 D' },
];

export function PrismOpticsPuzzle({
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const [state, setState] = useState<PrismOpticsState>(() => createMk14State());
  const [note, setNote] = useState('点击旋转 4 枚溶洞水晶镜（/ 或 \\），将左上角提灯暖光折射照亮右下角古代岩画！');

  useEffect(() => {
    setState(createMk14State());
  }, [resetNonce]);

  const trace = traceMk14Beam(state);

  const flipMirror = (idx: 0 | 1 | 2 | 3) => {
    onPlaySfx('chime');
    const nextMirrors: [MirrorSlash, MirrorSlash, MirrorSlash, MirrorSlash] = [...state.mirrors];
    nextMirrors[idx] = nextMirrors[idx] === '/' ? '\\' : '/';
    const next = { mirrors: nextMirrors };
    setState(next);
    if (!solved && verifyMk14(next)) {
      onPlaySfx('success');
      setNote('金色光线穿透溶洞迷雾！岩壁上的远古荧光音符亮起了星月乐谱：宫-角-徵-羽-徵-角！');
      onComplete();
    }
  };

  const toXY = (r: number, c: number) => ({ x: 65 + c * 95, y: 38 + r * 44 });
  const polyPoints = trace.points
    .map((p) => {
      const { x, y } = toXY(p.r, p.c);
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <svg viewBox="0 0 420 205" role="img" aria-label="溶洞四水晶镜激光折射光路图">
          <rect x="12" y="10" width="396" height="185" rx="12" fill="#13252c" stroke="#c89d58" strokeWidth="2.5" />
          {/* 实时折射光路 */}
          <polyline
            points={polyPoints}
            fill="none"
            stroke="#ffd479"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* 提灯光源 */}
          <circle cx={65} cy={38} r="14" fill="#f2b84b" stroke="#fff2cc" strokeWidth="2.5" />
          <text x={65} y={42} textAnchor="middle" fill="#2d1c0d" fontSize="11" fontWeight="700">灯</text>
          {/* 岩画目标 */}
          <rect
            x={350 - 20}
            y={170 - 15}
            width="40"
            height="30"
            rx="6"
            fill={trace.hitTarget ? '#5ab07e' : '#324851'}
            stroke="#f5d58b"
            strokeWidth="2"
          />
          <text x={350} y={174} textAnchor="middle" fill="#fff8e8" fontSize="11" fontWeight="700">岩画</text>

          {/* 4 枚水晶镜 */}
          {MIRROR_COORDS.map((m) => {
            const { x, y } = toXY(m.r, m.c);
            const slash = state.mirrors[m.idx];
            return (
              <g key={m.label} transform={`translate(${x}, ${y})`}>
                <circle r="18" fill="#214652" stroke="#7fe4f2" strokeWidth="2" />
                <line
                  x1={slash === '/' ? -12 : -12}
                  y1={slash === '/' ? 12 : -12}
                  x2={slash === '/' ? 12 : 12}
                  y2={slash === '/' ? -12 : 12}
                  stroke="#aef6ff"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
              </g>
            );
          })}
        </svg>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>

      <div className="pz-controls-grid">
        <div className="pz-control-box">
          <div className="pz-label">旋转天然水晶折射镜</div>
          <div className="pz-btn-row">
            {MIRROR_COORDS.map((m) => (
              <button
                key={m.label}
                type="button"
                className="sb-btn sb-btn-soft"
                onClick={() => flipMirror(m.idx)}
              >
                {m.label}：{state.mirrors[m.idx] === '/' ? '／ (45°)' : '＼ (135°)'}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
