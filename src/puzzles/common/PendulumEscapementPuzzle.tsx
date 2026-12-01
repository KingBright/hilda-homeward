import { useEffect, useState } from 'react';
import {
  computePendulumBpm,
  createMk19State,
  verifyMk19,
  type PendulumState,
} from '../solvers';
import type { PuzzleComponentProps } from './types';

export function PendulumEscapementPuzzle({
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const [state, setState] = useState<PendulumState>(() => createMk19State());
  const [note, setNote] = useState('调节巨型钟摆游标高度与擒纵叉阻尼槽（第 3 槽），令主轴恢复 60 BPM 稳恒节拍！');

  useEffect(() => {
    setState(createMk19State());
  }, [resetNonce]);

  const bpm = computePendulumBpm(state);
  const ok = verifyMk19(state);

  const commit = (next: PendulumState) => {
    setState(next);
    if (!solved && verifyMk19(next)) {
      onPlaySfx('success');
      setNote('咔嗒——咔嗒——60 BPM 完美等时节拍响彻大厅！水钟塔一至五楼机械动力全面恢复！');
      onComplete();
    }
  };

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <svg viewBox="0 0 420 190" role="img" aria-label="巨型钟摆擒纵调谐示意">
          <rect x="12" y="10" width="396" height="170" rx="12" fill="#1b2c33" stroke="#c89d58" strokeWidth="2.5" />
          <circle cx="210" cy="28" r="9" fill="#e8ba62" />
          <g className="pz-pendulum-arm" style={{ animationDuration: `${Math.max(0.55, 60 / bpm)}s` }}>
            <line x1="210" y1="28" x2="210" y2="148" stroke="#d8ad5d" strokeWidth="4" />
            <circle cx="210" cy={52 + state.bobPosition * 1.02} r="18" fill="#c78b36" stroke="#f8e1a6" strokeWidth="3" />
          </g>
          <text x="210" y="168" textAnchor="middle" fill={ok ? '#7be3a0' : '#f7ead0'} fontSize="13" fontWeight="700">
            实时摆频：{bpm} BPM（目标 59~61 BPM） · 擒纵阻尼槽：{state.escapementNotch}/5
          </text>
        </svg>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>

      <div className="pz-controls-grid">
        <div className="pz-control-box">
          <label className="pz-label" htmlFor="mk19-bob">摆锤游标下移刻度：{state.bobPosition}%</label>
          <input
            id="mk19-bob"
            type="range"
            min={10}
            max={90}
            value={state.bobPosition}
            onChange={(e) => {
              onPlaySfx('click');
              commit({ ...state, bobPosition: Number(e.target.value) });
            }}
            className="pz-slider"
          />
          <div className="pz-label" style={{ marginTop: '0.5rem' }}>擒纵叉阻尼棘齿槽位</div>
          <div className="pz-btn-row">
            {[1, 2, 3, 4, 5].map((notch) => (
              <button
                key={notch}
                type="button"
                className={`sb-btn ${state.escapementNotch === notch ? 'sb-btn-primary' : 'sb-btn-soft'}`}
                onClick={() => {
                  onPlaySfx('ratchet');
                  commit({ ...state, escapementNotch: notch });
                }}
              >
                {notch} 槽
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
