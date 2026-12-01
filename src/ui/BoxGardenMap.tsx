import { getCastProfile } from '../content/cast';
import { useGameStore } from '../state/gameStore';
import type { ChapterDef, SceneDef, SceneId } from '../state/types';
import { StorybookDialog } from './utils/dialogHelpers';

export interface BoxGardenMapProps {
  open: boolean;
  onClose: () => void;
  chapter: ChapterDef;
  chapterScenes: readonly SceneDef[];
  onFastTravel: (sceneId: SceneId) => void;
}

export function BoxGardenMap({
  open,
  onClose,
  chapter,
  chapterScenes,
  onFastTravel,
}: BoxGardenMapProps) {
  const currentScene = useGameStore((s) => s.currentScene);
  const visitedScenes = useGameStore((s) => s.visitedScenes);
  const puzzles = useGameStore((s) => s.puzzles);
  const flags = useGameStore((s) => s.flags);

  const sceneById = new Map<SceneId, SceneDef>(chapterScenes.map((s) => [s.id, s]));

  // 去重构建同章房间连线
  const edges: Array<{ from: SceneDef; to: SceneDef; locked: boolean }> = [];
  const seenEdge = new Set<string>();
  for (const s of chapterScenes) {
    for (const ex of s.exits) {
      const target = sceneById.get(ex.targetScene);
      if (!target) continue;
      const key = [s.id, target.id].sort().join('--');
      if (seenEdge.has(key)) continue;
      seenEdge.add(key);
      const locked = Boolean(ex.requiredFlag && !flags[ex.requiredFlag]);
      edges.push({ from: s, to: target, locked });
    }
  }

  const toMapXY = (pos: { x: number; y: number }) => ({
    x: 44 + (pos.x / 100) * 512,
    y: 34 + (pos.y / 100) * 232,
  });

  const handleTravel = (sceneId: SceneId) => {
    if (!visitedScenes.includes(sceneId) || sceneId === currentScene) return;
    onFastTravel(sceneId);
    onClose();
  };

  return (
    <StorybookDialog
      open={open}
      onClose={onClose}
      title={`第 ${chapter.index} 章箱庭拓扑地图 · ${chapter.title}`}
      subtitle="点击任意已探索的房间节点即可直接快速折返，无需反复跑图"
      badge={`探索 ${chapterScenes.filter((s) => visitedScenes.includes(s.id)).length}/${chapterScenes.length}`}
      lightDismiss
    >
      <div className="map-canvas-wrap">
        <svg viewBox="0 0 600 300" className="map-svg" role="img" aria-label={`${chapter.title}箱庭房间拓扑图`}>
          {/* 羊皮纸边框装饰 */}
          <rect x="8" y="8" width="584" height="284" rx="14" fill="#f3e7ce" stroke="#a68149" strokeWidth="2" strokeDasharray="6 4" />
          {/* 房间连线 */}
          {edges.map(({ from, to, locked }) => {
            const p1 = toMapXY(from.mapPos);
            const p2 = toMapXY(to.mapPos);
            return (
              <line
                key={`${from.id}-${to.id}`}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={locked ? '#a36c57' : '#52707a'}
                strokeWidth="3.5"
                strokeDasharray={locked ? '6 5' : undefined}
              />
            );
          })}

          {/* 场景节点 */}
          {chapterScenes.map((scene) => {
            const { x, y } = toMapXY(scene.mapPos);
            const isCurrent = scene.id === currentScene;
            const visited = visitedScenes.includes(scene.id);
            const unsolvedPuzzle = scene.hotspots.some(
              (h) => h.puzzleId && puzzles[h.puzzleId]?.status !== 'solved',
            );
            const companions = scene.characters.filter(
              (c) =>
                c.characterId !== 'hilda' &&
                (!c.visibleWhenFlag || flags[c.visibleWhenFlag]) &&
                (!c.hiddenWhenFlag || !flags[c.hiddenWhenFlag]),
            );

            return (
              <g
                key={scene.id}
                transform={`translate(${x}, ${y})`}
                className={`map-node-btn ${isCurrent ? 'is-current' : ''} ${!visited ? 'is-unvisited' : ''}`}
                aria-disabled={!visited || isCurrent}
                onClick={() => handleTravel(scene.id)}
              >
                {isCurrent && (
                  <circle r="24" fill="none" stroke="#d65a42" strokeWidth="3" strokeDasharray="4 3" />
                )}
                <circle
                  r="17"
                  fill={isCurrent ? '#e69b3a' : visited ? '#346373' : '#9c9282'}
                  stroke="#2c1e16"
                  strokeWidth="2.5"
                />
                <text y="4" textAnchor="middle" fill="#fffaf0" fontSize="10" fontWeight="700">
                  {scene.id}
                </text>
                {unsolvedPuzzle && visited && (
                  <text x="16" y="-12" fontSize="13">⚙️</text>
                )}
                {companions.length > 0 && visited && (
                  <text x="-20" y="-12" fontSize="12">🐾</text>
                )}
                <text y="32" textAnchor="middle" fill="#2c1e16" fontSize="10.5" fontWeight="700">
                  {visited ? scene.title : '？？？'}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="map-legend">
          <span>🟠 当前位置</span>
          <span>🔵 已探索（点击快传）</span>
          <span>⚪ 未探索迷雾</span>
          <span>⚙️ 含未解微缩机关</span>
          <span>🐾 有同伴在场</span>
          <span>┄ 暂锁通道</span>
        </div>
      </div>

      {/* 无障碍键盘直达列表 */}
      <div className="map-scene-list" role="group" aria-label="本章房间快速折返列表">
        {chapterScenes.map((scene) => {
          const isCurrent = scene.id === currentScene;
          const visited = visitedScenes.includes(scene.id);
          const unsolvedCount = scene.hotspots.filter(
            (h) => h.puzzleId && puzzles[h.puzzleId]?.status !== 'solved',
          ).length;
          const companions = scene.characters
            .filter(
              (c) =>
                c.characterId !== 'hilda' &&
                (!c.visibleWhenFlag || flags[c.visibleWhenFlag]) &&
                (!c.hiddenWhenFlag || !flags[c.hiddenWhenFlag]),
            )
            .map((c) => getCastProfile(c.characterId).name);

          return (
            <button
              key={scene.id}
              type="button"
              className={`map-scene-chip ${isCurrent ? 'is-current' : ''}`}
              disabled={!visited || isCurrent}
              onClick={() => handleTravel(scene.id)}
            >
              <strong>
                {scene.id} · {visited ? scene.title : '未探索区域'}
              </strong>
              <span style={{ fontSize: '0.78rem', color: 'var(--sb-ink-soft)' }}>
                {isCurrent
                  ? '● 当前所在'
                  : visited
                    ? '点击快速折返'
                    : '从相邻出口步行探索'}
                {visited && unsolvedCount > 0 ? ` · ⚙️ ${unsolvedCount} 机关` : ''}
                {visited && companions.length > 0 ? ` · 同伴：${companions.join('、')}` : ''}
              </span>
            </button>
          );
        })}
      </div>
    </StorybookDialog>
  );
}
