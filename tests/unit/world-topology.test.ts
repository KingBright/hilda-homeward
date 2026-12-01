import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CAST_PROFILES } from '../../src/content/cast';
import {
  ALL_CLUES,
  ALL_PUZZLES,
  ALL_SCENES,
  ALL_SKETCHES,
  CHAPTERS,
  CHAPTER_MAP,
  CLUE_MAP,
  PUZZLE_MAP,
  SCENE_MAP,
  SKETCH_MAP,
  getChapterScenes,
} from '../../src/content/chapters';
import { ALL_ITEMS, ITEMS, RECIPES } from '../../src/content/items';
import { isPointWalkable } from '../../src/engine/nav/NavMesh';
import { PUZZLE_DEFS } from '../../src/puzzles/solvers';
import {
  CHAPTER_IDS,
  CHARACTER_IDS,
  PUZZLE_IDS,
  SCENE_IDS,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  type SceneId,
} from '../../src/state/types';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

function assertPublicAssetExists(relAssetPath: string, contextLabel: string): void {
  const normalized = relAssetPath.replace(/^\/+/, '');
  const fullPath = path.join(PUBLIC_DIR, normalized);
  expect(fs.existsSync(fullPath), `${contextLabel}: 缺少资源文件 ${normalized}`).toBe(true);
  const stat = fs.statSync(fullPath);
  expect(stat.isFile(), `${contextLabel}: 非普通文件 ${normalized}`).toBe(true);
  expect(stat.size, `${contextLabel}: 资源文件为空 ${normalized}`).toBeGreaterThan(0);
}

describe('世界注册表与静态美术资产完整性', () => {
  it('包含完整 6 章、47 场景、27 机关、27 线索、18 素描', () => {
    expect(CHAPTERS).toHaveLength(6);
    expect(CHAPTERS.map((c) => c.id)).toEqual([...CHAPTER_IDS]);

    expect(ALL_SCENES).toHaveLength(47);
    expect(new Set(ALL_SCENES.map((s) => s.id)).size).toBe(47);
    for (const id of SCENE_IDS) {
      expect(SCENE_MAP[id], `SCENE_MAP 缺少 ${id}`).toBeDefined();
    }

    expect(ALL_PUZZLES).toHaveLength(27);
    expect(new Set(ALL_PUZZLES.map((p) => p.id)).size).toBe(27);
    for (const id of PUZZLE_IDS) {
      expect(PUZZLE_MAP[id], `PUZZLE_MAP 缺少 ${id}`).toBeDefined();
      expect(PUZZLE_DEFS[id], `PUZZLE_DEFS 缺少 ${id}`).toBeDefined();
    }

    expect(ALL_CLUES.length).toBeGreaterThanOrEqual(27);
    expect(new Set(ALL_CLUES.map((c) => c.id)).size).toBe(ALL_CLUES.length);

    expect(ALL_SKETCHES).toHaveLength(18);
    expect(new Set(ALL_SKETCHES.map((s) => s.id)).size).toBe(18);
  });

  it('磁盘存在且非空：47 张场景图、13 张角色立绘/表情板、18 张道具图与标题背景图', () => {
    // 1. 标题主视觉
    assertPublicAssetExists('assets/ui/title-bg.webp', 'title-bg');

    // 2. 全部 47 场景图
    const chapterWebps: string[] = [];
    for (const scene of ALL_SCENES) {
      assertPublicAssetExists(scene.backgroundAsset, `scene ${scene.id}`);
      chapterWebps.push(scene.backgroundAsset);
      if (scene.foregroundAsset) {
        assertPublicAssetExists(scene.foregroundAsset, `scene ${scene.id} foreground`);
      }
    }
    expect(new Set(chapterWebps).size).toBe(47);

    // 3. 全部 13 张角色立绘与表情板
    const castDir = path.join(PUBLIC_DIR, 'assets/cast');
    const castFiles = fs
      .readdirSync(castDir)
      .filter((f) => f.endsWith('.webp'))
      .sort();
    expect(castFiles).toHaveLength(13);
    for (const f of castFiles) {
      assertPublicAssetExists(`assets/cast/${f}`, `cast file ${f}`);
    }
    for (const cid of CHARACTER_IDS) {
      const profile = CAST_PROFILES[cid];
      assertPublicAssetExists(profile.portraitAsset, `cast portrait ${cid}`);
      if (profile.expressionSheetAsset) {
        assertPublicAssetExists(profile.expressionSheetAsset, `cast sheet ${cid}`);
      }
    }

    // 4. 全部 18 张高精道具图与所有道具 iconAsset
    const itemsDir = path.join(PUBLIC_DIR, 'assets/items');
    const itemFiles = fs
      .readdirSync(itemsDir)
      .filter((f) => f.endsWith('.webp'))
      .sort();
    expect(itemFiles).toHaveLength(18);
    for (const f of itemFiles) {
      assertPublicAssetExists(`assets/items/${f}`, `item file ${f}`);
    }
    for (const item of ALL_ITEMS) {
      assertPublicAssetExists(item.iconAsset, `item ${item.id}`);
    }
  });
});

describe('6 大箱庭拓扑连通性与 NavMesh 坐标合法性', () => {
  it('每章箱庭拓扑强连通（入口可达全章所有房间，且任意房间可回达全章房间无孤岛）', () => {
    for (const chapter of CHAPTERS) {
      const scenes = getChapterScenes(chapter.id);
      const sceneIds = new Set<SceneId>(scenes.map((s) => s.id));
      expect(chapter.sceneIds).toEqual(scenes.map((s) => s.id));
      expect(sceneIds.has(chapter.entryScene), `${chapter.id} entryScene 不在本章内`).toBe(true);
      expect(sceneIds.has(chapter.exitScene), `${chapter.id} exitScene 不在本章内`).toBe(true);

      // 构造本章有向邻接表
      const adj = new Map<SceneId, SceneId[]>();
      const revAdj = new Map<SceneId, SceneId[]>();
      for (const s of scenes) {
        adj.set(s.id, []);
        revAdj.set(s.id, []);
      }

      for (const s of scenes) {
        for (const ex of s.exits) {
          expect(SCENE_MAP[ex.targetScene], `scene ${s.id} exit ${ex.id} 目标不存在`).toBeDefined();
          if (sceneIds.has(ex.targetScene)) {
            adj.get(s.id)!.push(ex.targetScene);
            revAdj.get(ex.targetScene)!.push(s.id);
          }
        }
      }

      // 1. 正向 BFS：从 entryScene 可达同章全部房间
      const visitedForward = new Set<SceneId>([chapter.entryScene]);
      const qForward: SceneId[] = [chapter.entryScene];
      while (qForward.length > 0) {
        const cur = qForward.shift()!;
        for (const nxt of adj.get(cur) ?? []) {
          if (!visitedForward.has(nxt)) {
            visitedForward.add(nxt);
            qForward.push(nxt);
          }
        }
      }
      const unreachableForward = [...sceneIds].filter((id) => !visitedForward.has(id));
      expect(
        unreachableForward,
        `${chapter.id} 从入口 ${chapter.entryScene} 不可达房间: ${unreachableForward.join(', ')}`,
      ).toEqual([]);

      // 2. 反向 BFS：非单向出口房间均可回到 entryScene（强连通校验）
      const visitedReverse = new Set<SceneId>([chapter.entryScene]);
      const qReverse: SceneId[] = [chapter.entryScene];
      while (qReverse.length > 0) {
        const cur = qReverse.shift()!;
        for (const prev of revAdj.get(cur) ?? []) {
          if (!visitedReverse.has(prev)) {
            visitedReverse.add(prev);
            qReverse.push(prev);
          }
        }
      }
      const deadEndRooms = [...sceneIds].filter((id) => !visitedReverse.has(id));
      expect(
        deadEndRooms,
        `${chapter.id} 存在无法返回入口 ${chapter.entryScene} 的死胡同孤岛: ${deadEndRooms.join(', ')}`,
      ).toEqual([]);
    }
  });

  it('所有场景的 defaultSpawn、exit.walkTo、exit.targetSpawn、hotspot.walkTo 均落于对应 navMesh 内', () => {
    const violations: string[] = [];

    for (const scene of ALL_SCENES) {
      const { navMesh } = scene;
      expect(navMesh.points.length, `scene ${scene.id} navMesh 顶点数不足`).toBeGreaterThanOrEqual(3);
      expect(navMesh.yMax, `scene ${scene.id} yMax 需大于 yMin`).toBeGreaterThan(navMesh.yMin);
      expect(navMesh.scaleMax, `scene ${scene.id} scaleMax 需 >= scaleMin`).toBeGreaterThanOrEqual(
        navMesh.scaleMin,
      );

      if (!isPointWalkable(scene.defaultSpawn, navMesh)) {
        violations.push(
          `${scene.id}.defaultSpawn (${scene.defaultSpawn.x}, ${scene.defaultSpawn.y}) 不在 navMesh 内`,
        );
      }

      for (const ex of scene.exits) {
        if (!isPointWalkable(ex.walkTo, navMesh)) {
          violations.push(
            `${scene.id}.exit[${ex.id}].walkTo (${ex.walkTo.x}, ${ex.walkTo.y}) 不在 ${scene.id} navMesh 内`,
          );
        }
        const targetScene = SCENE_MAP[ex.targetScene];
        if (!targetScene) {
          violations.push(`${scene.id}.exit[${ex.id}].targetScene ${ex.targetScene} 不存在`);
        } else if (!isPointWalkable(ex.targetSpawn, targetScene.navMesh)) {
          violations.push(
            `${scene.id}.exit[${ex.id}].targetSpawn (${ex.targetSpawn.x}, ${ex.targetSpawn.y}) 不在目标场景 ${targetScene.id} navMesh 内`,
          );
        }
      }

      for (const hs of scene.hotspots) {
        if (!isPointWalkable(hs.walkTo, navMesh)) {
          violations.push(
            `${scene.id}.hotspot[${hs.id}].walkTo (${hs.walkTo.x}, ${hs.walkTo.y}) 不在 ${scene.id} navMesh 内`,
          );
        }
        expect(hs.bounds.width, `${scene.id}.hotspot[${hs.id}] bounds.width`).toBeGreaterThan(0);
        expect(hs.bounds.height, `${scene.id}.hotspot[${hs.id}] bounds.height`).toBeGreaterThan(0);
        expect(hs.bounds.x, `${scene.id}.hotspot[${hs.id}] bounds.x`).toBeGreaterThanOrEqual(0);
        expect(hs.bounds.y, `${scene.id}.hotspot[${hs.id}] bounds.y`).toBeGreaterThanOrEqual(0);
        expect(
          hs.bounds.x + hs.bounds.width,
          `${scene.id}.hotspot[${hs.id}] bounds 右边界越界`,
        ).toBeLessThanOrEqual(STAGE_WIDTH);
        expect(
          hs.bounds.y + hs.bounds.height,
          `${scene.id}.hotspot[${hs.id}] bounds 下边界越界`,
        ).toBeLessThanOrEqual(STAGE_HEIGHT);
      }
    }

    expect(violations, violations.join('\n')).toEqual([]);
  });

  it('所有热点、机关、配方引用的 puzzleId/clueId/sketchId/itemId/characterId 100% 合法有效', () => {
    const errors: string[] = [];

    for (const scene of ALL_SCENES) {
      expect(CHAPTER_MAP[scene.chapterId], `scene ${scene.id} chapterId 无效`).toBeDefined();

      for (const ch of scene.characters) {
        if (!CAST_PROFILES[ch.characterId]) {
          errors.push(`${scene.id}.character ${ch.characterId} 无效`);
        }
      }

      for (const hs of scene.hotspots) {
        if (hs.puzzleId && (!PUZZLE_MAP[hs.puzzleId] || !PUZZLE_DEFS[hs.puzzleId])) {
          errors.push(`${scene.id}.hotspot[${hs.id}].puzzleId=${hs.puzzleId} 无效`);
        }
        if (hs.clueId && !CLUE_MAP[hs.clueId]) {
          errors.push(`${scene.id}.hotspot[${hs.id}].clueId=${hs.clueId} 无效`);
        }
        if (hs.grantCluesOnInteract) {
          for (const cid of hs.grantCluesOnInteract) {
            if (!CLUE_MAP[cid]) {
              errors.push(`${scene.id}.hotspot[${hs.id}].grantCluesOnInteract=${cid} 无效`);
            }
          }
        }
        if (hs.sketchId && !SKETCH_MAP[hs.sketchId]) {
          errors.push(`${scene.id}.hotspot[${hs.id}].sketchId=${hs.sketchId} 无效`);
        }
        if (hs.itemId && !ITEMS[hs.itemId]) {
          errors.push(`${scene.id}.hotspot[${hs.id}].itemId=${hs.itemId} 无效`);
        }
        if (hs.characterId && !CAST_PROFILES[hs.characterId]) {
          errors.push(`${scene.id}.hotspot[${hs.id}].characterId=${hs.characterId} 无效`);
        }
        if (hs.onUseItem) {
          for (const eff of hs.onUseItem) {
            if (!ITEMS[eff.itemId]) {
              errors.push(`${scene.id}.hotspot[${hs.id}].onUseItem.itemId=${eff.itemId} 无效`);
            }
            for (const gItem of eff.grantItems ?? []) {
              if (!ITEMS[gItem]) {
                errors.push(`${scene.id}.hotspot[${hs.id}].onUseItem.grantItems=${gItem} 无效`);
              }
            }
            for (const gClue of eff.grantClues ?? []) {
              if (!CLUE_MAP[gClue]) {
                errors.push(`${scene.id}.hotspot[${hs.id}].onUseItem.grantClues=${gClue} 无效`);
              }
            }
            if (eff.triggerPuzzle && !PUZZLE_DEFS[eff.triggerPuzzle]) {
              errors.push(
                `${scene.id}.hotspot[${hs.id}].onUseItem.triggerPuzzle=${eff.triggerPuzzle} 无效`,
              );
            }
          }
        }
      }
    }

    for (const clue of ALL_CLUES) {
      if (!SCENE_MAP[clue.sceneId]) {
        errors.push(`clue[${clue.id}].sceneId=${clue.sceneId} 无效`);
      }
      for (const pid of clue.relatedPuzzles ?? []) {
        if (!PUZZLE_DEFS[pid]) {
          errors.push(`clue[${clue.id}].relatedPuzzles=${pid} 无效`);
        }
      }
    }

    for (const sketch of ALL_SKETCHES) {
      if (!SCENE_MAP[sketch.sceneId]) {
        errors.push(`sketch[${sketch.id}].sceneId=${sketch.sceneId} 无效`);
      }
    }

    for (const recipe of RECIPES) {
      if (!ITEMS[recipe.ingredients[0]] || !ITEMS[recipe.ingredients[1]] || !ITEMS[recipe.result]) {
        errors.push(`recipe[${recipe.id}] 引用无效道具`);
      }
    }

    expect(errors, errors.join('\n')).toEqual([]);
  });
});
