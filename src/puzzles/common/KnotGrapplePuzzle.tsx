import { useEffect, useState } from 'react';
import {
  MK05_KNOT_TARGET,
  computeGrappleLanding,
  createMk05State,
  isMk05KnotComplete,
  verifyMk05,
  type KnotGrappleState,
} from '../solvers';
import type { PuzzleComponentProps } from './types';

const ANCHORS = [
  { id: 1, x: 75, y: 120, label: '1 起绳' },
  { id: 2, x: 155, y: 80, label: '2 交叉中环' },
  { id: 3, x: 230, y: 45, label: '3 上绕背' },
  { id: 4, x: 230, y: 135, label: '4 下穿钩环' },
  { id: 5, x: 325, y: 90, label: '5 收紧尾扣' },
] as const;

export function KnotGrapplePuzzle({
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const [state, setState] = useState<KnotGrappleState>(() => createMk05State());
  const [note, setNote] = useState('第一步：按童子军双八字结顺序依次点连 1 → 2 → 3 → 2 → 4 → 5。');

  useEffect(() => {
    setState(createMk05State());
  }, [resetNonce]);

  const knotDone = isMk05KnotComplete(state.knotPath);
  const landing = computeGrappleLanding(state.angleDeg, state.power, state.wind);

  const clickNode = (id: number) => {
    if (knotDone) return;
    const expected = MK05_KNOT_TARGET[state.knotPath.length];
    if (id === expected) {
      onPlaySfx('click');
      const nextPath = [...state.knotPath, id];
      const next = { ...state, knotPath: nextPath };
      setState(next);
      if (isMk05KnotComplete(nextPath)) {
        setNote('双八字结完成！第二步：逆风(-1)下调整仰角与抛投力度，使落点落入 72~86m 铁环区后抛钩！');
      } else {
        setNote(`已穿入节点 ${id}，下一步请连接节点 ${MK05_KNOT_TARGET[nextPath.length]}。`);
      }
    } else {
      onPlaySfx('error');
      setNote(`绳结顺序有误！当前应连接节点 ${expected}（完整口诀：1-2-3-2-4-5）。`);
      setState((prev) => ({ ...prev, knotPath: [] }));
    }
  };

  const throwHook = () => {
    if (!knotDone) {
      onPlaySfx('error');
      setNote('飞钩绳结尚未系紧，先完成双八字编织！');
      return;
    }
    const hit = landing >= 72 && landing <= 86;
    const next = { ...state, hooked: hit };
    setState(next);
    if (hit && !solved && verifyMk05(next)) {
      onPlaySfx('success');
      setNote(`命中 ${landing}m！锻铁钩稳稳咬住对岸悬崖铁环，牵引索拉直了！`);
      onComplete();
    } else {
      onPlaySfx('error');
      setNote(
        landing < 72
          ? `落点 ${landing}m 偏近（目标 72~86m），加大力度或接近 45° 仰角！`
          : `落点 ${landing}m 飞过头了（目标 72~86m），稍微收点力度！`,
      );
    }
  };

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <svg viewBox="0 0 420 190" role="img" aria-label="双八字结编织与抛钩瞄准示意">
          <rect x="12" y="10" width="396" height="170" rx="12" fill="#1b3038" stroke="#c89d58" strokeWidth="2.5" />
          {!knotDone ? (
            <g>
              {state.knotPath.map((nodeId, idx) => {
                if (idx === 0) return null;
                const prev = ANCHORS.find((a) => a.id === state.knotPath[idx - 1])!;
                const curr = ANCHORS.find((a) => a.id === nodeId)!;
                return (
                  <line
                    key={`${prev.id}-${curr.id}-${idx}`}
                    x1={prev.x}
                    y1={prev.y}
                    x2={curr.x}
                    y2={curr.y}
                    stroke="#f0c878"
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                );
              })}
              {ANCHORS.map((a) => {
                const isNext = MK05_KNOT_TARGET[state.knotPath.length] === a.id;
                return (
                  <g key={a.id} transform={`translate(${a.x}, ${a.y})`}>
                    <circle
                      r="17"
                      fill={isNext ? '#e59d42' : '#355460'}
                      stroke="#f6e9ce"
                      strokeWidth="2.5"
                    />
                    <text y="5" textAnchor="middle" fill="#fff7e6" fontSize="13" fontWeight="700">
                      {a.id}
                    </text>
                  </g>
                );
              })}
            </g>
          ) : (
            <g>
              {/* 峡谷抛投轨迹预览 */}
              <path d="M 30 155 L 105 155 L 125 180 L 295 180 L 315 145 L 390 145" fill="none" stroke="#85a2ab" strokeWidth="3" />
              <rect x="292" y="130" width="52" height="16" rx="5" fill="#4f9468" fillOpacity="0.65" />
              <text x="318" y="124" textAnchor="middle" fill="#aef0c2" fontSize="11">铁环 72~86m</text>
              <path
                d={`M 75 150 Q ${75 + landing * 1.4} ${145 - state.angleDeg * 1.5} ${75 + landing * 3.05} 145`}
                fill="none"
                stroke="#f4c76b"
                strokeWidth="3"
                strokeDasharray="6 4"
              />
              <circle cx={75 + landing * 3.05} cy="145" r="7" fill={landing >= 72 && landing <= 86 ? '#7ce29e' : '#e06d53'} />
              <text x="210" y="34" textAnchor="middle" fill="#f7ebd2" fontSize="12">
                侧风：逆风 -1 · 预计落点：{landing}m
              </text>
            </g>
          )}
        </svg>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>

      <div className="pz-controls-grid">
        {!knotDone ? (
          <div className="pz-control-box">
            <div className="pz-label">
              双八字绳结节点（进度：{state.knotPath.join(' → ') || '未开始'} / 目标 1→2→3→2→4→5）
            </div>
            <div className="pz-btn-row">
              {ANCHORS.map((a) => (
                <button key={a.id} type="button" className="sb-btn sb-btn-soft" onClick={() => clickNode(a.id)}>
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="pz-control-box">
            <label className="pz-label" htmlFor="mk05-angle">抛投仰角：{state.angleDeg}°</label>
            <input
              id="mk05-angle"
              type="range"
              min={20}
              max={75}
              value={state.angleDeg}
              onChange={(e) => setState((prev) => ({ ...prev, angleDeg: Number(e.target.value) }))}
              className="pz-slider"
            />
            <label className="pz-label" htmlFor="mk05-power">抛投力度：{state.power}%</label>
            <input
              id="mk05-power"
              type="range"
              min={30}
              max={100}
              value={state.power}
              onChange={(e) => setState((prev) => ({ ...prev, power: Number(e.target.value) }))}
              className="pz-slider"
            />
            <button type="button" className="sb-btn sb-btn-primary" onClick={throwHook}>
              抛掷飞钩瞄准对岸铁环
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
