import { useEffect, useState } from 'react';
import {
  createMk04State,
  createMk08State,
  lockRatchetNotch,
  verifyMk04,
  verifyMk08,
  type RatchetWinchState,
} from '../solvers';
import type { PuzzleComponentProps } from './types';

export function RatchetWinchPuzzle({
  puzzleId,
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const isCoop = puzzleId === 'mk08';
  const targetNotches = isCoop ? 4 : 3;
  const initFn = isCoop ? createMk08State : createMk04State;
  const verifyFn = isCoop ? verifyMk08 : verifyMk04;

  const [state, setState] = useState<RatchetWinchState>(() => initFn());
  const [note, setNote] = useState(
    isCoop
      ? '先招呼大卫踩稳制动棘爪，再摇轮蓄力进入绿色锁定区（68~96%）按「卡死棘爪」，共 4 段！'
      : '先装入方榫黄铜曲柄，摇轮蓄力至绿色锁定区（68~96%）后按「卡死棘爪」，完成 3 段抬升北门！',
  );

  useEffect(() => {
    setState(initFn());
  }, [resetNonce, puzzleId]);

  const crank = () => {
    if (!state.engaged) {
      onPlaySfx('error');
      setNote('请先将方榫黄铜曲柄插入绞盘轴孔！');
      return;
    }
    if (isCoop && !state.partnerReady) {
      onPlaySfx('error');
      setNote('大卫还没踩稳制动爪！先点击「大卫踩稳制动爪」。');
      return;
    }
    onPlaySfx('ratchet');
    setState((prev) => {
      const nextCharge = prev.charge + 24;
      return { ...prev, charge: nextCharge > 100 ? 18 : nextCharge };
    });
  };

  const lock = () => {
    const { next, hit } = lockRatchetNotch(state, targetNotches, isCoop);
    setState(next);
    if (hit) {
      onPlaySfx('click');
      if (!solved && verifyFn(next)) {
        onPlaySfx('success');
        setNote(isCoop ? '沉水断桥哗啦升起锁稳！我们和大卫击掌庆祝！' : '铁闸隆隆升起并卡死在高位！特洛尔堡北门通道敞开了！');
        onComplete();
      } else {
        setNote(`卡紧第 ${next.lockedNotches}/${targetNotches} 格棘爪！${isCoop ? '让大卫再次踩稳准备下一段！' : '继续摇轮蓄力！'}`);
      }
    } else {
      onPlaySfx('error');
      setNote('力量未落入绿色卡爪区（68%~96%），棘轮回弹了一小格，再试一次！');
    }
  };

  const inZone = state.charge >= 68 && state.charge <= 96;

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <svg viewBox="0 0 420 190" role="img" aria-label={isCoop ? '双人断桥棘轮绞盘' : '北门蓄力棘轮绞盘'}>
          <rect x="14" y="10" width="392" height="170" rx="12" fill="#1d2f36" stroke="#c89d58" strokeWidth="2.5" />
          {/* 棘轮转盘 */}
          <g transform={`translate(115, 96) rotate(${state.lockedNotches * 45 + state.charge * 1.6})`} className="pz-smooth-rot">
            <circle r="54" fill="#6b4d27" stroke="#e4ba6e" strokeWidth="4" strokeDasharray="10 6" />
            <circle r="20" fill="#2d2014" stroke="#d9a954" strokeWidth="3" />
            {state.engaged && <rect x="-6" y="-58" width="12" height="58" rx="4" fill="#e6b75e" />}
          </g>
          {/* 蓄力条 */}
          <text x="200" y="48" fill="#f6ecd9" fontSize="13" fontWeight="700">
            蓄力张力：{state.charge}% {inZone ? '（✓ 可卡爪！）' : ''}
          </text>
          <rect x="200" y="60" width="184" height="24" rx="8" fill="#122026" stroke="#8d7249" strokeWidth="2" />
          {/* 绿区 68..96 */}
          <rect x={200 + 184 * 0.68} y="62" width={184 * 0.28} height="20" fill="#4f8b67" fillOpacity="0.65" />
          <rect x="202" y="64" width={Math.max(4, (180 * state.charge) / 100)} height="16" rx="5" fill={inZone ? '#7bd896' : '#e5a448'} />
          {/* 棘爪格数进度 */}
          <text x="200" y="114" fill="#f6ecd9" fontSize="13">
            已锁棘爪：{state.lockedNotches} / {targetNotches}
          </text>
          {Array.from({ length: targetNotches }).map((_, i) => (
            <rect
              key={i}
              x={200 + i * 44}
              y="126"
              width="36"
              height="24"
              rx="6"
              fill={i < state.lockedNotches ? '#5ea674' : '#2d3f47'}
              stroke="#d9b26f"
              strokeWidth="2"
            />
          ))}
        </svg>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>

      <div className="pz-controls-grid">
        <div className="pz-control-box">
          <div className="pz-btn-row">
            {!isCoop && !state.engaged && (
              <button
                type="button"
                className="sb-btn sb-btn-primary"
                onClick={() => {
                  onPlaySfx('click');
                  setState((prev) => ({ ...prev, engaged: true }));
                  setNote('黄铜曲柄已牢牢卡入四方榫！开始摇轮蓄力吧！');
                }}
              >
                插入方榫黄铜曲柄
              </button>
            )}
            {isCoop && (
              <button
                type="button"
                className={`sb-btn ${state.partnerReady ? 'sb-btn-accent' : 'sb-btn-primary'}`}
                onClick={() => {
                  onPlaySfx('wood_creak');
                  setState((prev) => ({ ...prev, partnerReady: true }));
                  setNote('大卫咬紧牙关稳稳踩住了制动棘爪！趁现在摇轮蓄力！');
                }}
              >
                {state.partnerReady ? '✓ 大卫已稳住制动爪' : '招呼大卫踩稳制动爪'}
              </button>
            )}
            <button type="button" className="sb-btn sb-btn-soft" onClick={crank}>
              ↻ 摇动曲柄蓄力 (+24%)
            </button>
            <button type="button" className="sb-btn sb-btn-primary" onClick={lock}>
              ⚓ 卡死棘爪锁位
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
