import { useEffect, useState } from 'react';
import {
  createMk02State,
  createMk21State,
  verifyMk02,
  verifyMk21,
  type PulleyRigState,
} from '../solvers';
import type { PuzzleComponentProps } from './types';

export function PulleyRigPuzzle({
  puzzleId,
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const isBell = puzzleId === 'mk21';
  const targetLevel = isBell ? 5 : 4;
  const initFn = isBell ? createMk21State : createMk02State;
  const verifyFn = isBell ? verifyMk21 : verifyMk02;

  const [state, setState] = useState<PulleyRigState>(() => initFn());
  const [note, setNote] = useState(
    isBell
      ? '先将检修吊台升至巨钟钟舌高度，再平衡收紧左右牛皮绑带至 5/5 档并锁紧双扣。'
      : '先用松木楔清通堵塞落水管，再将左右滑轮绳同步拉至 4/4 档卷起雨棚并插上固定栓。',
  );

  useEffect(() => {
    setState(initFn());
  }, [resetNonce, puzzleId]);

  const commit = (next: PulleyRigState) => {
    setState(next);
    if (!solved && verifyFn(next)) {
      onPlaySfx('success');
      setNote(
        isBell
          ? '双侧加厚羊毛毡绑带牢牢裹紧钟舌！青铜大钟不再发出刺耳巨响。'
          : '积水雨棚平稳卷起！一枚系着蓝绳的旧铜钥匙滚落了出来！',
      );
      onComplete();
    }
  };

  const adjustRope = (side: 'left' | 'right', delta: number) => {
    if (!state.prepDone) {
      onPlaySfx('error');
      setNote(isBell ? '请先摇升吊台到达钟舌作业位置。' : '排水管仍堵着积水太重，先捅开落水管！');
      return;
    }
    onPlaySfx('ratchet');
    const key = side === 'left' ? 'leftTension' : 'rightTension';
    const val = Math.max(0, Math.min(5, state[key] + delta));
    const next = { ...state, [key]: val, latchLocked: false };
    commit(next);
  };

  const toggleLatch = () => {
    if (state.leftTension !== targetLevel || state.rightTension !== targetLevel || !state.prepDone) {
      onPlaySfx('error');
      setNote(`左右双绳需平稳平衡在 ${targetLevel}/${targetLevel} 档后才能扣紧安全栓。`);
      return;
    }
    onPlaySfx('click');
    commit({ ...state, latchLocked: true });
  };

  const liftPct = ((state.leftTension + state.rightTension) / (targetLevel * 2)) * 100;
  const tiltDeg = (state.rightTension - state.leftTension) * 5;

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <svg viewBox="0 0 420 210" role="img" aria-label={isBell ? '钟楼吊台与钟舌绑带图' : '后院雨棚滑轮配重图'}>
          <rect x="14" y="12" width="392" height="186" rx="12" fill="#1d323a" stroke="#c89d58" strokeWidth="2.5" />
          {/* 顶部滑轮横梁 */}
          <rect x="44" y="26" width="332" height="12" rx="4" fill="#6b4b32" />
          <circle cx="110" cy="40" r="14" fill="#d7a552" stroke="#422c1b" strokeWidth="2.5" />
          <circle cx="310" cy="40" r="14" fill="#d7a552" stroke="#422c1b" strokeWidth="2.5" />
          {/* 左右拉绳 */}
          <line x1="110" y1="54" x2="110" y2={155 - state.leftTension * 14} stroke="#e9d3a8" strokeWidth="4" />
          <line x1="310" y1="54" x2="310" y2={155 - state.rightTension * 14} stroke="#e9d3a8" strokeWidth="4" />
          {/* 吊载物体（雨棚卷轴或钟舌消音毡） */}
          <g transform={`translate(210, ${155 - liftPct * 0.65}) rotate(${tiltDeg})`}>
            <rect x="-112" y="-16" width="224" height="32" rx="8" fill={isBell ? '#d9c7a3' : '#b7523e'} stroke="#3d271a" strokeWidth="2.5" />
            <text x="0" y="5" textAnchor="middle" fill="#2c1d14" fontSize="13" fontWeight="700">
              {isBell ? '厚羊毛毡消音护套' : '帆布雨棚卷轴'}
            </text>
          </g>
          {/* 前置状态指示 */}
          <rect x="28" y="166" width="146" height="22" rx="6" fill={state.prepDone ? '#3a6b54' : '#7b3c2d'} />
          <text x="101" y="181" textAnchor="middle" fill="#fdf6e7" fontSize="11" fontWeight="700">
            {isBell
              ? state.prepDone ? '✓ 吊台已对准钟舌' : '○ 吊台尚未升高'
              : state.prepDone ? '✓ 落水管已疏通' : '○ 落水管堵塞积水'}
          </text>
          <rect x="246" y="166" width="146" height="22" rx="6" fill={state.latchLocked ? '#3a6b54' : '#4a3a2b'} />
          <text x="319" y="181" textAnchor="middle" fill="#fdf6e7" fontSize="11" fontWeight="700">
            {state.latchLocked ? '✓ 安全扣已锁定' : `目标配平：${targetLevel} / ${targetLevel}`}
          </text>
        </svg>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>

      <div className="pz-controls-grid">
        <div className="pz-control-box">
          <div className="pz-label">步骤一：作业准备</div>
          <button
            type="button"
            className={`sb-btn ${state.prepDone ? 'sb-btn-accent' : 'sb-btn-primary'}`}
            onClick={() => {
              onPlaySfx(isBell ? 'wood_creak' : 'water');
              commit({ ...state, prepDone: true });
              setNote(isBell ? '吊台已稳稳升至巨钟钟舌处！请平衡收紧双侧绑带。' : '积水哗啦排净！现在可以轻快拉动左右滑轮绳了。');
            }}
          >
            {state.prepDone
              ? isBell ? '✓ 吊台就位完成' : '✓ 落水管已清通'
              : isBell ? '摇升穹顶检修吊台' : '用松木楔清通落水管'}
          </button>
        </div>

        <div className="pz-control-box">
          <div className="pz-label">步骤二：左右滑轮配重（左 {state.leftTension} / 右 {state.rightTension}）</div>
          <div className="pz-btn-row">
            <button type="button" className="sb-btn sb-btn-soft" onClick={() => adjustRope('left', -1)}>左绳 -</button>
            <button type="button" className="sb-btn sb-btn-soft" onClick={() => adjustRope('left', 1)}>左绳 +</button>
            <button type="button" className="sb-btn sb-btn-soft" onClick={() => adjustRope('right', -1)}>右绳 -</button>
            <button type="button" className="sb-btn sb-btn-soft" onClick={() => adjustRope('right', 1)}>右绳 +</button>
            <button
              type="button"
              className="sb-btn sb-btn-primary"
              onClick={toggleLatch}
            >
              {isBell ? '扣紧双侧牛皮锁扣' : '插上雨棚固定栓'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
