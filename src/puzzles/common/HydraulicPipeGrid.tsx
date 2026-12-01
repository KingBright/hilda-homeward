import { useEffect, useState } from 'react';
import {
  analyzeMk10Flow,
  createMk09State,
  createMk10State,
  createMk12State,
  getPipeOpenings,
  insertCopperValveMk10,
  pullSluicePin,
  rotatePipeCell,
  verifyMk09,
  verifyMk12,
  type FilterChamberState,
  type PipeGridState,
  type SluiceInterlockState,
} from '../solvers';
import type { PuzzleComponentProps } from './types';

export function HydraulicPipeGrid(props: PuzzleComponentProps) {
  if (props.puzzleId === 'mk09') return <FilterChamberWorkbench {...props} />;
  if (props.puzzleId === 'mk12') return <SluiceInterlockWorkbench {...props} />;
  return <PipeGrid4x4Workbench {...props} />;
}

function FilterChamberWorkbench({
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const [state, setState] = useState<FilterChamberState>(() => createMk09State());
  const [note, setNote] = useState('先拉下泄压确认阀排空滤舱水压，再松开两侧铸铁螺栓，清除三处缠绕杂物！');

  useEffect(() => {
    setState(createMk09State());
  }, [resetNonce]);

  const commit = (next: FilterChamberState) => {
    setState(next);
    if (!solved && verifyMk09(next)) {
      onPlaySfx('success');
      setNote('沉砂滤网彻底清通！你从网后捞出了「长柄检修挑杆」与「缺失的铜阀芯」！');
      onComplete();
    }
  };

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <div className="pz-step-pills">
          <span className={`pz-pill ${state.depressurized ? 'is-ok' : ''}`}>
            {state.depressurized ? '✓ 泄压完成' : '① 待泄压'}
          </span>
          <span className={`pz-pill ${state.boltsReleased.every(Boolean) ? 'is-ok' : ''}`}>
            {state.boltsReleased.every(Boolean) ? '✓ 滤门已开' : '② 松螺栓'}
          </span>
          <span className={`pz-pill ${state.debrisCleared.every(Boolean) ? 'is-ok' : ''}`}>
            清理杂物 {state.debrisCleared.filter(Boolean).length}/3
          </span>
        </div>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>

      <div className="pz-controls-grid">
        <div className="pz-control-box">
          <div className="pz-label">① 泄压与滤网舱门</div>
          <div className="pz-btn-row">
            <button
              type="button"
              className={`sb-btn ${state.depressurized ? 'sb-btn-accent' : 'sb-btn-primary'}`}
              onClick={() => {
                onPlaySfx('water');
                commit({ ...state, depressurized: true });
                setNote('蓄水池水位迅速下降，水压表归零！现在可以松开左右舱门螺栓。');
              }}
            >
              {state.depressurized ? '✓ 泄压阀已确认' : '开启泄压排水阀'}
            </button>
            {([0, 1] as const).map((i) => (
              <button
                key={i}
                type="button"
                className={`sb-btn ${state.boltsReleased[i] ? 'sb-btn-accent' : 'sb-btn-soft'}`}
                onClick={() => {
                  if (!state.depressurized) {
                    onPlaySfx('error');
                    setNote('水压过高打不开舱门，请先泄压！');
                    return;
                  }
                  onPlaySfx('ratchet');
                  const nextBolts: [boolean, boolean] = [...state.boltsReleased];
                  nextBolts[i] = true;
                  commit({ ...state, boltsReleased: nextBolts });
                }}
              >
                {state.boltsReleased[i] ? '✓ ' : ''}
                {i === 0 ? '松开左侧铁栓' : '松开右侧铁栓'}
              </button>
            ))}
          </div>
        </div>

        <div className="pz-control-box">
          <div className="pz-label">② 清理滤网缠绕堵塞物</div>
          <div className="pz-btn-row">
            {(['枯松枝团', '缠绕水草', '卡滞淤泥块'] as const).map((name, idx) => {
              const i = idx as 0 | 1 | 2;
              return (
                <button
                  key={name}
                  type="button"
                  className={`sb-btn ${state.debrisCleared[i] ? 'sb-btn-accent' : 'sb-btn-primary'}`}
                  disabled={state.debrisCleared[i]}
                  onClick={() => {
                    if (!state.boltsReleased.every(Boolean)) {
                      onPlaySfx('error');
                      setNote('请先松开两侧舱门螺栓掀开滤网罩！');
                      return;
                    }
                    onPlaySfx('water');
                    const nextDebris: [boolean, boolean, boolean] = [...state.debrisCleared];
                    nextDebris[i] = true;
                    commit({ ...state, debrisCleared: nextDebris });
                  }}
                >
                  {state.debrisCleared[i] ? `✓ 已清${name}` : `拔除${name}`}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function PipeGrid4x4Workbench({
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const [state, setState] = useState<PipeGridState>(() => createMk10State());
  const [note, setNote] = useState('先将缺失的「铜阀芯」装入第 3 行第 2 格，再点击各铜管旋转，让发光水流零漏点连通右侧双出口！');

  useEffect(() => {
    setState(createMk10State());
  }, [resetNonce]);

  const flow = analyzeMk10Flow(state);

  const commit = (next: PipeGridState) => {
    setState(next);
    const analysis = analyzeMk10Flow(next);
    if (!solved && analysis.solved) {
      onPlaySfx('success');
      setNote('轰隆——青蓝水流零漏点贯通蒸汽机房与升降水闸双出口！');
      onComplete();
    }
  };

  const handleCellClick = (idx: number) => {
    if (idx === 9 && !state.valveInserted) {
      onPlaySfx('click');
      commit(insertCopperValveMk10(state));
      setNote('已补入缺失的红铜阀芯！继续旋转管道使双出口无漏水导通。');
      return;
    }
    const cell = state.cells[idx];
    if (!cell || cell.fixed || cell.kind === 'empty') return;
    onPlaySfx('water');
    commit(rotatePipeCell(state, idx));
  };

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <div className="pz-pipe-status">
          <span className={`pz-pill ${state.valveInserted ? 'is-ok' : ''}`}>
            {state.valveInserted ? '✓ 铜阀芯已补装' : '○ 缺少 B3 铜阀芯'}
          </span>
          <span className={`pz-pill ${flow.reachedOutletA ? 'is-ok' : ''}`}>
            {flow.reachedOutletA ? '✓ 蒸汽机房通水' : '○ 蒸汽机房未通'}
          </span>
          <span className={`pz-pill ${flow.reachedOutletB ? 'is-ok' : ''}`}>
            {flow.reachedOutletB ? '✓ 升降水闸通水' : '○ 升降水闸未通'}
          </span>
          <span className={`pz-pill ${flow.leakCells.size === 0 ? 'is-ok' : 'is-warn'}`}>
            {flow.leakCells.size === 0 ? '✓ 零漏点' : `⚠ 漏水接口：${flow.leakCells.size}`}
          </span>
        </div>

        <div className="pz-pipe-grid-wrap">
          <div className="pz-pipe-side-tag">进水 →</div>
          <div className="pz-pipe-grid" role="group" aria-label="4x4 中央水力管网">
            {state.cells.map((cell, idx) => {
              const openings = getPipeOpenings(cell);
              const isWet = flow.wetCells.has(idx);
              const isLeak = flow.leakCells.has(idx);
              const isValveSlot = idx === 9 && !state.valveInserted;
              const disabled = !isValveSlot && (cell.fixed || cell.kind === 'empty');
              return (
                <button
                  key={idx}
                  type="button"
                  className={`pz-pipe-cell ${isWet ? 'is-wet' : ''} ${isLeak ? 'is-leak' : ''} ${isValveSlot ? 'is-slot' : ''}`}
                  disabled={disabled}
                  onClick={() => handleCellClick(idx)}
                  aria-label={
                    isValveSlot
                      ? '空缺阀槽，点击补入铜阀芯'
                      : `管网第 ${Math.floor(idx / 4) + 1} 行第 ${(idx % 4) + 1} 列，${cell.kind}`
                  }
                >
                  {isValveSlot ? (
                    <span className="pz-slot-hint">+ 装阀芯</span>
                  ) : cell.kind === 'empty' ? (
                    <span className="pz-empty-dot" aria-hidden="true">·</span>
                  ) : (
                    <svg viewBox="0 0 64 64" aria-hidden="true" className="pz-pipe-svg">
                      {/* 铜管外壁 */}
                      {Boolean(openings & 1) && <line x1="32" y1="32" x2="32" y2="2" stroke="#b98143" strokeWidth="16" strokeLinecap="round" />}
                      {Boolean(openings & 2) && <line x1="32" y1="32" x2="62" y2="32" stroke="#b98143" strokeWidth="16" strokeLinecap="round" />}
                      {Boolean(openings & 4) && <line x1="32" y1="32" x2="32" y2="62" stroke="#b98143" strokeWidth="16" strokeLinecap="round" />}
                      {Boolean(openings & 8) && <line x1="32" y1="32" x2="2" y2="32" stroke="#b98143" strokeWidth="16" strokeLinecap="round" />}
                      {/* 水流内芯 */}
                      {Boolean(openings & 1) && <line x1="32" y1="32" x2="32" y2="2" stroke={isWet ? '#62d7eb' : '#2b3f47'} strokeWidth="8" strokeLinecap="round" className={isWet ? 'pz-flow-dash' : ''} />}
                      {Boolean(openings & 2) && <line x1="32" y1="32" x2="62" y2="32" stroke={isWet ? '#62d7eb' : '#2b3f47'} strokeWidth="8" strokeLinecap="round" className={isWet ? 'pz-flow-dash' : ''} />}
                      {Boolean(openings & 4) && <line x1="32" y1="32" x2="32" y2="62" stroke={isWet ? '#62d7eb' : '#2b3f47'} strokeWidth="8" strokeLinecap="round" className={isWet ? 'pz-flow-dash' : ''} />}
                      {Boolean(openings & 8) && <line x1="32" y1="32" x2="2" y2="32" stroke={isWet ? '#62d7eb' : '#2b3f47'} strokeWidth="8" strokeLinecap="round" className={isWet ? 'pz-flow-dash' : ''} />}
                      <circle cx="32" cy="32" r="9" fill={isLeak ? '#d9534f' : isWet ? '#8df0ff' : '#7b5832'} stroke="#3b2718" strokeWidth="2" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
          <div className="pz-pipe-outlets">
            <span>→ 锅炉房</span>
            <span>→ 雾谷水闸</span>
          </div>
        </div>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>
    </div>
  );
}

function SluiceInterlockWorkbench({
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const [state, setState] = useState<SluiceInterlockState>(() => createMk12State());
  const [note, setNote] = useState('按 1 → 2 → 3 顺序拔出三道黄铜保险销，再拉满液压试压柄升起雾谷水闸！');

  useEffect(() => {
    setState(createMk12State());
  }, [resetNonce]);

  const handlePin = (idx: 0 | 1 | 2) => {
    const next = pullSluicePin(state, idx);
    if (next === state) {
      onPlaySfx('error');
      setNote(`安全联锁生效！请先拔出第 ${idx} 号保险销。`);
      return;
    }
    onPlaySfx('click');
    setState(next);
    setNote(`已拔出第 ${idx + 1} 号黄铜保险销！`);
  };

  const handleLever = (val: number) => {
    if (!state.pinsPulled.every(Boolean)) {
      onPlaySfx('error');
      setNote('保险销未全部解除，液压试压柄被机械锁死！');
      return;
    }
    onPlaySfx('steam');
    const next = { ...state, leverProgress: val };
    setState(next);
    if (!solved && verifyMk12(next)) {
      onPlaySfx('success');
      setNote('液压活塞平稳推动！通往雾谷索道的厚重铁闸轰然开启，清冷山雾涌了进来！');
      onComplete();
    }
  };

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <div className="pz-step-pills">
          {([0, 1, 2] as const).map((i) => (
            <button
              key={i}
              type="button"
              className={`sb-btn ${state.pinsPulled[i] ? 'sb-btn-accent' : 'sb-btn-primary'}`}
              disabled={state.pinsPulled[i]}
              onClick={() => handlePin(i)}
            >
              {state.pinsPulled[i] ? `✓ ${i + 1}号销已拔` : `拔出 ${i + 1} 号保险销`}
            </button>
          ))}
        </div>
        <div className="pz-control-box" style={{ marginTop: '0.8rem' }}>
          <label className="pz-label" htmlFor="mk12-lever">
            液压试压柄行程：{state.leverProgress}%（拉至 95% 以上开启巨闸）
          </label>
          <input
            id="mk12-lever"
            type="range"
            min={0}
            max={100}
            value={state.leverProgress}
            onChange={(e) => handleLever(Number(e.target.value))}
            className="pz-slider"
          />
        </div>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>
    </div>
  );
}
