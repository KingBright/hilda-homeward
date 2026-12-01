import { useEffect, useState } from 'react';
import { soundscapeEngine } from '../../engine/audio/SoundscapeEngine';
import {
  MK16_TARGET_MELODY,
  appendLithophoneNote,
  createMk16State,
  verifyMk16,
  type LithophoneState,
} from '../solvers';
import type { PuzzleComponentProps } from './types';

const STONES = [
  { idx: 0, name: '宫 (D4)', rune: '☽', height: 112, color: '#5d8a96' },
  { idx: 1, name: '商 (E4)', rune: '🌲', height: 98, color: '#6a9788' },
  { idx: 2, name: '角 (G4)', rune: '★', height: 86, color: '#7ea679' },
  { idx: 3, name: '徵 (A4)', rune: '🌊', height: 74, color: '#c49b56' },
  { idx: 4, name: '羽 (B4)', rune: '🔔', height: 64, color: '#d47c56' },
] as const;

export function LithophonePuzzle({
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const [state, setState] = useState<LithophoneState>(() => createMk16State());
  const [activeStone, setActiveStone] = useState<number | null>(null);
  const [note, setNote] = useState('对照溶洞岩画的远古星月乐谱，依次敲击 6 音和鸣：宫(☽) - 角(★) - 徵(🌊) - 羽(🔔) - 徵(🌊) - 角(★)。');

  useEffect(() => {
    setState(createMk16State());
  }, [resetNonce]);

  const strike = (idx: number) => {
    soundscapeEngine.unlock();
    soundscapeEngine.playLithophoneNote(idx);
    setActiveStone(idx);
    window.setTimeout(() => setActiveStone((cur) => (cur === idx ? null : cur)), 320);

    const next = appendLithophoneNote(state, idx);
    setState(next);
    if (!solved && verifyMk16(next)) {
      onPlaySfx('success');
      setNote('空灵温润的五音和鸣回荡整个雾谷！小巨魔循着乐声开心地走出石窟！');
      onComplete();
    }
  };

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <div className="pz-litho-score" aria-label="目标音阶符文提示">
          <span>目标乐谱：</span>
          {MK16_TARGET_MELODY.map((n, i) => {
            const matched = state.playedNotes[i] === n;
            return (
              <span key={i} className={`pz-pill ${matched ? 'is-ok' : ''}`}>
                {STONES[n].rune} {STONES[n].name.split(' ')[0]}
              </span>
            );
          })}
        </div>

        <div className="pz-litho-row" role="group" aria-label="五块共鸣巨石">
          {STONES.map((stone) => (
            <button
              key={stone.idx}
              type="button"
              className={`pz-stone-btn ${activeStone === stone.idx ? 'is-ringing' : ''}`}
              style={{ minBlockSize: `${stone.height}px`, backgroundColor: stone.color }}
              onClick={() => strike(stone.idx)}
            >
              <span className="pz-stone-rune" aria-hidden="true">{stone.rune}</span>
              <span className="pz-stone-name">{stone.name}</span>
            </button>
          ))}
        </div>

        <div className="pz-btn-row" style={{ justifyContent: 'center', marginTop: '0.6rem' }}>
          <span className="pz-chip">
            已敲序列：{state.playedNotes.map((n) => STONES[n].rune).join(' ') || '（尚未敲击）'}
          </span>
          <button
            type="button"
            className="sb-btn sb-btn-soft"
            onClick={() => {
              onPlaySfx('click');
              setState(createMk16State());
            }}
          >
            清空音序
          </button>
        </div>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>
    </div>
  );
}
