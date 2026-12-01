import { useEffect, useState } from 'react';
import {
  createMk20State,
  tryOpenInterlockValve,
  verifyMk20,
  type ValveId,
  type ValveInterlockState,
} from '../solvers';
import type { PuzzleComponentProps } from './types';

const VALVES: Array<{ id: ValveId; name: string; desc: string }> = [
  { id: 'main_bypass', name: '主旁路泄洪总阀', desc: '最后全开疏导洪峰' },
  { id: 'pilot', name: '先导泄压微阀', desc: '先卸去管壁高压' },
  { id: 'check_lock', name: '单向止回锁闭阀', desc: '防洪水倒灌主轴' },
  { id: 'secondary', name: '副闸分流缓冲阀', desc: '引流至蓄水副槽' },
];

export function ValveInterlockPuzzle({
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const [state, setState] = useState<ValveInterlockState>(() => createMk20State());
  const [note, setNote] = useState('依照守塔人口诀：「先导泄压 → 副闸分流 → 锁定止回 → 主道方开」依次开启四组互锁阀！');

  useEffect(() => {
    setState(createMk20State());
  }, [resetNonce]);

  const turnValve = (id: ValveId) => {
    const { next, ok } = tryOpenInterlockValve(state, id);
    setState(next);
    if (!ok) {
      onPlaySfx('error');
      setNote('水压反冲！顺序错误触发了安全泄压回弹，请重新按口诀顺序操作。');
      return;
    }
    onPlaySfx('water');
    if (!solved && verifyMk20(next)) {
      onPlaySfx('success');
      setNote('四组互锁旁路全数就位！蓄水槽奔涌的洪水改道排入外墙泄洪渠！');
      onComplete();
    } else {
      setNote(`已开启 ${next.openedOrder.length}/4 道阀门，压力读数安全平稳！`);
    }
  };

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <div className="pz-step-pills">
          <span className="pz-pill is-ok">联锁进度：{state.openedOrder.length} / 4</span>
        </div>
        <div className="pz-valve-grid">
          {VALVES.map((v) => {
            const stepIdx = state.openedOrder.indexOf(v.id);
            const opened = stepIdx !== -1;
            return (
              <button
                key={v.id}
                type="button"
                className={`pz-valve-btn ${opened ? 'is-open' : ''}`}
                disabled={opened}
                onClick={() => turnValve(v.id)}
              >
                <span className="pz-valve-wheel" aria-hidden="true">{opened ? '✓' : '☸'}</span>
                <strong>{v.name}</strong>
                <small>{opened ? `第 ${stepIdx + 1} 步已开启` : v.desc}</small>
              </button>
            );
          })}
        </div>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>
    </div>
  );
}
