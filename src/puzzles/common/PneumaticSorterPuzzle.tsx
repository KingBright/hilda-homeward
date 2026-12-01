import { useEffect, useState } from 'react';
import {
  createMk06State,
  tracePneumaticSlot,
  verifyMk06,
  type PneumaticSorterState,
  type ValveDir,
} from '../solvers';
import type { PuzzleComponentProps } from './types';

const CAPSULES = [
  { idx: 0 as const, name: '蓝松批文', targetSlot: 1 as const, badge: '🌲 → 1号槽' },
  { idx: 1 as const, name: '水滴申请', targetSlot: 2 as const, badge: '💧 → 2号槽' },
  { idx: 2 as const, name: '橡果印章', targetSlot: 3 as const, badge: '🌰 → 3号槽' },
];

export function PneumaticSorterPuzzle({
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const [state, setState] = useState<PneumaticSorterState>(() => createMk06State());
  const [note, setNote] = useState('拨动 4 组微型气动分流阀，将三封不同邮戳的公文胶囊依次发往 1/2/3 号总管信筒！');

  useEffect(() => {
    setState(createMk06State());
  }, [resetNonce]);

  const activeSlot = tracePneumaticSlot(state.valves);

  const toggleValve = (idx: 0 | 1 | 2 | 3) => {
    onPlaySfx('click');
    const nextValves: [ValveDir, ValveDir, ValveDir, ValveDir] = [...state.valves];
    nextValves[idx] = nextValves[idx] === 'L' ? 'R' : 'L';
    setState((prev) => ({ ...prev, valves: nextValves }));
  };

  const launchCapsule = (capIdx: 0 | 1 | 2, targetSlot: 1 | 2 | 3) => {
    if (state.delivered[capIdx]) return;
    if (activeSlot === targetSlot) {
      onPlaySfx('steam');
      const nextDel: [boolean, boolean, boolean] = [...state.delivered];
      nextDel[capIdx] = true;
      const next = { ...state, delivered: nextDel };
      setState(next);
      if (!solved && verifyMk06(next)) {
        onPlaySfx('success');
        setNote('三封精灵公文精准送达总管桌面！树根档案室铜钥从回信管叮当滑了出来！');
        onComplete();
      } else {
        setNote(`咻——公文准确落入 ${targetSlot} 号总管信筒！继续分拣其余公文。`);
      }
    } else {
      onPlaySfx('error');
      setNote(`当前气流通道指向 ${activeSlot} 号槽，请先调整分流阀指向 ${targetSlot} 号槽再发射！`);
    }
  };

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <svg viewBox="0 0 420 200" role="img" aria-label="精灵微缩气动邮管分流图">
          <rect x="12" y="10" width="396" height="180" rx="12" fill="#1b2d34" stroke="#c89d58" strokeWidth="2.5" />
          {/* 气动主管道 */}
          <g stroke="#56727d" strokeWidth="7" strokeLinecap="round" fill="none">
            <path d="M 210 26 L 210 56" />
            <path d="M 210 56 L 125 95" />
            <path d="M 210 56 L 295 95" />
            <path d="M 125 95 L 80 156" />
            <path d="M 125 95 L 210 126" />
            <path d="M 295 95 L 210 126" />
            <path d="M 295 95 L 340 156" />
            <path d="M 210 126 L 210 156" />
            <path d="M 210 126 L 80 156" opacity="0.4" />
            <path d="M 210 126 L 340 156" opacity="0.4" />
          </g>
          {/* 实时高亮目标槽位 */}
          {[1, 2, 3].map((slot) => {
            const cx = slot === 1 ? 80 : slot === 2 ? 210 : 340;
            const isTarget = activeSlot === slot;
            const done = state.delivered[slot - 1];
            return (
              <g key={slot} transform={`translate(${cx}, 166)`}>
                <rect
                  x="-44"
                  y="-14"
                  width="88"
                  height="26"
                  rx="7"
                  fill={done ? '#3d7c59' : isTarget ? '#d4953b' : '#2c4149'}
                  stroke="#f4dfb3"
                  strokeWidth="2"
                />
                <text y="3" textAnchor="middle" fill="#fff8eb" fontSize="11" fontWeight="700">
                  {done ? `✓ ${slot}号已达` : `${slot}号信筒${isTarget ? ' ★' : ''}`}
                </text>
              </g>
            );
          })}
          {/* 4 组阀位显示 */}
          {[
            { id: 'V1 顶阀', x: 210, y: 56, dir: state.valves[0] },
            { id: 'V2 左中', x: 125, y: 95, dir: state.valves[1] },
            { id: 'V3 右中', x: 295, y: 95, dir: state.valves[2] },
            { id: 'V4 合流', x: 210, y: 126, dir: state.valves[3] },
          ].map((v) => (
            <g key={v.id} transform={`translate(${v.x}, ${v.y})`}>
              <circle r="15" fill="#7c562a" stroke="#f0c874" strokeWidth="2.5" />
              <text y="4" textAnchor="middle" fill="#fff8e8" fontSize="11" fontWeight="700">
                {v.dir === 'L' ? '↙' : '↘'}
              </text>
            </g>
          ))}
        </svg>
        <p className="pz-caption" aria-live="polite">
          当前气流通往 <strong>{activeSlot} 号信筒</strong> · {note}
        </p>
      </div>

      <div className="pz-controls-grid">
        <div className="pz-control-box">
          <div className="pz-label">切换黄铜分流阀方向</div>
          <div className="pz-btn-row">
            {(['V1 顶阀', 'V2 左中阀', 'V3 右中阀', 'V4 底合流阀'] as const).map((label, idx) => {
              const i = idx as 0 | 1 | 2 | 3;
              return (
                <button
                  key={label}
                  type="button"
                  className="sb-btn sb-btn-soft"
                  onClick={() => toggleValve(i)}
                >
                  {label}：{state.valves[i] === 'L' ? '↙ 偏左' : '↘ 偏右'}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pz-control-box">
          <div className="pz-label">发射加急精灵公文胶囊</div>
          <div className="pz-btn-row">
            {CAPSULES.map((c) => (
              <button
                key={c.name}
                type="button"
                className={`sb-btn ${state.delivered[c.idx] ? 'sb-btn-accent' : 'sb-btn-primary'}`}
                disabled={state.delivered[c.idx]}
                onClick={() => launchCapsule(c.idx, c.targetSlot)}
              >
                {state.delivered[c.idx] ? '✓ ' : ''}
                {c.name}（{c.badge}）
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
