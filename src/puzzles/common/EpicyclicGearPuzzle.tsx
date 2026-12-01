import { useEffect, useState } from 'react';
import {
  createMk18State,
  getGearMarkerAnglesDeg,
  isMk18MeshValid,
  verifyMk18,
  type EpicyclicGearState,
} from '../solvers';
import type { PuzzleComponentProps } from './types';

const GEAR_INVENTORY = [8, 12, 16, 20, 24] as const;

export function EpicyclicGearPuzzle({
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const [state, setState] = useState<EpicyclicGearState>(() => createMk18State());
  const [pickedTeeth, setPickedTeeth] = useState<number>(24);
  const [note, setNote] = useState('按轴距匹配装配三枚黄铜齿轮（中轴 24T，左右为 12T 与 16T），再转动中轮让三道金线同步对准顶部 0° 缺口！');

  useEffect(() => {
    setState(createMk18State());
  }, [resetNonce]);

  const meshValid = isMk18MeshValid(state.installedTeeth);
  const angles = getGearMarkerAnglesDeg(state);

  const installAt = (shaft: 0 | 1 | 2) => {
    onPlaySfx('click');
    const nextTeeth: [number | null, number | null, number | null] = state.installedTeeth.map(
      (t) => (t === pickedTeeth ? null : t),
    ) as [number | null, number | null, number | null];
    nextTeeth[shaft] = pickedTeeth;
    const next = { ...state, installedTeeth: nextTeeth, driveSteps: 12 };
    setState(next);
    if (isMk18MeshValid(nextTeeth)) {
      setNote('三枚黄铜齿轮咬合完美！现在点击驱动中轮旋转，观察三道金线同时归零对准顶部！');
    }
  };

  const drive = (deltaSteps: number) => {
    if (!meshValid) {
      onPlaySfx('error');
      setNote('当前齿轮齿数与三轴中心距不匹配！提示：中轴需 24T，左右为 12T 与 16T。');
      return;
    }
    onPlaySfx('ratchet');
    const nextSteps = Math.max(0, state.driveSteps + deltaSteps);
    const next = { ...state, driveSteps: nextSteps };
    setState(next);
    if (!solved && verifyMk18(next)) {
      onPlaySfx('success');
      setNote('三道金线在顶部缺口分毫不差重合！北山巨型水钟塔厚重石门缓缓开启！');
      onComplete();
    }
  };

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <svg viewBox="0 0 420 185" role="img" aria-label="三轴黄铜齿轮啮合与金线校时">
          <rect x="12" y="10" width="396" height="165" rx="12" fill="#1d2b32" stroke="#c89d58" strokeWidth="2.5" />
          {[
            { shaft: 0 as const, cx: 108, label: '左轴' },
            { shaft: 1 as const, cx: 210, label: '中轴(主驱)' },
            { shaft: 2 as const, cx: 312, label: '右轴' },
          ].map((g) => {
            const teeth = state.installedTeeth[g.shaft];
            const r = teeth ? 16 + teeth * 1.35 : 22;
            const deg = angles[g.shaft];
            const ok = meshValid && (deg <= 5 || deg >= 355);
            return (
              <g key={g.label} transform={`translate(${g.cx}, 96)`}>
                <polygon points="0,-64 -6,-54 6,-54" fill={ok ? '#79e09d' : '#f0c368'} />
                <g transform={`rotate(${deg})`} className="pz-smooth-rot">
                  <circle
                    r={r}
                    fill={teeth ? '#8f6630' : '#2a3d45'}
                    stroke={teeth ? '#ecc476' : '#6a7f88'}
                    strokeWidth="4"
                    strokeDasharray={teeth ? '7 4' : '4 4'}
                  />
                  {teeth && (
                    <line x1="0" y1="0" x2="0" y2={-r + 3} stroke="#ffe680" strokeWidth="3.5" strokeLinecap="round" />
                  )}
                </g>
                <text y="64" textAnchor="middle" fill="#f7ebd2" fontSize="11">
                  {g.label}：{teeth ? `${teeth}T (${deg}°)` : '空槽'}
                </text>
              </g>
            );
          })}
        </svg>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>

      <div className="pz-controls-grid">
        <div className="pz-control-box">
          <div className="pz-label">① 拾取黄铜齿轮并装入轴槽</div>
          <div className="pz-btn-row">
            {GEAR_INVENTORY.map((t) => (
              <button
                key={t}
                type="button"
                className={`sb-btn ${pickedTeeth === t ? 'sb-btn-primary' : 'sb-btn-soft'}`}
                onClick={() => setPickedTeeth(t)}
              >
                {t} 齿
              </button>
            ))}
          </div>
          <div className="pz-btn-row" style={{ marginTop: '0.45rem' }}>
            <button type="button" className="sb-btn sb-btn-soft" onClick={() => installAt(0)}>装入左轴</button>
            <button type="button" className="sb-btn sb-btn-soft" onClick={() => installAt(1)}>装入中轴</button>
            <button type="button" className="sb-btn sb-btn-soft" onClick={() => installAt(2)}>装入右轴</button>
          </div>
        </div>

        <div className="pz-control-box">
          <div className="pz-label">② 旋转主驱中轮同步校时（已转 {state.driveSteps} 齿）</div>
          <div className="pz-btn-row">
            <button type="button" className="sb-btn sb-btn-primary" onClick={() => drive(6)}>↻ 顺转 +6 齿</button>
            <button type="button" className="sb-btn sb-btn-primary" onClick={() => drive(12)}>↻ 顺转 +12 齿</button>
          </div>
        </div>
      </div>
    </div>
  );
}
