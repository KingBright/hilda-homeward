import { useEffect, useState } from 'react';
import {
  createMk01State,
  toggleOrigamiFold,
  verifyMk01,
  type OrigamiFoldState,
} from '../solvers';
import type { PuzzleComponentProps } from './types';

const FOLD_LABELS = [
  '① 对折纸翼中线',
  '② 翻折左翼尖角',
  '③ 叠合右翼针孔',
  '④ 压平尾羽透光面',
] as const;

export function OrigamiFoldPuzzle({
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const [state, setState] = useState<OrigamiFoldState>(() => createMk01State());
  const [feedback, setFeedback] = useState('按序翻折四道折痕，并滑动窗格光轴使暗码三符文叠合。');

  useEffect(() => {
    setState(createMk01State());
    setFeedback('已重置纸鹤折痕，按 ① → ④ 顺序折合并对齐窗光。');
  }, [resetNonce]);

  const checkSolved = (next: OrigamiFoldState) => {
    if (!solved && verifyMk01(next)) {
      onPlaySfx('success');
      setFeedback('透光叠合成功！纸翼暗纹显露出钟表巷密码：「北辰星 · 新月 · 松塔」');
      onComplete();
    }
  };

  const handleFold = (idx: 0 | 1 | 2 | 3) => {
    const next = toggleOrigamiFold(state, idx);
    if (next === state) {
      onPlaySfx('error');
      setFeedback('需先完成前一道折痕，纸翼才能严丝合缝叠合。');
      return;
    }
    onPlaySfx('paper');
    setState(next);
    checkSolved(next);
  };

  const handleLight = (offset: number) => {
    onPlaySfx('click');
    const next = { ...state, lightOffset: offset };
    setState(next);
    checkSolved(next);
  };

  const foldCount = state.folds.filter(Boolean).length;
  const aligned = state.lightOffset === 0 && foldCount === 4;

  return (
    <div className="pz-stage">
      <div className="pz-visual-card pz-origami-board">
        <svg viewBox="0 0 420 220" role="img" aria-label="折纸透光叠合窗格图">
          <defs>
            <radialGradient id="windowGlow" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#fde3a7" stopOpacity={aligned ? 0.95 : 0.45} />
              <stop offset="100%" stopColor="#1b3a44" stopOpacity="0.1" />
            </radialGradient>
          </defs>
          <rect x="16" y="14" width="388" height="192" rx="12" fill="#17303a" stroke="#c89d58" strokeWidth="3" />
          <rect x="28" y="24" width="364" height="172" rx="8" fill="url(#windowGlow)" />
          {/* 窗花格栅 */}
          <g stroke="#d8b982" strokeOpacity="0.35" strokeWidth="2">
            <line x1="148" y1="24" x2="148" y2="196" />
            <line x1="272" y1="24" x2="272" y2="196" />
            <line x1="28" y1="110" x2="392" y2="110" />
          </g>
          {/* 纸鹤主体 */}
          <g transform={`translate(${210 + state.lightOffset * 22}, 112)`}>
            <polygon
              points="-96,24 0,-56 96,24 0,62"
              fill="#f4ead3"
              stroke="#4a3425"
              strokeWidth="2.5"
              opacity={0.92}
            />
            {state.folds[0] && (
              <polygon points="-96,24 0,-56 0,62" fill="#e8d8b7" stroke="#5a3f2b" strokeWidth="1.5" />
            )}
            {state.folds[1] && (
              <polygon points="-64,-6 0,-56 -12,18" fill="#d9c298" stroke="#5a3f2b" strokeWidth="1.5" />
            )}
            {state.folds[2] && (
              <polygon points="64,-6 0,-56 12,18" fill="#dfd0ae" stroke="#5a3f2b" strokeWidth="1.5" />
            )}
            {state.folds[3] && (
              <polygon points="-46,24 0,-36 46,24 0,46" fill="#fcf5e3" stroke="#b57a2e" strokeWidth="2" />
            )}
          </g>
          {/* 叠合透光暗码 */}
          <g
            transform="translate(210, 112)"
            opacity={foldCount === 4 ? (aligned ? 1 : 0.35) : 0.08}
            fill={aligned ? '#9a4319' : '#6c5a46'}
            fontSize="24"
            fontWeight="700"
            textAnchor="middle"
          >
            <text x="-58" y="8">★</text>
            <text x="0" y="8">☽</text>
            <text x="58" y="8">🌲</text>
          </g>
        </svg>
        <p className="pz-caption" aria-live="polite">
          {feedback}
        </p>
      </div>

      <div className="pz-controls-grid">
        <div className="pz-control-box">
          <div className="pz-label">纸翼折痕（已完成 {foldCount}/4）</div>
          <div className="pz-btn-row">
            {FOLD_LABELS.map((label, idx) => {
              const i = idx as 0 | 1 | 2 | 3;
              const active = state.folds[i];
              return (
                <button
                  key={label}
                  type="button"
                  className={`sb-btn ${active ? 'sb-btn-accent' : 'sb-btn-soft'}`}
                  aria-pressed={active}
                  onClick={() => handleFold(i)}
                >
                  {active ? '✓ ' : ''}
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pz-control-box">
          <label className="pz-label" htmlFor="mk01-light-range">
            窗格透光光轴对齐：{state.lightOffset === 0 ? '正中叠合 (0)' : `偏移 ${state.lightOffset > 0 ? `+${state.lightOffset}` : state.lightOffset}`}
          </label>
          <input
            id="mk01-light-range"
            type="range"
            min={-3}
            max={3}
            step={1}
            value={state.lightOffset}
            onChange={(e) => handleLight(Number(e.target.value))}
            className="pz-slider"
          />
        </div>
      </div>
    </div>
  );
}
