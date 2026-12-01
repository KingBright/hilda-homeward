import {
  getChapterForScene as inferChapterForScene,
  type ChapterDef,
  type ChapterHintEntry,
  type ChapterId,
  type ClueEntry,
  type EnvironmentReactionRule,
  type ObservationSketchEntry,
  type PuzzleDef,
  type PuzzleId,
  type SceneDef,
  type SceneId,
} from '../../state/types';

import {
  ch01Chapter,
  ch01Clues,
  ch01Puzzles,
  ch01Reactions,
  ch01Scenes,
  ch01Sketches,
} from './ch01-trolberg';
import {
  ch02Chapter,
  ch02Clues,
  ch02Puzzles,
  ch02Reactions,
  ch02Scenes,
  ch02Sketches,
} from './ch02-woods';
import {
  ch03Chapter,
  ch03Clues,
  ch03Puzzles,
  ch03Reactions,
  ch03Scenes,
  ch03Sketches,
} from './ch03-waterworks';
import {
  ch04Chapter,
  ch04Clues,
  ch04Puzzles,
  ch04Reactions,
  ch04Scenes,
  ch04Sketches,
} from './ch04-mist-valley';
import {
  ch05Chapter,
  ch05Clues,
  ch05Puzzles,
  ch05Reactions,
  ch05Scenes,
  ch05Sketches,
} from './ch05-clock-tower';
import {
  ch06Chapter,
  ch06Clues,
  ch06Puzzles,
  ch06Reactions,
  ch06Scenes,
  ch06Sketches,
} from './ch06-storm-dawn';

export {
  ch01Chapter,
  ch01Clues,
  ch01Puzzles,
  ch01Reactions,
  ch01Scenes,
  ch01Sketches,
  ch02Chapter,
  ch02Clues,
  ch02Puzzles,
  ch02Reactions,
  ch02Scenes,
  ch02Sketches,
  ch03Chapter,
  ch03Clues,
  ch03Puzzles,
  ch03Reactions,
  ch03Scenes,
  ch03Sketches,
  ch04Chapter,
  ch04Clues,
  ch04Puzzles,
  ch04Reactions,
  ch04Scenes,
  ch04Sketches,
  ch05Chapter,
  ch05Clues,
  ch05Puzzles,
  ch05Reactions,
  ch05Scenes,
  ch05Sketches,
  ch06Chapter,
  ch06Clues,
  ch06Puzzles,
  ch06Reactions,
  ch06Scenes,
  ch06Sketches,
};

/* -------------------------------------------------------------------------- */
/* 全 6 章、47 场景、27 机关、全线索与 18 风物素描权威总注册表                   */
/* -------------------------------------------------------------------------- */

export const CHAPTERS: readonly ChapterDef[] = [
  ch01Chapter,
  ch02Chapter,
  ch03Chapter,
  ch04Chapter,
  ch05Chapter,
  ch06Chapter,
];

export const CHAPTER_MAP: Record<ChapterId, ChapterDef> = {
  ch01: ch01Chapter,
  ch02: ch02Chapter,
  ch03: ch03Chapter,
  ch04: ch04Chapter,
  ch05: ch05Chapter,
  ch06: ch06Chapter,
};

export const ALL_SCENES: readonly SceneDef[] = [
  ...ch01Scenes,
  ...ch02Scenes,
  ...ch03Scenes,
  ...ch04Scenes,
  ...ch05Scenes,
  ...ch06Scenes,
];

export const SCENE_MAP: Record<SceneId, SceneDef> = Object.fromEntries(
  ALL_SCENES.map((scene) => [scene.id, scene]),
) as Record<SceneId, SceneDef>;

export const ALL_CLUES: readonly ClueEntry[] = [
  ...ch01Clues,
  ...ch02Clues,
  ...ch03Clues,
  ...ch04Clues,
  ...ch05Clues,
  ...ch06Clues,
];

export const CLUE_MAP: Record<string, ClueEntry> = Object.fromEntries(
  ALL_CLUES.map((clue) => [clue.id, clue]),
);

export const ALL_SKETCHES: readonly ObservationSketchEntry[] = [
  ...ch01Sketches,
  ...ch02Sketches,
  ...ch03Sketches,
  ...ch04Sketches,
  ...ch05Sketches,
  ...ch06Sketches,
];

export const SKETCH_MAP: Record<string, ObservationSketchEntry> = Object.fromEntries(
  ALL_SKETCHES.map((sketch) => [sketch.id, sketch]),
);

export const ALL_PUZZLES: readonly PuzzleDef[] = [
  ...ch01Puzzles,
  ...ch02Puzzles,
  ...ch03Puzzles,
  ...ch04Puzzles,
  ...ch05Puzzles,
  ...ch06Puzzles,
];

export const PUZZLE_MAP: Record<PuzzleId, PuzzleDef> = Object.fromEntries(
  ALL_PUZZLES.map((puzzle) => [puzzle.id, puzzle]),
) as Record<PuzzleId, PuzzleDef>;

export const ALL_CHAPTER_REACTIONS: readonly EnvironmentReactionRule[] = [
  ...ch01Reactions,
  ...ch02Reactions,
  ...ch03Reactions,
  ...ch04Reactions,
  ...ch05Reactions,
  ...ch06Reactions,
];

const CHAPTER_SCENES_MAP: Record<ChapterId, readonly SceneDef[]> = {
  ch01: ch01Scenes,
  ch02: ch02Scenes,
  ch03: ch03Scenes,
  ch04: ch04Scenes,
  ch05: ch05Scenes,
  ch06: ch06Scenes,
};

const CHAPTER_CLUES_MAP: Record<ChapterId, readonly ClueEntry[]> = {
  ch01: ch01Clues,
  ch02: ch02Clues,
  ch03: ch03Clues,
  ch04: ch04Clues,
  ch05: ch05Clues,
  ch06: ch06Clues,
};

const CHAPTER_SKETCHES_MAP: Record<ChapterId, readonly ObservationSketchEntry[]> = {
  ch01: ch01Sketches,
  ch02: ch02Sketches,
  ch03: ch03Sketches,
  ch04: ch04Sketches,
  ch05: ch05Sketches,
  ch06: ch06Sketches,
};

const CHAPTER_PUZZLES_MAP: Record<ChapterId, readonly PuzzleDef[]> = {
  ch01: ch01Puzzles,
  ch02: ch02Puzzles,
  ch03: ch03Puzzles,
  ch04: ch04Puzzles,
  ch05: ch05Puzzles,
  ch06: ch06Puzzles,
};

const CHAPTER_REACTIONS_MAP: Record<ChapterId, readonly EnvironmentReactionRule[]> = {
  ch01: ch01Reactions,
  ch02: ch02Reactions,
  ch03: ch03Reactions,
  ch04: ch04Reactions,
  ch05: ch05Reactions,
  ch06: ch06Reactions,
};

/* -------------------------------------------------------------------------- */
/* 统一查询辅助函数                                                            */
/* -------------------------------------------------------------------------- */

export function getChapter(id: ChapterId): ChapterDef {
  return CHAPTER_MAP[id];
}

export function getScene(id: SceneId): SceneDef {
  return SCENE_MAP[id];
}

export function getChapterScenes(id: ChapterId): SceneDef[] {
  return [...CHAPTER_SCENES_MAP[id]];
}

export function getChapterForScene(sceneId: SceneId): ChapterId {
  return SCENE_MAP[sceneId]?.chapterId ?? inferChapterForScene(sceneId);
}

export function getChapterDefForScene(sceneId: SceneId): ChapterDef {
  return CHAPTER_MAP[getChapterForScene(sceneId)];
}

export function getClue(id: string): ClueEntry | undefined {
  return CLUE_MAP[id];
}

export function getSketch(id: string): ObservationSketchEntry | undefined {
  return SKETCH_MAP[id];
}

export function getChapterClues(id: ChapterId): ClueEntry[] {
  return [...CHAPTER_CLUES_MAP[id]];
}

export function getChapterSketches(id: ChapterId): ObservationSketchEntry[] {
  return [...CHAPTER_SKETCHES_MAP[id]];
}

export function getPuzzleDef(id: PuzzleId): PuzzleDef {
  return PUZZLE_MAP[id];
}

export function getChapterPuzzles(id: ChapterId): PuzzleDef[] {
  return [...CHAPTER_PUZZLES_MAP[id]];
}

export function getChapterReactions(id: ChapterId): EnvironmentReactionRule[] {
  return [...CHAPTER_REACTIONS_MAP[id]];
}

export function getAllHints(): ChapterHintEntry[] {
  return CHAPTERS.flatMap((chapter) => chapter.hints);
}
