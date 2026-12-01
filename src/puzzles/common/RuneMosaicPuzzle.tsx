import { useEffect, useState } from 'react';
import {
  createMk17State,
  createMk27State,
  verifyMk17,
  verifyMk27,
  type RuneMosaicState,
  type TeaAlbumState,
} from '../solvers';
import type { PuzzleComponentProps } from './types';

export function RuneMosaicPuzzle(props: PuzzleComponentProps) {
  if (props.puzzleId === 'mk27') return <TeaAlbumWorkbench {...props} />;
  return <MoonPactWorkbench {...props} />;
}

const SECTORS = [
  { idx: 0 as const, title: '新月守望', icon: '☽' },
  { idx: 1 as const, title: '潮汐共鸣', icon: '🌊' },
  { idx: 2 as const, title: '石桥相约', icon: '🌉' },
  { idx: 3 as const, title: '母子牵手', icon: '🤝' },
];

function MoonPactWorkbench({
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const [state, setState] = useState<RuneMosaicState>(() => createMk17State());
  const [note, setNote] = useState('点击旋转四块远古月相石板扇区，使所有符文纹路均归正 0° 拼合完整和平契约！');

  useEffect(() => {
    setState(createMk17State());
  }, [resetNonce]);

  const rotateSector = (idx: 0 | 1 | 2 | 3) => {
    onPlaySfx('click');
    const nextRot: [number, number, number, number] = [...state.rotations];
    nextRot[idx] = (nextRot[idx] + 1) % 4;
    const next = { rotations: nextRot };
    setState(next);
    if (!solved && verifyMk17(next)) {
      onPlaySfx('success');
      setNote('远古月相和平契约泛起金辉！小巨魔双手递出了珍藏的「共振回声音叉」！');
      onComplete();
    }
  };

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <div className="pz-mosaic-grid">
          {SECTORS.map((s) => {
            const rot = state.rotations[s.idx];
            const aligned = rot % 4 === 0;
            return (
              <button
                key={s.title}
                type="button"
                className={`pz-mosaic-tile ${aligned ? 'is-aligned' : ''}`}
                onClick={() => rotateSector(s.idx)}
              >
                <span
                  className="pz-mosaic-glyph"
                  style={{ transform: `rotate(${rot * 90}deg)` }}
                  aria-hidden="true"
                >
                  {s.icon}
                </span>
                <span className="pz-mosaic-label">{s.title}</span>
                <span className="pz-mosaic-deg">{aligned ? '✓ 0° 归正' : `${rot * 90}°`}</span>
              </button>
            );
          })}
        </div>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>
    </div>
  );
}

const CHAPTER_MEMORIES = [
  { id: 0, title: '第一章 · 雨夜特洛尔堡', icon: '🏮' },
  { id: 1, title: '第二章 · 幽林断桥树根库', icon: '🌲' },
  { id: 2, title: '第三章 · 地下回流水泵城', icon: '💧' },
  { id: 3, title: '第四章 · 雾谷索道石魔林', icon: '🪨' },
  { id: 4, title: '第五章 · 北山巨型水钟塔', icon: '⚙️' },
  { id: 5, title: '第六章 · 风暴屋顶破晓归途', icon: '🌅' },
];

function TeaAlbumWorkbench({
  solved,
  resetNonce,
  onComplete,
  onPlaySfx,
}: PuzzleComponentProps) {
  const [state, setState] = useState<TeaAlbumState>(() => createMk27State());
  const [selectedCard, setSelectedCard] = useState<number>(3);
  const [note, setNote] = useState('选择下方冒险插画页，依次装帧到第 1 ~ 6 章对应的手账纪念格中！');

  useEffect(() => {
    setState(createMk27State());
  }, [resetNonce]);

  const placeInSlot = (slotIdx: number) => {
    onPlaySfx('paper');
    const nextSlots = state.slots.map((v) => (v === selectedCard ? null : v));
    nextSlots[slotIdx] = selectedCard;
    const next = { slots: nextSlots };
    setState(next);
    if (!solved && verifyMk27(next)) {
      onPlaySfx('success');
      setNote('六章归途手账装帧圆满！妈妈端来热气腾腾的红茶与肉桂松饼，晨光照亮了温暖的家！');
      onComplete();
    }
  };

  return (
    <div className="pz-stage">
      <div className="pz-visual-card">
        <div className="pz-album-slots">
          {CHAPTER_MEMORIES.map((mem, slotIdx) => {
            const placedId = state.slots[slotIdx];
            const placed = placedId !== null ? CHAPTER_MEMORIES[placedId] : null;
            const correct = placedId === slotIdx;
            return (
              <button
                key={mem.id}
                type="button"
                className={`pz-album-slot ${correct ? 'is-aligned' : ''}`}
                onClick={() => placeInSlot(slotIdx)}
              >
                <span className="pz-slot-num">第 {slotIdx + 1} 格</span>
                <span className="pz-slot-content">
                  {placed ? `${placed.icon} ${placed.title.split(' · ')[1]}` : '点击放入选中画页'}
                </span>
                {correct && <span className="pz-slot-ok">✓ 归位</span>}
              </button>
            );
          })}
        </div>

        <div className="pz-control-box" style={{ marginTop: '0.75rem' }}>
          <div className="pz-label">选择待装帧的章节素描页</div>
          <div className="pz-btn-row">
            {CHAPTER_MEMORIES.map((mem) => (
              <button
                key={mem.id}
                type="button"
                className={`sb-btn ${selectedCard === mem.id ? 'sb-btn-primary' : 'sb-btn-soft'}`}
                aria-pressed={selectedCard === mem.id}
                onClick={() => {
                  onPlaySfx('click');
                  setSelectedCard(mem.id);
                }}
              >
                {mem.icon} {mem.title}
              </button>
            ))}
          </div>
        </div>
        <p className="pz-caption" aria-live="polite">{note}</p>
      </div>
    </div>
  );
}
