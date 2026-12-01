import { useEffect, useState } from 'react';
import {
  computeLeverLiftTorque,
  computeSteelyardTorque,
  createMk13State,
  createMk24State,
  verifyMk13,
  verifyMk24,
  type LeverJackState,
  type SteelyardState,
} from '../solvers';
import type { PuzzleComponentProps } from './types';

export function SteelyardBalancePuzzle(props: PuzzleComponentProps) {
  if (props.puzzleId === 'mk24') return <LeverJackWorkbench {...props} />;
  return <SteelyardWorkbench {...props} />;
}

const WEIGHTS = [1, 2, 3, 5] as const;
const SLOTS = [-4, -3, -2, -1, 1, 2, 3, 4] as const;

function SteelyardWorkbench({
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const [state, setState] = useState<SteelyardState>(() => createMk13State());
  const [selectedWeight, setSelectedWeight] = useState<1 | 2 | 3 | 5>(5);
  const [note, setNote] = useState('左侧缆车固定负荷为 18 力矩。点选砝码后点击杠杆槽位（距离×重量），让左右力矩归零配平！');

  useEffect(() => {
    setState(createMk13State());
  }, [resetNonce]);

  const { leftTorque, rightTorque, netTorque } = computeSteelyardTorque(state);
  const tilt = Math.max(-18, Math.min(18, netTorque * 1.1));

  const placeAt = (slot: number | null) => {
    onPlaySfx('click');
    const next: SteelyardState = {
      ...state,
      placements: { ...state.placements, [selectedWeight]: slot },
    };
    setState(next);
    if (!solved && verifyMk13(next)) {
      onPlaySfx('success');
      setNote('双臂游码天平稳稳水平！雾谷索道制动锁弹开，黄色缆车准备发车！');
      onComplete();
    }
  };

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <svg viewBox="0 0 420 185" role="img" aria-label="复合力臂游码天平配平图">
          <rect x="12" y="10" width="396" height="165" rx="12" fill="#1e2f36" stroke="#c89d58" strokeWidth="2.5" />
          {/* 支点三角 */}
          <polygon points="210,104 190,152 230,152" fill="#9e743c" stroke="#f0c874" strokeWidth="2" />
          {/* 天平横梁 */}
          <g transform={`translate(210, 102) rotate(${tilt})`} className="pz-smooth-rot">
            <rect x="-165" y="-6" width="330" height="12" rx="4" fill="#d9aa5b" stroke="#422c19" strokeWidth="2" />
            {SLOTS.map((s) => (
              <g key={s} transform={`translate(${s * 36}, 0)`}>
                <line x1="0" y1="-10" x2="0" y2="10" stroke="#3c2817" strokeWidth="2" />
                <text y="-14" textAnchor="middle" fill="#fce8c4" fontSize="10">{s > 0 ? `+${s}` : s}</text>
              </g>
            ))}
            {WEIGHTS.map((w) => {
              const s = state.placements[w];
              if (s === null) return null;
              return (
                <g key={w} transform={`translate(${s * 36}, 22)`}>
                  <rect x="-14" y="-10" width="28" height="22" rx="5" fill="#4f6c78" stroke="#f2cf88" strokeWidth="2" />
                  <text y="5" textAnchor="middle" fill="#fff7e6" fontSize="11" fontWeight="700">{w}kg</text>
                </g>
              );
            })}
          </g>
          <text x="210" y="166" textAnchor="middle" fill="#f7ead0" fontSize="12" fontWeight="700">
            左力矩：{leftTorque} · 右力矩：{rightTorque} · 净差：{netTorque === 0 ? '0（✓ 完美平衡）' : netTorque}
          </text>
        </svg>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>

      <div className="pz-controls-grid">
        <div className="pz-control-box">
          <div className="pz-label">① 选择铸铁砝码</div>
          <div className="pz-btn-row">
            {WEIGHTS.map((w) => (
              <button
                key={w}
                type="button"
                className={`sb-btn ${selectedWeight === w ? 'sb-btn-primary' : 'sb-btn-soft'}`}
                aria-pressed={selectedWeight === w}
                onClick={() => setSelectedWeight(w)}
              >
                {w} kg {state.placements[w] !== null ? `(@${state.placements[w]})` : '（未挂）'}
              </button>
            ))}
            <button type="button" className="sb-btn sb-btn-soft" onClick={() => placeAt(null)}>
              取下 {selectedWeight}kg
            </button>
          </div>
        </div>
        <div className="pz-control-box">
          <div className="pz-label">② 挂入杠杆力臂槽位（将 {selectedWeight}kg 挂在…）</div>
          <div className="pz-btn-row">
            {SLOTS.map((s) => (
              <button key={s} type="button" className="sb-btn sb-btn-soft" onClick={() => placeAt(s)}>
                {s < 0 ? `左 ${Math.abs(s)} 格` : `右 ${s} 格`}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function LeverJackWorkbench({
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const [state, setState] = useState<LeverJackState>(() => createMk24State());
  const [note, setNote] = useState('将防滑橡木垫木尽量贴近断裂横梁（支点 1~2 格），邀请大卫一起压下长杆达到 260 N·m 顶升力矩！');

  useEffect(() => {
    setState(createMk24State());
  }, [resetNonce]);

  const torque = computeLeverLiftTorque(state);

  const commit = (next: LeverJackState) => {
    setState(next);
    if (!solved && verifyMk24(next)) {
      onPlaySfx('success');
      setNote(`顶升力矩达到 ${computeLeverLiftTorque(next)} N·m！沉重横梁平稳抬起，芙丽达顺利脱险！`);
      onComplete();
    }
  };

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <div className="pz-step-pills">
          <span className={`pz-pill ${state.fulcrumSlot <= 2 ? 'is-ok' : ''}`}>支点位置：第 {state.fulcrumSlot} 格</span>
          <span className={`pz-pill ${state.davidAssisting ? 'is-ok' : ''}`}>
            {state.davidAssisting ? '✓ 大卫协同下压' : '○ 等待大卫协力'}
          </span>
          <span className={`pz-pill ${torque >= 260 ? 'is-ok' : ''}`}>当前顶升力矩：{torque} / 260 N·m</span>
        </div>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>

      <div className="pz-controls-grid">
        <div className="pz-control-box">
          <label className="pz-label" htmlFor="mk24-fulcrum">
            橡木支点距横梁距离：第 {state.fulcrumSlot} 格（越靠近 1 格省力倍数越高）
          </label>
          <input
            id="mk24-fulcrum"
            type="range"
            min={1}
            max={5}
            step={1}
            value={state.fulcrumSlot}
            onChange={(e) => {
              onPlaySfx('wood_creak');
              commit({ ...state, fulcrumSlot: Number(e.target.value) });
            }}
            className="pz-slider"
          />
          <div className="pz-btn-row">
            <button
              type="button"
              className={`sb-btn ${state.davidAssisting ? 'sb-btn-accent' : 'sb-btn-primary'}`}
              onClick={() => {
                onPlaySfx('click');
                commit({ ...state, davidAssisting: true });
              }}
            >
              {state.davidAssisting ? '✓ 大卫已握紧杆尾协力' : '招呼大卫一起下压长杆'}
            </button>
          </div>
          <label className="pz-label" htmlFor="mk24-force">下压长臂力度：{state.pushForce}%</label>
          <input
            id="mk24-force"
            type="range"
            min={0}
            max={100}
            value={state.pushForce}
            onChange={(e) => {
              onPlaySfx('wood_creak');
              commit({ ...state, pushForce: Number(e.target.value) });
            }}
            className="pz-slider"
          />
        </div>
      </div>
    </div>
  );
}
