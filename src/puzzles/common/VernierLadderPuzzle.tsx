import { useEffect, useState } from 'react';
import {
  MK07_TARGETS,
  createMk07State,
  getVernierReadingX10,
  lockVernierBrake,
  verifyMk07,
  type VernierLadderState,
} from '../solvers';
import type { PuzzleComponentProps } from './types';

export function VernierLadderPuzzle({
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const [state, setState] = useState<VernierLadderState>(() => createMk07State());
  const [note, setNote] = useState('对照底层水滴索引碑（2.4、5.7、8.3），微调轨道梯主尺与游标后锁紧偏心凸轮刹！');

  useEffect(() => {
    setState(createMk07State());
  }, [resetNonce]);

  const reading = getVernierReadingX10(state);
  const readingText = `${Math.floor(reading / 10)}.${reading % 10}`;

  const handleLock = () => {
    const { next, matchedIndex } = lockVernierBrake(state);
    if (matchedIndex === -1) {
      onPlaySfx('error');
      setNote(`当前刻度 ${readingText} 处没有蓝图暗格，请对准 2.4、5.7 或 8.3。`);
      return;
    }
    onPlaySfx('click');
    setState(next);
    if (!solved && verifyMk07(next)) {
      onPlaySfx('success');
      setNote('三处古卷暗格全部定位解锁！你顺利取出了《古代水钟总图·右残页》！');
      onComplete();
    } else {
      setNote(`凸轮刹锁稳在 ${readingText}！高架回廊暗格弹开了一段索引卷轴。`);
    }
  };

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <svg viewBox="0 0 420 175" role="img" aria-label="游标卡尺轨道梯刻度盘">
          <rect x="12" y="10" width="396" height="155" rx="12" fill="#213137" stroke="#c89d58" strokeWidth="2.5" />
          {/* 书架轨道 */}
          <rect x="36" y="42" width="348" height="10" rx="4" fill="#6b4c2d" />
          {/* 目标标记点 */}
          {MK07_TARGETS.map((t, idx) => {
            const tx = 40 + (t / 100) * 340;
            const done = state.collectedStops[idx];
            return (
              <g key={t} transform={`translate(${tx}, 34)`}>
                <circle r="8" fill={done ? '#56a374' : '#e6a64c'} stroke="#fff4de" strokeWidth="1.5" />
                <text y="-11" textAnchor="middle" fill="#fce9c3" fontSize="10">
                  {(t / 10).toFixed(1)}
                </text>
              </g>
            );
          })}
          {/* 轨道梯滑块 */}
          <g transform={`translate(${40 + (reading / 100) * 340}, 47)`}>
            <rect x="-12" y="0" width="24" height="72" rx="4" fill="#a8763e" stroke="#f5dfa9" strokeWidth="2" />
            <line x1="-8" y1="18" x2="8" y2="18" stroke="#f5dfa9" strokeWidth="2" />
            <line x1="-8" y1="36" x2="8" y2="36" stroke="#f5dfa9" strokeWidth="2" />
            <line x1="-8" y1="54" x2="8" y2="54" stroke="#f5dfa9" strokeWidth="2" />
          </g>
          <text x="210" y="148" textAnchor="middle" fill="#fdf1d6" fontSize="14" fontWeight="700">
            游标当前读数：{readingText} · 已定位 {state.collectedStops.filter(Boolean).length}/3
          </text>
        </svg>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>

      <div className="pz-controls-grid">
        <div className="pz-control-box">
          <label className="pz-label" htmlFor="mk07-main">主尺整格位置：{state.mainScale}</label>
          <input
            id="mk07-main"
            type="range"
            min={0}
            max={10}
            value={state.mainScale}
            onChange={(e) => {
              onPlaySfx('wood_creak');
              setState((prev) => ({ ...prev, mainScale: Number(e.target.value) }));
            }}
            className="pz-slider"
          />
          <label className="pz-label" htmlFor="mk07-vernier">游标微调刻度：.{state.vernierScale}</label>
          <input
            id="mk07-vernier"
            type="range"
            min={0}
            max={9}
            value={state.vernierScale}
            onChange={(e) => {
              onPlaySfx('click');
              setState((prev) => ({ ...prev, vernierScale: Number(e.target.value) }));
            }}
            className="pz-slider"
          />
          <button type="button" className="sb-btn sb-btn-primary" onClick={handleLock}>
            🔒 锁紧偏心凸轮刹并检索当前坐标 ({readingText})
          </button>
        </div>
      </div>
    </div>
  );
}
