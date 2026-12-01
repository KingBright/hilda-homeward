import {
  ALL_CLUES,
  ALL_PUZZLES,
  ALL_SCENES,
  ALL_SKETCHES,
  CHAPTERS,
  CHAPTER_MAP,
  SCENE_MAP,
  getChapterScenes,
} from '../content/chapters';
import { PUZZLE_DEFS } from '../puzzles/solvers';
import type { PuzzleDef, PuzzleId } from '../state/types';

export const WORLD_CHAPTERS = CHAPTERS;
export const WORLD_CHAPTER_MAP = CHAPTER_MAP;
export const WORLD_SCENES = ALL_SCENES;
export const WORLD_SCENE_MAP = SCENE_MAP;
export const WORLD_CLUES = ALL_CLUES;
export const WORLD_SKETCHES = ALL_SKETCHES;
export const getWorldChapterScenes = getChapterScenes;

function mergeUnique<T>(a?: T[], b?: T[]): T[] {
  return Array.from(new Set([...(a ?? []), ...(b ?? [])]));
}

/**
 * 合并 solvers 权威机制定义与 6 大章总注册表剧情配置（flags/道具/线索/通关对白），
 * 确保全部 27 个机关的交互机制与 6 章主线门禁 100% 同步。
 */
export const MERGED_PUZZLE_DEFS: Record<PuzzleId, PuzzleDef> = Object.fromEntries(
  (Object.keys(PUZZLE_DEFS) as PuzzleId[]).map((id) => {
    const base = PUZZLE_DEFS[id];
    const chDef = ALL_PUZZLES.find((p) => p.id === id);
    if (!chDef) return [id, base];
    const merged: PuzzleDef = {
      ...base,
      title: chDef.title || base.title,
      subtitle: chDef.subtitle || base.subtitle,
      sceneId: chDef.sceneId || base.sceneId,
      requiredItems: chDef.requiredItems ?? base.requiredItems,
      requiredFlags: chDef.requiredFlags ?? base.requiredFlags,
      rewardFlags: mergeUnique(base.rewardFlags, chDef.rewardFlags),
      rewardItems: mergeUnique(base.rewardItems, chDef.rewardItems),
      rewardClues: mergeUnique(base.rewardClues, chDef.rewardClues),
      clueRefs: mergeUnique(base.clueRefs, chDef.clueRefs),
      solveDialogue: chDef.solveDialogue ?? base.solveDialogue,
    };
    return [id, merged];
  }),
) as Record<PuzzleId, PuzzleDef>;
