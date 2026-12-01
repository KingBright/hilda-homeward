import { useEffect, useState } from 'react';
import {
  MK26_WIND_FROM,
  computeLanternLux,
  createMk15State,
  createMk26State,
  verifyMk15,
  verifyMk26,
  type CardinalDir,
  type LanternDimmerState,
  type RidgeLanternsState,
} from '../solvers';
import type { PuzzleComponentProps } from './types';

export function LanternDimmerPuzzle(props: PuzzleComponentProps) {
  if (props.puzzleId === 'mk26') return <RidgeLanternsWorkbench {...props} />;
  return <ScarfLanternWorkbench {...props} />;
}

function ScarfLanternWorkbench({
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const [state, setState] = useState<LanternDimmerState>(() => createMk15State());
  const [note, setNote] = useState('先用妈妈织的红围巾包覆提灯（调至 2 层柔光），再微调遮光缝隙使光强落入 22~36 柔和安抚区！');

  useEffect(() => {
    setState(createMk15State());
  }, [resetNonce]);

  const lux = computeLanternLux(state);
  const inZone = state.scarfWrapped && state.warmLayers === 2 && lux >= 22 && lux <= 36;

  const commit = (next: LanternDimmerState) => {
    setState(next);
    if (!solved && verifyMk15(next)) {
      onPlaySfx('success');
      setNote('暖橘柔光静静洒在石窟地上！小巨魔松开抱紧的石臂，发出安心的低低哼声！');
      onComplete();
    }
  };

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <svg viewBox="0 0 420 185" role="img" aria-label="羊毛柔光提灯调光示意">
          <rect x="12" y="10" width="396" height="165" rx="12" fill="#17242a" stroke="#c89d58" strokeWidth="2.5" />
          <circle
            cx="210"
            cy="90"
            r={30 + lux * 0.65}
            fill={state.scarfWrapped ? '#e57b42' : '#ffe89c'}
            fillOpacity={0.18 + (lux / 100) * 0.42}
          />
          <rect x="184" y="54" width="52" height="72" rx="10" fill="#8b6232" stroke="#f0c874" strokeWidth="2.5" />
          <rect
            x="194"
            y="64"
            width={Math.max(8, (32 * state.slitWidth) / 100)}
            height="52"
            rx="4"
            fill={state.scarfWrapped ? '#f49a52' : '#fff3b8'}
          />
          {state.scarfWrapped && (
            <rect x="178" y="88" width="64" height="24" rx="6" fill="#c94f3d" stroke="#f5d4b0" strokeWidth="1.5" />
          )}
          <text x="210" y="162" textAnchor="middle" fill="#f7ebd2" fontSize="13" fontWeight="700">
            光强读数：{lux} Lux {inZone ? '（✓ 柔和安抚区 22~36）' : '（目标 22~36 · 2层羊毛）'}
          </text>
        </svg>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>

      <div className="pz-controls-grid">
        <div className="pz-control-box">
          <div className="pz-btn-row">
            <button
              type="button"
              className={`sb-btn ${state.scarfWrapped ? 'sb-btn-accent' : 'sb-btn-primary'}`}
              onClick={() => {
                onPlaySfx('paper');
                commit({ ...state, scarfWrapped: true });
              }}
            >
              {state.scarfWrapped ? '✓ 已缠绕妈妈的红围巾' : '用红羊毛围巾包覆提灯'}
            </button>
            {([1, 2, 3] as const).map((layer) => (
              <button
                key={layer}
                type="button"
                className={`sb-btn ${state.warmLayers === layer ? 'sb-btn-primary' : 'sb-btn-soft'}`}
                onClick={() => {
                  onPlaySfx('click');
                  commit({ ...state, warmLayers: layer });
                }}
              >
                {layer} 层织物滤光
              </button>
            ))}
          </div>
          <label className="pz-label" htmlFor="mk15-slit">遮光缝隙宽度：{state.slitWidth}%</label>
          <input
            id="mk15-slit"
            type="range"
            min={10}
            max={100}
            value={state.slitWidth}
            onChange={(e) => {
              onPlaySfx('click');
              commit({ ...state, slitWidth: Number(e.target.value) });
            }}
            className="pz-slider"
          />
        </div>
      </div>
    </div>
  );
}

const DIRS: readonly CardinalDir[] = ['N', 'E', 'S', 'W'];
const DIR_LABEL: Record<CardinalDir, string> = {
  N: '北 (↑)',
  E: '东 (→)',
  S: '南 (↓)',
  W: '西 (←)',
};

function RidgeLanternsWorkbench({
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const [state, setState] = useState<RidgeLanternsState>(() => createMk26State());
  const [note, setNote] = useState('观察各段风向标来风方向，将每盏路灯防风金属罩转至迎风挡护方向，再依次引燃点亮光廊！');

  useEffect(() => {
    setState(createMk26State());
  }, [resetNonce]);

  const commit = (next: RidgeLanternsState) => {
    setState(next);
    if (!solved && verifyMk26(next)) {
      onPlaySfx('success');
      setNote('四盏山脊防风路灯在晨风中稳稳长明！温暖的琥珀光廊一直延伸向巨魔母子重逢石坪！');
      onComplete();
    }
  };

  const rotateShield = (idx: 0 | 1 | 2 | 3) => {
    onPlaySfx('ratchet');
    const nextShields: [CardinalDir, CardinalDir, CardinalDir, CardinalDir] = [...state.shields];
    const nextLit: [boolean, boolean, boolean, boolean] = [...state.lit];
    const cur = DIRS.indexOf(nextShields[idx]);
    nextShields[idx] = DIRS[(cur + 1) % 4];
    nextLit[idx] = false;
    commit({ shields: nextShields, lit: nextLit });
  };

  const ignite = (idx: 0 | 1 | 2 | 3) => {
    if (state.shields[idx] !== MK26_WIND_FROM[idx]) {
      onPlaySfx('error');
      setNote(`${idx + 1} 号路灯挡风罩未迎向 ${DIR_LABEL[MK26_WIND_FROM[idx]]} 来风，山风立刻把灯芯吹灭了！`);
      return;
    }
    onPlaySfx('spark');
    const nextLit: [boolean, boolean, boolean, boolean] = [...state.lit];
    nextLit[idx] = true;
    commit({ ...state, lit: nextLit });
  };

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <div className="pz-ridge-grid">
          {([0, 1, 2, 3] as const).map((i) => {
            const wind = MK26_WIND_FROM[i];
            const shield = state.shields[i];
            const aligned = wind === shield;
            const lit = state.lit[i];
            return (
              <div key={i} className={`pz-ridge-card ${lit ? 'is-lit' : ''}`}>
                <div className="pz-ridge-title">{i + 1} 号山脊路灯</div>
                <div className="pz-ridge-wind">来风：{DIR_LABEL[wind]}</div>
                <div className="pz-ridge-shield">
                  防风罩：{DIR_LABEL[shield]} {aligned ? '✓' : ''}
                </div>
                <div className="pz-btn-row">
                  <button type="button" className="sb-btn sb-btn-soft" onClick={() => rotateShield(i)}>
                    ↻ 旋转灯罩
                  </button>
                  <button
                    type="button"
                    className={`sb-btn ${lit ? 'sb-btn-accent' : 'sb-btn-primary'}`}
                    disabled={lit}
                    onClick={() => ignite(i)}
                  >
                    {lit ? '🔥 已长明' : '引燃灯芯'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>
    </div>
  );
}
