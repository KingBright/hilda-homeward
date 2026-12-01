import { useEffect, useState } from 'react';
import {
  computeResonanceMatch,
  createMk22State,
  verifyMk22,
  type ResonanceWaveState,
} from '../solvers';
import type { PuzzleComponentProps } from './types';

function buildWavePath(freq: number, phaseDeg: number): string {
  const pts: string[] = [];
  const phaseRad = (phaseDeg * Math.PI) / 180;
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    const x = 24 + t * 372;
    const y = 92 + Math.sin(t * (freq / 12) * Math.PI * 2 + phaseRad) * 44;
    pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

export function ResonanceWavePuzzle({
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const [state, setState] = useState<ResonanceWaveState>(() => createMk22State());
  const [note, setNote] = useState('先让大卫与芙丽达稳住双侧闸杆并插入回声音叉，再调谐频率与相位使双波形达到 95% 以上同频共振！');

  useEffect(() => {
    setState(createMk22State());
  }, [resetNonce]);

  const matchPct = computeResonanceMatch(state);
  const targetPath = buildWavePath(64, 120);
  const userPath = buildWavePath(state.frequency, state.phaseDeg);

  const commit = (next: ResonanceWaveState) => {
    setState(next);
    if (!solved && verifyMk22(next)) {
      onPlaySfx('success');
      setNote('嗡鸣直抵云霄！水钟塔心脏飞轮与远古音叉完美共振，整座水钟塔平稳重启！');
      onComplete();
    }
  };

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <svg viewBox="0 0 420 185" role="img" aria-label="水钟心脏音叉共振波形示波图">
          <rect x="12" y="10" width="396" height="165" rx="12" fill="#13242b" stroke="#c89d58" strokeWidth="2.5" />
          <line x1="24" y1="92" x2="396" y2="92" stroke="#31515e" strokeDasharray="4 4" />
          {/* 目标音叉基准波 */}
          <path d={targetPath} fill="none" stroke="#f0c368" strokeWidth="3.5" strokeDasharray="6 4" opacity="0.85" />
          {/* 当前飞轮声波 */}
          <path d={userPath} fill="none" stroke={matchPct >= 95 ? '#75eba0' : '#65d4eb'} strokeWidth="4" />
          <text x="210" y="164" textAnchor="middle" fill="#f7ebd2" fontSize="13" fontWeight="700">
            波形叠合共振度：{matchPct}%（目标 ≥ 95%）
          </text>
        </svg>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>

      <div className="pz-controls-grid">
        <div className="pz-control-box">
          <div className="pz-btn-row">
            <button
              type="button"
              className={`sb-btn ${state.companionsSteady ? 'sb-btn-accent' : 'sb-btn-primary'}`}
              onClick={() => {
                onPlaySfx('click');
                commit({ ...state, companionsSteady: true });
              }}
            >
              {state.companionsSteady ? '✓ 芙丽达与大卫已稳位' : '确认伙伴稳住双侧闸杆'}
            </button>
            <button
              type="button"
              className={`sb-btn ${state.forkInserted ? 'sb-btn-accent' : 'sb-btn-primary'}`}
              onClick={() => {
                onPlaySfx('chime');
                commit({ ...state, forkInserted: true });
              }}
            >
              {state.forkInserted ? '✓ 回声音叉已插入' : '插入共振回声音叉'}
            </button>
          </div>
          <label className="pz-label" htmlFor="mk22-freq">飞轮振动频率：{state.frequency} Hz</label>
          <input
            id="mk22-freq"
            type="range"
            min={20}
            max={100}
            value={state.frequency}
            onChange={(e) => {
              onPlaySfx('chime');
              commit({ ...state, frequency: Number(e.target.value) });
            }}
            className="pz-slider"
          />
          <label className="pz-label" htmlFor="mk22-phase">飞轮声波相位：{state.phaseDeg}°</label>
          <input
            id="mk22-phase"
            type="range"
            min={0}
            max={360}
            step={5}
            value={state.phaseDeg}
            onChange={(e) => {
              onPlaySfx('click');
              commit({ ...state, phaseDeg: Number(e.target.value) });
            }}
            className="pz-slider"
          />
        </div>
      </div>
    </div>
  );
}
