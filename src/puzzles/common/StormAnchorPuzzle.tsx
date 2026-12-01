import { useEffect, useState } from 'react';
import {
  createMk23State,
  isStormTriangleSafe,
  verifyMk23,
  type StormAnchorState,
} from '../solvers';
import type { PuzzleComponentProps } from './types';

const RINGS = [
  { idx: 0 as const, name: '西石柱锻铁环', status: '实心完好 · 承重可靠', safe: true },
  { idx: 1 as const, name: '中屋檐旧铁环', status: '⚠ 底座严重锈蚀裂纹！不可承重', safe: false },
  { idx: 2 as const, name: '东砖墩加固环', status: '厚实完好 · 锚固稳固', safe: true },
];

export function StormAnchorPuzzle({
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const [state, setState] = useState<StormAnchorState>(() => createMk23State());
  const [note, setNote] = useState('暴雨狂风中先逐一检视屋顶三枚铁环承重状态，避开锈蚀坏环，绑定两枚完好锚点构成受力三角后拉回大卫！');

  useEffect(() => {
    setState(createMk23State());
  }, [resetNonce]);

  const triangleOk = isStormTriangleSafe(state.selectedAnchors);

  const inspectRing = (idx: 0 | 1 | 2) => {
    onPlaySfx('click');
    const nextInsp: [boolean, boolean, boolean] = [...state.inspected];
    nextInsp[idx] = true;
    setState((prev) => ({ ...prev, inspected: nextInsp }));
    setNote(`${RINGS[idx].name}：${RINGS[idx].status}`);
  };

  const toggleBind = (idx: 0 | 1 | 2) => {
    if (!state.inspected[idx]) {
      onPlaySfx('error');
      setNote('狂风屋脊非常危险，绑定前请先检视该铁环的承重状态！');
      return;
    }
    onPlaySfx('ratchet');
    const exists = state.selectedAnchors.includes(idx);
    const nextSel = exists
      ? state.selectedAnchors.filter((x) => x !== idx)
      : [...state.selectedAnchors, idx].slice(-2);
    setState((prev) => ({ ...prev, selectedAnchors: nextSel }));
  };

  const pullDavid = () => {
    if (!triangleOk) {
      onPlaySfx('error');
      setNote('受力锚点不安全！必须只绑定西石柱与东砖墩两枚完好铁环（避开中屋檐锈蚀环）。');
      return;
    }
    const next = { ...state, pulledSafe: true };
    setState(next);
    if (!solved && verifyMk23(next)) {
      onPlaySfx('success');
      setNote('双锚点受力三角纹丝不动！你稳稳把大卫从湿滑屋脊拉回了安全露台！');
      onComplete();
    }
  };

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <div className="pz-ridge-grid">
          {RINGS.map((r) => {
            const inspected = state.inspected[r.idx];
            const bound = state.selectedAnchors.includes(r.idx);
            return (
              <div key={r.name} className={`pz-ridge-card ${bound ? 'is-lit' : ''}`}>
                <div className="pz-ridge-title">{r.name}</div>
                <div className="pz-ridge-wind">
                  {inspected ? r.status : '未检视承重（点击检查）'}
                </div>
                <div className="pz-btn-row">
                  <button type="button" className="sb-btn sb-btn-soft" onClick={() => inspectRing(r.idx)}>
                    {inspected ? '✓ 已检视' : '🔍 检视承重'}
                  </button>
                  <button
                    type="button"
                    className={`sb-btn ${bound ? 'sb-btn-accent' : 'sb-btn-primary'}`}
                    onClick={() => toggleBind(r.idx)}
                  >
                    {bound ? '✓ 已绑救援索' : '绑定锚点'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="pz-btn-row" style={{ justifyContent: 'center', marginTop: '0.8rem' }}>
          <button type="button" className="sb-btn sb-btn-primary" onClick={pullDavid}>
            🪢 收紧双锚三角索，拉回大卫！
          </button>
        </div>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>
    </div>
  );
}
