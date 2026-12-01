import { useEffect, useState } from 'react';
import {
  createMk03State,
  createMk25State,
  rotateBrassRing,
  verifyMk03,
  verifyMk25,
  type BeaconOpticsState,
  type BrassDialState,
} from '../solvers';
import type { PuzzleComponentProps } from './types';

const RING_SYMBOLS = ['★ 北辰', '☀ 晨曦', '☁ 山雾', '☽ 新月', '🌊 潮汐', '🌲 松塔', '🔔 水钟', '🦉 夜枭'] as const;
const AZIMUTH_DIRS = ['正北', '北东北', '东北云隙', '正东', '东南', '正南', '西南', '西北'] as const;

export function BrassDialCipher({
  puzzleId,
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  if (puzzleId === 'mk25') {
    return (
      <BeaconOpticsWorkbench
        puzzleId={puzzleId}
        solved={solved}
        resetNonce={resetNonce}
        onComplete={onComplete}
        onPlaySfx={onPlaySfx}
      />
    );
  }

  const [state, setState] = useState<BrassDialState>(() => createMk03State());
  const [note, setNote] = useState('旋转外、中、内三环黄铜盘，将顶部金色指针依次对齐「北辰 · 新月 · 松塔」。');

  useEffect(() => {
    setState(createMk03State());
  }, [resetNonce]);

  const turn = (ringIdx: 0 | 1 | 2, delta: number) => {
    onPlaySfx('click');
    const next = rotateBrassRing(state, ringIdx, delta);
    setState(next);
    if (!solved && verifyMk03(next)) {
      onPlaySfx('success');
      setNote('咔哒！三环天文刻度锁芯弹开，信箱里正躺着沉甸甸的「方榫黄铜曲柄」！');
      onComplete();
    }
  };

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <svg viewBox="0 0 360 230" role="img" aria-label="三环黄铜天文密码盘">
          <rect x="12" y="10" width="336" height="210" rx="12" fill="#213138" stroke="#c89d58" strokeWidth="2.5" />
          {/* 顶部金色对齐指针 */}
          <polygon points="180,18 172,34 188,34" fill="#f2bf5e" />
          {/* 外环 */}
          <g transform={`translate(180, 122) rotate(${-state.rings[0] * 45})`} className="pz-smooth-rot">
            <circle r="86" fill="#7c5b2e" stroke="#e4bc71" strokeWidth="3" />
            {RING_SYMBOLS.map((sym, i) => {
              const ang = (i * 45 - 90) * (Math.PI / 180);
              return (
                <text
                  key={sym}
                  x={Math.cos(ang) * 72}
                  y={Math.sin(ang) * 72 + 4}
                  textAnchor="middle"
                  fill="#fdf4df"
                  fontSize="11"
                >
                  {sym.split(' ')[0]}
                </text>
              );
            })}
          </g>
          {/* 中环 */}
          <g transform={`translate(180, 122) rotate(${-state.rings[1] * 45})`} className="pz-smooth-rot">
            <circle r="58" fill="#5b4322" stroke="#d9aa5b" strokeWidth="2.5" />
            {RING_SYMBOLS.map((sym, i) => {
              const ang = (i * 45 - 90) * (Math.PI / 180);
              return (
                <text
                  key={sym}
                  x={Math.cos(ang) * 45}
                  y={Math.sin(ang) * 45 + 4}
                  textAnchor="middle"
                  fill="#f7e3ba"
                  fontSize="11"
                >
                  {sym.split(' ')[0]}
                </text>
              );
            })}
          </g>
          {/* 内环 */}
          <g transform={`translate(180, 122) rotate(${-state.rings[2] * 45})`} className="pz-smooth-rot">
            <circle r="31" fill="#3b2c1a" stroke="#f0c877" strokeWidth="2.5" />
            {RING_SYMBOLS.map((sym, i) => {
              const ang = (i * 45 - 90) * (Math.PI / 180);
              return (
                <text
                  key={sym}
                  x={Math.cos(ang) * 20}
                  y={Math.sin(ang) * 20 + 4}
                  textAnchor="middle"
                  fill="#ffe7b0"
                  fontSize="10"
                >
                  {sym.split(' ')[0]}
                </text>
              );
            })}
          </g>
        </svg>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>

      <div className="pz-controls-grid">
        {(['外环', '中环', '内环'] as const).map((name, idx) => {
          const r = idx as 0 | 1 | 2;
          return (
            <div key={name} className="pz-control-box">
              <div className="pz-label">
                {name}当前指向：<strong>{RING_SYMBOLS[state.rings[r]]}</strong>
              </div>
              <div className="pz-btn-row">
                <button type="button" className="sb-btn sb-btn-soft" onClick={() => turn(r, -1)}>↺ 逆转一格</button>
                <button type="button" className="sb-btn sb-btn-soft" onClick={() => turn(r, 1)}>↻ 顺转一格</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function BeaconOpticsWorkbench({
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const [state, setState] = useState<BeaconOpticsState>(() => createMk25State());
  const [note, setNote] = useState('校准聚光仰角至 45°、方位对准「东北云隙」，再敲出摩斯光栅「三短一长 (• • • —)」。');

  useEffect(() => {
    setState(createMk25State());
  }, [resetNonce]);

  const update = (next: BeaconOpticsState) => {
    setState(next);
    if (!solved && verifyMk25(next)) {
      onPlaySfx('success');
      setNote('金色光柱刺破乌云！高空云海传来阵阵温暖啼鸣，沃夫群朝钟楼俯冲而来！');
      onComplete();
    }
  };

  const sendSignal = (sig: 'dot' | 'dash') => {
    onPlaySfx(sig === 'dot' ? 'spark' : 'chime');
    const nextSeq = [...state.morseSeq, sig].slice(-4);
    update({ ...state, morseSeq: nextSeq });
  };

  const rad = (state.elevationDeg * Math.PI) / 180;
  const beamX = 110 + Math.cos(rad) * 240;
  const beamY = 175 - Math.sin(rad) * 165;

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <svg viewBox="0 0 420 200" role="img" aria-label="风暴信标光学仰角与摩斯快门">
          <rect x="12" y="10" width="396" height="180" rx="12" fill="#12242d" stroke="#c89d58" strokeWidth="2.5" />
          {/* 目标云隙 */}
          <ellipse cx="290" cy="56" rx="44" ry="22" fill="#2c4e5c" stroke="#f2c464" strokeDasharray="5 4" />
          <text x="290" y="60" textAnchor="middle" fill="#fce7b2" fontSize="11">沃夫云隙 (45°)</text>
          {/* 光束 */}
          <line
            x1="110"
            y1="175"
            x2={beamX}
            y2={beamY}
            stroke="#ffd479"
            strokeWidth={state.azimuthIndex === 2 ? 12 : 5}
            strokeOpacity={state.azimuthIndex === 2 ? 0.65 : 0.35}
            strokeLinecap="round"
          />
          <circle cx="110" cy="175" r="18" fill="#c79545" stroke="#452f1b" strokeWidth="3" />
          <text x="210" y="182" textAnchor="middle" fill="#f7ead0" fontSize="13">
            已发摩斯序列：{state.morseSeq.length ? state.morseSeq.map((s) => (s === 'dot' ? '•' : '—')).join(' ') : '（等待快门信号）'}
          </text>
        </svg>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>

      <div className="pz-controls-grid">
        <div className="pz-control-box">
          <label className="pz-label" htmlFor="mk25-elev">
            聚光镜仰角：{state.elevationDeg}°（目标 45°）
          </label>
          <input
            id="mk25-elev"
            type="range"
            min={15}
            max={75}
            step={1}
            value={state.elevationDeg}
            onChange={(e) => {
              onPlaySfx('click');
              update({ ...state, elevationDeg: Number(e.target.value) });
            }}
            className="pz-slider"
          />
          <div className="pz-btn-row">
            <span className="pz-chip">方位：{AZIMUTH_DIRS[state.azimuthIndex]}</span>
            <button
              type="button"
              className="sb-btn sb-btn-soft"
              onClick={() => {
                onPlaySfx('ratchet');
                update({ ...state, azimuthIndex: (state.azimuthIndex + 7) % 8 });
              }}
            >
              ↺ 左转方位
            </button>
            <button
              type="button"
              className="sb-btn sb-btn-soft"
              onClick={() => {
                onPlaySfx('ratchet');
                update({ ...state, azimuthIndex: (state.azimuthIndex + 1) % 8 });
              }}
            >
              ↻ 右转方位
            </button>
          </div>
        </div>

        <div className="pz-control-box">
          <div className="pz-label">摩斯光栅快门（目标：• • • —）</div>
          <div className="pz-btn-row">
            <button type="button" className="sb-btn sb-btn-primary" onClick={() => sendSignal('dot')}>
              短闪 ( • )
            </button>
            <button type="button" className="sb-btn sb-btn-accent" onClick={() => sendSignal('dash')}>
              长闪 ( — )
            </button>
            <button
              type="button"
              className="sb-btn sb-btn-soft"
              onClick={() => {
                onPlaySfx('click');
                update({ ...state, morseSeq: [] });
              }}
            >
              清空快门
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
