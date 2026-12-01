import { create } from 'zustand';
import { findRecipe } from '../content/items';
import {
  DEFAULT_SETTINGS,
  SAVE_SCHEMA_ID,
  createDefaultSaveData,
  saveManager,
} from '../engine/save/SaveManager';
import {
  CHAPTER_IDS,
  getChapterForScene,
  type ActivePanel,
  type AudioMood,
  type ChapterId,
  type CharacterActorState,
  type CharacterId,
  type DialogueChoice,
  type DialogueLine,
  type ExpressionId,
  type Facing,
  type GameSettings,
  type HintTier,
  type ItemId,
  type LegacySaveInfo,
  type MicroActionId,
  type PuzzleId,
  type PuzzleSolvePayload,
  type PuzzleStateRecord,
  type RecipeDef,
  type SaveGameDataV5,
  type SceneCharacterPlacement,
  type SceneId,
  type ScreenMode,
  type ThoughtBubbleIcon,
  type Vec2,
} from './types';

export interface ToastNotice {
  id: number;
  text: string;
  icon?: string;
}

export interface CombineResult {
  ok: boolean;
  recipe?: RecipeDef;
  message: string;
}

export interface MicroActionTriggerOptions {
  expression?: ExpressionId;
  durationSec?: number;
  bubbleIcon?: ThoughtBubbleIcon;
  bubbleText?: string;
  lookAt?: Vec2;
  facing?: Facing;
}

export interface GameState {
  // 流程与位置
  screenMode: ScreenMode;
  currentChapter: ChapterId;
  currentScene: SceneId;
  previousScene: SceneId | null;
  playerPos: Vec2;
  playerFacing: Facing;
  unlockedChapters: ChapterId[];
  visitedScenes: SceneId[];
  playTimeSec: number;

  // 跨场景状态、机关与道具
  flags: Record<string, boolean>;
  puzzles: Partial<Record<PuzzleId, PuzzleStateRecord>>;
  activePuzzleId: PuzzleId | null;
  inventory: ItemId[];
  usedItems: ItemId[];
  selectedItemId: ItemId | null;
  inspectingItemId: ItemId | null;

  // 手账：线索、观察图鉴、3级提示
  clues: string[];
  sketches: string[];
  revealedHintTiers: Record<string, HintTier>;

  // 对话队列
  dialogueQueue: DialogueLine[];
  dialogueIndex: number;

  // 全角色实时微表情、环境小动作与思考气泡
  actors: Partial<Record<CharacterId, CharacterActorState>>;

  // UI 面板与交互辅助
  activePanel: ActivePanel;
  journalTab: 'clues' | 'hints' | 'sketches';
  hotspotPulseUntil: number;
  focusInspectMode: boolean;
  toast: ToastNotice | null;

  // 音频与系统设置
  settings: GameSettings;
  audioMoodOverride: AudioMood | null;
  hasSavedGame: boolean;
  legacySave: LegacySaveInfo;
  isHydrated: boolean;

  // ---------------- Actions ----------------
  hydrateFromStorage: () => Promise<void>;
  persistSave: () => Promise<void>;
  exportSaveJson: () => string;
  importSaveJson: (jsonText: string) => { ok: boolean; error?: string };
  resetSave: () => Promise<void>;

  setScreenMode: (mode: ScreenMode) => void;
  startNewGame: () => void;
  continueGame: () => Promise<boolean>;
  jumpToChapter: (chapterId: ChapterId, entryScene?: SceneId, spawn?: Vec2) => void;
  enterScene: (sceneId: SceneId, spawn?: Vec2, facing?: Facing) => void;
  setPlayerPosition: (pos: Vec2, facing?: Facing) => void;
  unlockChapter: (chapterId: ChapterId) => void;
  unlockAllChaptersMemorial: () => void;
  tickPlayTime: (deltaSec: number) => void;

  setFlag: (key: string, value?: boolean) => void;
  setFlags: (entries: Record<string, boolean>) => void;
  hasFlag: (key: string) => boolean;

  openPuzzle: (puzzleId: PuzzleId) => void;
  closePuzzle: () => void;
  updatePuzzleProgress: (puzzleId: PuzzleId, progressData: Record<string, unknown>) => void;
  solvePuzzle: (puzzleId: PuzzleId, payload?: PuzzleSolvePayload) => void;
  isPuzzleSolved: (puzzleId: PuzzleId) => boolean;

  addItem: (itemId: ItemId) => void;
  removeItem: (itemId: ItemId, markUsed?: boolean) => void;
  hasItem: (itemId: ItemId) => boolean;
  selectItem: (itemId: ItemId | null) => void;
  openItemInspect: (itemId: ItemId | null) => void;
  combineItems: (a: ItemId, b: ItemId) => CombineResult;

  unlockClue: (clueId: string) => void;
  unlockSketch: (sketchId: string) => void;
  revealHintTier: (hintId: string, tier: HintTier) => void;

  startDialogue: (lines: DialogueLine[]) => void;
  advanceDialogue: () => void;
  selectDialogueChoice: (choice: DialogueChoice) => void;
  closeDialogue: () => void;

  syncSceneActors: (placements: SceneCharacterPlacement[], hildaSpawn?: Vec2, hildaFacing?: Facing) => void;
  setCharacterExpression: (
    characterId: CharacterId,
    expression: ExpressionId,
    durationSec?: number,
  ) => void;
  triggerMicroAction: (
    characterId: CharacterId,
    microAction: MicroActionId,
    options?: MicroActionTriggerOptions,
  ) => void;
  setCharacterBubble: (
    characterId: CharacterId,
    bubbleIcon?: ThoughtBubbleIcon,
    bubbleText?: string,
    durationSec?: number,
  ) => void;
  updateCharacterTransform: (
    characterId: CharacterId,
    patch: Partial<Pick<CharacterActorState, 'x' | 'y' | 'facing' | 'isWalking' | 'scale' | 'lookAt'>>,
  ) => void;
  clearExpiredBubbles: (nowMs?: number) => void;

  setActivePanel: (panel: ActivePanel) => void;
  setJournalTab: (tab: 'clues' | 'hints' | 'sketches') => void;
  pulseHotspots: (durationMs?: number) => void;
  toggleFocusInspect: () => void;
  showToast: (text: string, icon?: string) => void;
  clearToast: () => void;

  updateSettings: (patch: Partial<GameSettings>) => void;
  toggleMute: () => void;
  setAudioMoodOverride: (mood: AudioMood | null) => void;
}

const CHAPTER_DEFAULT_ENTRY: Record<ChapterId, SceneId> = {
  ch01: '1-1',
  ch02: '2-1',
  ch03: '3-1',
  ch04: '4-1',
  ch05: '5-1',
  ch06: '6-1',
};

let toastSeq = 1;
let autoSaveTimer: ReturnType<typeof setTimeout> | null = null;

function buildSaveSnapshot(state: GameState): SaveGameDataV5 {
  return {
    version: 5,
    schema: SAVE_SCHEMA_ID,
    savedAt: Date.now(),
    playTimeSec: Math.floor(state.playTimeSec),
    currentChapter: state.currentChapter,
    currentScene: state.currentScene,
    playerPos: { ...state.playerPos },
    playerFacing: state.playerFacing,
    unlockedChapters: [...state.unlockedChapters],
    visitedScenes: [...state.visitedScenes],
    flags: { ...state.flags },
    inventory: [...state.inventory],
    usedItems: [...state.usedItems],
    clues: [...state.clues],
    sketches: [...state.sketches],
    puzzles: { ...state.puzzles },
    settings: { ...state.settings },
  };
}

function scheduleAutoSave(getState: () => GameState) {
  if (autoSaveTimer) clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(() => {
    autoSaveTimer = null;
    const st = getState();
    if (st.screenMode === 'playing' || st.screenMode === 'chapter_clear' || st.screenMode === 'ending') {
      void st.persistSave();
    }
  }, 450);
}

function makeDefaultActor(
  characterId: CharacterId,
  x: number,
  y: number,
  facing: Facing = 'right',
  expression: ExpressionId = 'neutral',
  microAction: MicroActionId = 'idle_breathe',
): CharacterActorState {
  return {
    characterId,
    x,
    y,
    facing,
    expression,
    microAction,
    actionStartedAt: Date.now(),
    actionDurationSec: 0,
    isWalking: false,
    isTalking: false,
    scale: 1,
  };
}

function applyDialogueLineEffects(
  state: GameState,
  line: DialogueLine | undefined,
): Partial<GameState> {
  if (!line) return {};

  const nextFlags = { ...state.flags };
  let flagsChanged = false;
  if (line.setFlags) {
    for (const f of line.setFlags) {
      if (!nextFlags[f]) {
        nextFlags[f] = true;
        flagsChanged = true;
      }
    }
  }

  let nextInventory = state.inventory;
  if (line.grantItems && line.grantItems.length > 0) {
    const merged = new Set(state.inventory);
    for (const item of line.grantItems) merged.add(item);
    nextInventory = Array.from(merged);
  }

  let nextClues = state.clues;
  if (line.grantClues && line.grantClues.length > 0) {
    const merged = new Set(state.clues);
    for (const clue of line.grantClues) merged.add(clue);
    nextClues = Array.from(merged);
  }

  // 同步角色表情、微动作、说话状态与相互注视
  const nextActors: Partial<Record<CharacterId, CharacterActorState>> = {};
  for (const [key, actor] of Object.entries(state.actors) as Array<
    [CharacterId, CharacterActorState | undefined]
  >) {
    if (!actor) continue;
    nextActors[key] = { ...actor, isTalking: false };
  }

  if (line.speaker !== 'narrator') {
    const speakerId = line.speaker;
    const existing =
      nextActors[speakerId] ??
      makeDefaultActor(speakerId, state.playerPos.x, state.playerPos.y, state.playerFacing);

    let lookAtPos: Vec2 | undefined = existing.lookAt;
    if (line.targetLookAt) {
      if (typeof line.targetLookAt === 'string') {
        const targetActor = nextActors[line.targetLookAt];
        if (targetActor) {
          lookAtPos = { x: targetActor.x, y: targetActor.y - 70 };
        }
      } else {
        lookAtPos = line.targetLookAt;
      }
    }

    nextActors[speakerId] = {
      ...existing,
      expression: line.expression ?? existing.expression,
      microAction: line.microAction ?? existing.microAction,
      actionStartedAt: Date.now(),
      actionDurationSec: line.microAction ? 3.2 : existing.actionDurationSec,
      lookAt: lookAtPos,
      isTalking: true,
      facing:
        lookAtPos && Math.abs(lookAtPos.x - existing.x) > 12
          ? lookAtPos.x >= existing.x
            ? 'right'
            : 'left'
          : existing.facing,
    };

    // 如果听者也在场，让听者微转向说话者
    if (typeof line.targetLookAt === 'string') {
      const listener = nextActors[line.targetLookAt];
      if (listener) {
        nextActors[line.targetLookAt] = {
          ...listener,
          lookAt: { x: existing.x, y: existing.y - 70 },
          facing: existing.x >= listener.x ? 'right' : 'left',
        };
      }
    }
  }

  return {
    ...(flagsChanged ? { flags: nextFlags } : {}),
    inventory: nextInventory,
    clues: nextClues,
    actors: nextActors,
  };
}

const initialSyncSave = saveManager.loadSync();
const initialLegacyInfo = saveManager.detectLegacySave();

export const useGameStore = create<GameState>((set, get) => ({
  screenMode: 'title',
  currentChapter: initialSyncSave?.currentChapter ?? 'ch01',
  currentScene: initialSyncSave?.currentScene ?? '1-1',
  previousScene: null,
  playerPos: initialSyncSave?.playerPos ?? { x: 640, y: 720 },
  playerFacing: initialSyncSave?.playerFacing ?? 'right',
  unlockedChapters: initialSyncSave?.unlockedChapters ?? ['ch01'],
  visitedScenes: initialSyncSave?.visitedScenes ?? ['1-1'],
  playTimeSec: initialSyncSave?.playTimeSec ?? 0,

  flags: initialSyncSave?.flags ?? {},
  puzzles: initialSyncSave?.puzzles ?? {},
  activePuzzleId: null,
  inventory: initialSyncSave?.inventory ?? [],
  usedItems: initialSyncSave?.usedItems ?? [],
  selectedItemId: null,
  inspectingItemId: null,

  clues: initialSyncSave?.clues ?? [],
  sketches: initialSyncSave?.sketches ?? [],
  revealedHintTiers: {},

  dialogueQueue: [],
  dialogueIndex: 0,

  actors: {
    hilda: makeDefaultActor('hilda', 640, 720, 'right', 'curious', 'idle_breathe'),
    twig: makeDefaultActor('twig', 560, 735, 'right', 'happy', 'twig_wag'),
  },

  activePanel: 'none',
  journalTab: 'clues',
  hotspotPulseUntil: 0,
  focusInspectMode: false,
  toast: null,

  settings: initialSyncSave?.settings ?? { ...DEFAULT_SETTINGS },
  audioMoodOverride: null,
  hasSavedGame: initialSyncSave !== null,
  legacySave: initialLegacyInfo,
  isHydrated: false,

  /* ---------------- 持久化 ---------------- */
  hydrateFromStorage: async () => {
    const loaded = await saveManager.load();
    const legacy = saveManager.detectLegacySave();
    if (loaded) {
      set({
        currentChapter: loaded.currentChapter,
        currentScene: loaded.currentScene,
        playerPos: loaded.playerPos,
        playerFacing: loaded.playerFacing,
        unlockedChapters: loaded.unlockedChapters,
        visitedScenes: loaded.visitedScenes,
        playTimeSec: loaded.playTimeSec,
        flags: loaded.flags,
        puzzles: loaded.puzzles,
        inventory: loaded.inventory,
        usedItems: loaded.usedItems,
        clues: loaded.clues,
        sketches: loaded.sketches,
        settings: loaded.settings,
        hasSavedGame: true,
        legacySave: legacy,
        isHydrated: true,
      });
    } else {
      set({
        hasSavedGame: false,
        legacySave: legacy,
        isHydrated: true,
      });
    }
  },

  persistSave: async () => {
    const snapshot = buildSaveSnapshot(get());
    await saveManager.save(snapshot);
    set({ hasSavedGame: true });
  },

  exportSaveJson: () => {
    return saveManager.exportJson(buildSaveSnapshot(get()));
  },

  importSaveJson: (jsonText) => {
    const res = saveManager.importJson(jsonText);
    if (!res.ok) return { ok: false, error: res.error };
    const loaded = res.data;
    set({
      screenMode: 'playing',
      currentChapter: loaded.currentChapter,
      currentScene: loaded.currentScene,
      playerPos: loaded.playerPos,
      playerFacing: loaded.playerFacing,
      unlockedChapters: loaded.unlockedChapters,
      visitedScenes: loaded.visitedScenes,
      playTimeSec: loaded.playTimeSec,
      flags: loaded.flags,
      puzzles: loaded.puzzles,
      inventory: loaded.inventory,
      usedItems: loaded.usedItems,
      clues: loaded.clues,
      sketches: loaded.sketches,
      settings: loaded.settings,
      activePuzzleId: null,
      activePanel: 'none',
      dialogueQueue: [],
      dialogueIndex: 0,
      hasSavedGame: true,
    });
    void saveManager.save(loaded);
    get().showToast('存档已导入并恢复归途进度', 'bookmark');
    return { ok: true };
  },

  resetSave: async () => {
    await saveManager.clear();
    const fresh = createDefaultSaveData({ settings: get().settings });
    set({
      screenMode: 'title',
      currentChapter: fresh.currentChapter,
      currentScene: fresh.currentScene,
      previousScene: null,
      playerPos: fresh.playerPos,
      playerFacing: fresh.playerFacing,
      unlockedChapters: fresh.unlockedChapters,
      visitedScenes: fresh.visitedScenes,
      playTimeSec: 0,
      flags: {},
      puzzles: {},
      activePuzzleId: null,
      inventory: [],
      usedItems: [],
      selectedItemId: null,
      inspectingItemId: null,
      clues: [],
      sketches: [],
      revealedHintTiers: {},
      dialogueQueue: [],
      dialogueIndex: 0,
      activePanel: 'none',
      hasSavedGame: false,
    });
  },

  /* ---------------- 流程与场景切换 ---------------- */
  setScreenMode: (mode) => set({ screenMode: mode }),

  startNewGame: () => {
    const settings = get().settings;
    const unlocked = get().unlockedChapters;
    set({
      screenMode: 'playing',
      currentChapter: 'ch01',
      currentScene: '1-1',
      previousScene: null,
      playerPos: { x: 640, y: 720 },
      playerFacing: 'right',
      unlockedChapters: unlocked.length > 1 ? unlocked : ['ch01'],
      visitedScenes: ['1-1'],
      playTimeSec: 0,
      flags: {},
      puzzles: {},
      activePuzzleId: null,
      inventory: [],
      usedItems: [],
      selectedItemId: null,
      inspectingItemId: null,
      clues: [],
      sketches: [],
      revealedHintTiers: {},
      dialogueQueue: [],
      dialogueIndex: 0,
      activePanel: 'none',
      audioMoodOverride: null,
      settings,
    });
    scheduleAutoSave(get);
  },

  continueGame: async () => {
    const loaded = await saveManager.load();
    if (!loaded) {
      get().startNewGame();
      return false;
    }
    set({
      screenMode: 'playing',
      currentChapter: loaded.currentChapter,
      currentScene: loaded.currentScene,
      playerPos: loaded.playerPos,
      playerFacing: loaded.playerFacing,
      unlockedChapters: loaded.unlockedChapters,
      visitedScenes: loaded.visitedScenes,
      playTimeSec: loaded.playTimeSec,
      flags: loaded.flags,
      puzzles: loaded.puzzles,
      inventory: loaded.inventory,
      usedItems: loaded.usedItems,
      clues: loaded.clues,
      sketches: loaded.sketches,
      settings: loaded.settings,
      activePuzzleId: null,
      activePanel: 'none',
      dialogueQueue: [],
      dialogueIndex: 0,
      hasSavedGame: true,
    });
    return true;
  },

  jumpToChapter: (chapterId, entryScene, spawn) => {
    const targetScene = entryScene ?? CHAPTER_DEFAULT_ENTRY[chapterId];
    const targetPos = spawn ?? { x: 520, y: 720 };
    set((state) => {
      const unlockedSet = new Set(state.unlockedChapters);
      unlockedSet.add(chapterId);
      const visitedSet = new Set(state.visitedScenes);
      visitedSet.add(targetScene);
      return {
        screenMode: 'playing',
        previousScene: state.currentScene,
        currentChapter: chapterId,
        currentScene: targetScene,
        playerPos: targetPos,
        playerFacing: 'right',
        unlockedChapters: CHAPTER_IDS.filter((ch) => unlockedSet.has(ch)),
        visitedScenes: Array.from(visitedSet),
        activePuzzleId: null,
        activePanel: 'none',
        dialogueQueue: [],
        dialogueIndex: 0,
        selectedItemId: null,
      };
    });
    scheduleAutoSave(get);
  },

  enterScene: (sceneId, spawn, facing) => {
    const chapterId = getChapterForScene(sceneId);
    set((state) => {
      const visitedSet = new Set(state.visitedScenes);
      visitedSet.add(sceneId);
      const unlockedSet = new Set(state.unlockedChapters);
      unlockedSet.add(chapterId);
      const nextPos = spawn ?? state.playerPos;
      const nextFacing = facing ?? state.playerFacing;

      const nextActors = { ...state.actors };
      if (nextActors.hilda) {
        nextActors.hilda = {
          ...nextActors.hilda,
          x: nextPos.x,
          y: nextPos.y,
          facing: nextFacing,
          isWalking: false,
        };
      }

      return {
        previousScene: state.currentScene,
        currentChapter: chapterId,
        currentScene: sceneId,
        playerPos: nextPos,
        playerFacing: nextFacing,
        visitedScenes: Array.from(visitedSet),
        unlockedChapters: CHAPTER_IDS.filter((ch) => unlockedSet.has(ch)),
        activePuzzleId: null,
        activePanel: 'none',
        actors: nextActors,
      };
    });
    scheduleAutoSave(get);
  },

  setPlayerPosition: (pos, facing) => {
    set((state) => {
      const nextFacing = facing ?? state.playerFacing;
      const hilda = state.actors.hilda;
      return {
        playerPos: pos,
        playerFacing: nextFacing,
        actors: hilda
          ? {
              ...state.actors,
              hilda: {
                ...hilda,
                x: pos.x,
                y: pos.y,
                facing: nextFacing,
              },
            }
          : state.actors,
      };
    });
  },

  unlockChapter: (chapterId) => {
    set((state) => {
      if (state.unlockedChapters.includes(chapterId)) return state;
      const unlockedSet = new Set(state.unlockedChapters);
      unlockedSet.add(chapterId);
      return {
        unlockedChapters: CHAPTER_IDS.filter((ch) => unlockedSet.has(ch)),
      };
    });
    scheduleAutoSave(get);
  },

  unlockAllChaptersMemorial: () => {
    set({
      unlockedChapters: [...CHAPTER_IDS],
    });
    get().showToast('已凭旧版纪念存档解锁全 6 章箱庭漫游！', 'sparkle');
    scheduleAutoSave(get);
  },

  tickPlayTime: (deltaSec) => {
    if (deltaSec <= 0 || !Number.isFinite(deltaSec)) return;
    set((state) => ({ playTimeSec: state.playTimeSec + deltaSec }));
  },

  /* ---------------- 跨场景标记 ---------------- */
  setFlag: (key, value = true) => {
    set((state) => {
      if (state.flags[key] === value) return state;
      return { flags: { ...state.flags, [key]: value } };
    });
    scheduleAutoSave(get);
  },

  setFlags: (entries) => {
    set((state) => ({
      flags: { ...state.flags, ...entries },
    }));
    scheduleAutoSave(get);
  },

  hasFlag: (key) => Boolean(get().flags[key]),

  /* ---------------- 27 个微缩机关 ---------------- */
  openPuzzle: (puzzleId) => {
    set((state) => {
      const prev = state.puzzles[puzzleId];
      const nextRecord: PuzzleStateRecord = prev
        ? { ...prev, status: prev.status === 'solved' ? 'solved' : 'in_progress' }
        : { status: 'in_progress', attempts: 0 };
      return {
        activePuzzleId: puzzleId,
        activePanel: 'none',
        puzzles: { ...state.puzzles, [puzzleId]: nextRecord },
        audioMoodOverride: 'puzzle',
      };
    });
  },

  closePuzzle: () => {
    set({ activePuzzleId: null, audioMoodOverride: null });
  },

  updatePuzzleProgress: (puzzleId, progressData) => {
    set((state) => {
      const prev = state.puzzles[puzzleId] ?? { status: 'in_progress', attempts: 0 };
      return {
        puzzles: {
          ...state.puzzles,
          [puzzleId]: {
            ...prev,
            attempts: prev.attempts + 1,
            progressData: { ...(prev.progressData ?? {}), ...progressData },
          },
        },
      };
    });
    scheduleAutoSave(get);
  },

  solvePuzzle: (puzzleId, payload) => {
    set((state) => {
      const prev = state.puzzles[puzzleId] ?? { status: 'in_progress', attempts: 0 };
      const nextFlags = {
        ...state.flags,
        [`puzzle_${puzzleId}_solved`]: true,
      };
      if (payload?.rewardFlags) {
        for (const f of payload.rewardFlags) nextFlags[f] = true;
      }

      const nextInventory = new Set(state.inventory);
      if (payload?.rewardItems) {
        for (const item of payload.rewardItems) nextInventory.add(item);
      }

      const nextClues = new Set(state.clues);
      if (payload?.rewardClues) {
        for (const clue of payload.rewardClues) nextClues.add(clue);
      }

      return {
        puzzles: {
          ...state.puzzles,
          [puzzleId]: {
            ...prev,
            status: 'solved',
            progressData: payload?.progressData ?? prev.progressData,
            solvedAt: Date.now(),
          },
        },
        flags: nextFlags,
        inventory: Array.from(nextInventory),
        clues: Array.from(nextClues),
        activePuzzleId: null,
        audioMoodOverride: null,
      };
    });

    if (payload?.dialogue && payload.dialogue.length > 0) {
      get().startDialogue(payload.dialogue);
    }
    scheduleAutoSave(get);
  },

  isPuzzleSolved: (puzzleId) => get().puzzles[puzzleId]?.status === 'solved',

  /* ---------------- 背包、组合与 360° 检视 ---------------- */
  addItem: (itemId) => {
    set((state) => {
      if (state.inventory.includes(itemId)) return state;
      return { inventory: [...state.inventory, itemId] };
    });
    scheduleAutoSave(get);
  },

  removeItem: (itemId, markUsed = true) => {
    set((state) => {
      const nextInv = state.inventory.filter((id) => id !== itemId);
      const nextUsed =
        markUsed && !state.usedItems.includes(itemId)
          ? [...state.usedItems, itemId]
          : state.usedItems;
      return {
        inventory: nextInv,
        usedItems: nextUsed,
        selectedItemId: state.selectedItemId === itemId ? null : state.selectedItemId,
      };
    });
    scheduleAutoSave(get);
  },

  hasItem: (itemId) => get().inventory.includes(itemId),

  selectItem: (itemId) => {
    set((state) => ({
      selectedItemId: state.selectedItemId === itemId ? null : itemId,
    }));
  },

  openItemInspect: (itemId) => {
    set({
      inspectingItemId: itemId,
      activePanel: itemId ? 'inventory_inspect' : 'none',
    });
  },

  combineItems: (a, b) => {
    const state = get();
    if (!state.inventory.includes(a) || !state.inventory.includes(b)) {
      return { ok: false, message: '背包中缺少所需组合材料。' };
    }
    const recipe = findRecipe(a, b);
    if (!recipe) {
      return { ok: false, message: '这两件物品暂时无法直接组合，或许再看看手账线索？' };
    }
    if (recipe.requiredFlag && !state.flags[recipe.requiredFlag]) {
      return { ok: false, message: '似乎还缺少正确的制作图解或步骤。' };
    }

    set((prev) => {
      let nextInv = [...prev.inventory];
      let nextUsed = [...prev.usedItems];
      if (recipe.consumeIngredients) {
        nextInv = nextInv.filter((id) => id !== a && id !== b);
        for (const used of [a, b]) {
          if (!nextUsed.includes(used)) nextUsed.push(used);
        }
      }
      if (!nextInv.includes(recipe.result)) {
        nextInv.push(recipe.result);
      }

      const nextFlags = { ...prev.flags };
      if (recipe.setFlags) {
        for (const f of recipe.setFlags) nextFlags[f] = true;
      }

      return {
        inventory: nextInv,
        usedItems: nextUsed,
        selectedItemId: recipe.result,
        flags: nextFlags,
      };
    });

    get().showToast(`已合成：${recipe.title}`, 'craft');
    if (recipe.dialogue && recipe.dialogue.length > 0) {
      get().startDialogue(recipe.dialogue);
    }
    scheduleAutoSave(get);
    return { ok: true, recipe, message: recipe.description };
  },

  /* ---------------- 手账线索、图鉴与 3 级涂鸦提示 ---------------- */
  unlockClue: (clueId) => {
    set((state) => {
      if (state.clues.includes(clueId)) return state;
      return { clues: [...state.clues, clueId] };
    });
    scheduleAutoSave(get);
  },

  unlockSketch: (sketchId) => {
    set((state) => {
      if (state.sketches.includes(sketchId)) return state;
      return { sketches: [...state.sketches, sketchId] };
    });
    get().showToast('手账收录了一幅新的风物素描！', 'sketch');
    scheduleAutoSave(get);
  },

  revealHintTier: (hintId, tier) => {
    set((state) => {
      const current = state.revealedHintTiers[hintId] ?? 0;
      if (tier <= current) return state;
      return {
        revealedHintTiers: {
          ...state.revealedHintTiers,
          [hintId]: tier,
        },
      };
    });
  },

  /* ---------------- 对话队列 ---------------- */
  startDialogue: (lines) => {
    if (!lines || lines.length === 0) return;
    set((state) => {
      const effects = applyDialogueLineEffects(state, lines[0]);
      return {
        ...effects,
        dialogueQueue: lines,
        dialogueIndex: 0,
      };
    });
  },

  advanceDialogue: () => {
    const state = get();
    if (state.dialogueQueue.length === 0) return;
    const current = state.dialogueQueue[state.dialogueIndex];
    // 若当前行有选项分支，等待玩家点击选项
    if (current?.choices && current.choices.length > 0) return;

    const nextIdx = state.dialogueIndex + 1;
    if (nextIdx >= state.dialogueQueue.length) {
      get().closeDialogue();
      return;
    }

    set((prev) => {
      const effects = applyDialogueLineEffects(prev, prev.dialogueQueue[nextIdx]);
      return {
        ...effects,
        dialogueIndex: nextIdx,
      };
    });
  },

  selectDialogueChoice: (choice) => {
    const state = get();
    if (choice.setFlags) {
      const patch: Record<string, boolean> = {};
      for (const f of choice.setFlags) patch[f] = true;
      get().setFlags(patch);
    }
    if (choice.grantItems) {
      for (const item of choice.grantItems) get().addItem(item);
    }
    if (choice.grantClues) {
      for (const clue of choice.grantClues) get().unlockClue(clue);
    }
    if (choice.expression || choice.microAction) {
      get().triggerMicroAction('hilda', choice.microAction ?? 'idle_breathe', {
        expression: choice.expression ?? 'curious',
        durationSec: 2.5,
      });
    }

    if (choice.nextLines && choice.nextLines.length > 0) {
      const remaining = state.dialogueQueue.slice(state.dialogueIndex + 1);
      const merged = [...choice.nextLines, ...remaining];
      set((prev) => ({
        ...applyDialogueLineEffects(prev, merged[0]),
        dialogueQueue: merged,
        dialogueIndex: 0,
      }));
    } else if (choice.triggerPuzzle) {
      get().closeDialogue();
      get().openPuzzle(choice.triggerPuzzle);
    } else {
      const nextIdx = state.dialogueIndex + 1;
      if (nextIdx >= state.dialogueQueue.length) {
        get().closeDialogue();
      } else {
        set((prev) => ({
          ...applyDialogueLineEffects(prev, prev.dialogueQueue[nextIdx]),
          dialogueIndex: nextIdx,
        }));
      }
    }
  },

  closeDialogue: () => {
    set((state) => {
      const nextActors: Partial<Record<CharacterId, CharacterActorState>> = {};
      for (const [k, actor] of Object.entries(state.actors) as Array<
        [CharacterId, CharacterActorState | undefined]
      >) {
        if (!actor) continue;
        nextActors[k] = { ...actor, isTalking: false };
      }
      return {
        dialogueQueue: [],
        dialogueIndex: 0,
        actors: nextActors,
      };
    });
  },

  /* ---------------- 角色实时表现与环境微互动 ---------------- */
  syncSceneActors: (placements, hildaSpawn, hildaFacing) => {
    set((state) => {
      const flags = state.flags;
      const nextActors: Partial<Record<CharacterId, CharacterActorState>> = {};

      const hPos = hildaSpawn ?? state.playerPos;
      const hFacing = hildaFacing ?? state.playerFacing;
      nextActors.hilda = makeDefaultActor(
        'hilda',
        hPos.x,
        hPos.y,
        hFacing,
        state.actors.hilda?.expression ?? 'curious',
        'idle_breathe',
      );

      for (const p of placements) {
        if (p.visibleWhenFlag && !flags[p.visibleWhenFlag]) continue;
        if (p.hiddenWhenFlag && flags[p.hiddenWhenFlag]) continue;
        nextActors[p.characterId] = makeDefaultActor(
          p.characterId,
          p.x,
          p.y,
          p.facing,
          p.defaultExpression ?? 'neutral',
          p.defaultMicroAction ?? 'idle_breathe',
        );
      }

      return { actors: nextActors };
    });
  },

  setCharacterExpression: (characterId, expression, durationSec = 4) => {
    set((state) => {
      const existing = state.actors[characterId];
      if (!existing) return state;
      return {
        actors: {
          ...state.actors,
          [characterId]: {
            ...existing,
            expression,
            actionStartedAt: Date.now(),
            actionDurationSec: durationSec,
          },
        },
      };
    });
  },

  triggerMicroAction: (characterId, microAction, options) => {
    set((state) => {
      const existing = state.actors[characterId];
      if (!existing) return state;
      const now = Date.now();
      const durationSec = options?.durationSec ?? 3.2;
      return {
        actors: {
          ...state.actors,
          [characterId]: {
            ...existing,
            microAction,
            expression: options?.expression ?? existing.expression,
            facing: options?.facing ?? existing.facing,
            lookAt: options?.lookAt ?? existing.lookAt,
            actionStartedAt: now,
            actionDurationSec: durationSec,
            bubbleIcon: options?.bubbleIcon ?? existing.bubbleIcon,
            bubbleText: options?.bubbleText ?? existing.bubbleText,
            bubbleUntil:
              options?.bubbleIcon || options?.bubbleText
                ? now + Math.max(1800, durationSec * 1000)
                : existing.bubbleUntil,
          },
        },
      };
    });
  },

  setCharacterBubble: (characterId, bubbleIcon, bubbleText, durationSec = 2.8) => {
    set((state) => {
      const existing = state.actors[characterId];
      if (!existing) return state;
      const now = Date.now();
      return {
        actors: {
          ...state.actors,
          [characterId]: {
            ...existing,
            bubbleIcon,
            bubbleText,
            bubbleUntil: bubbleIcon || bubbleText ? now + durationSec * 1000 : undefined,
          },
        },
      };
    });
  },

  updateCharacterTransform: (characterId, patch) => {
    set((state) => {
      const existing = state.actors[characterId];
      if (!existing) return state;
      return {
        actors: {
          ...state.actors,
          [characterId]: {
            ...existing,
            ...patch,
          },
        },
      };
    });
  },

  clearExpiredBubbles: (nowMs = Date.now()) => {
    set((state) => {
      let changed = false;
      const nextActors = { ...state.actors };
      for (const [k, actor] of Object.entries(state.actors) as Array<
        [CharacterId, CharacterActorState | undefined]
      >) {
        if (!actor) continue;
        if (actor.bubbleUntil && nowMs >= actor.bubbleUntil) {
          nextActors[k] = {
            ...actor,
            bubbleIcon: undefined,
            bubbleText: undefined,
            bubbleUntil: undefined,
          };
          changed = true;
        }
      }
      return changed ? { actors: nextActors } : state;
    });
  },

  /* ---------------- UI 面板与辅助 ---------------- */
  setActivePanel: (panel) => {
    set((state) => ({
      activePanel: state.activePanel === panel ? 'none' : panel,
      inspectingItemId: panel === 'inventory_inspect' ? state.inspectingItemId : null,
    }));
  },

  setJournalTab: (tab) => set({ journalTab: tab, activePanel: 'journal' }),

  pulseHotspots: (durationMs = 2600) => {
    set({ hotspotPulseUntil: Date.now() + durationMs });
  },

  toggleFocusInspect: () => {
    set((state) => ({ focusInspectMode: !state.focusInspectMode }));
  },

  showToast: (text, icon) => {
    toastSeq += 1;
    set({ toast: { id: toastSeq, text, icon } });
  },

  clearToast: () => set({ toast: null }),

  /* ---------------- 音频与设置 ---------------- */
  updateSettings: (patch) => {
    set((state) => ({
      settings: { ...state.settings, ...patch },
    }));
    scheduleAutoSave(get);
  },

  toggleMute: () => {
    set((state) => ({
      settings: { ...state.settings, muted: !state.settings.muted },
    }));
    scheduleAutoSave(get);
  },

  setAudioMoodOverride: (mood) => set({ audioMoodOverride: mood }),
}));
