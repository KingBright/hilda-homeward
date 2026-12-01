import {
  CHAPTER_IDS,
  isChapterId,
  isItemId,
  isPuzzleId,
  isSceneId,
  type ChapterId,
  type Facing,
  type GameSettings,
  type ItemId,
  type LegacySaveInfo,
  type PuzzleId,
  type PuzzleStateRecord,
  type SaveGameDataV5,
  type SceneId,
} from '../../state/types';

export const SAVE_SCHEMA_ID = 'hilda-homeward-v5' as const;
export const SAVE_LOCAL_KEY = 'hilda-homeward-v5:slot-main';
export const SAVE_IDB_DB = 'hilda-homeward-v5-db';
export const SAVE_IDB_STORE = 'saves';
export const SAVE_IDB_KEY = 'slot-main';

export const LEGACY_V3_KEYS = [
  'hilda-echoes-homeward-v3',
  'hilda-homeward-v3',
  'hilda-homeward-v4',
  'hilda_homeward_save_v3',
] as const;

export const DEFAULT_SETTINGS: GameSettings = {
  muted: false,
  masterVolume: 0.78,
  musicVolume: 0.65,
  sfxVolume: 0.85,
  reducedMotion: false,
  textSpeed: 'normal',
  showHotspotHint: false,
};

export function createDefaultSaveData(
  overrides?: Partial<SaveGameDataV5>,
): SaveGameDataV5 {
  const base: SaveGameDataV5 = {
    version: 5,
    schema: SAVE_SCHEMA_ID,
    savedAt: Date.now(),
    playTimeSec: 0,
    currentChapter: 'ch01',
    currentScene: '1-1',
    playerPos: { x: 640, y: 720 },
    playerFacing: 'right',
    unlockedChapters: ['ch01'],
    visitedScenes: ['1-1'],
    flags: {},
    inventory: [],
    usedItems: [],
    clues: [],
    sketches: [],
    puzzles: {},
    settings: { ...DEFAULT_SETTINGS },
  };
  return {
    ...base,
    ...overrides,
    settings: {
      ...DEFAULT_SETTINGS,
      ...(overrides?.settings ?? {}),
    },
  };
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

/**
 * 严格校验并清洗存档结构，防止损坏 JSON 或跨版本残缺字段导致崩溃。
 */
export function validateAndSanitizeSave(raw: unknown): SaveGameDataV5 | null {
  if (!isPlainRecord(raw)) return null;
  if (raw.version !== 5 && raw.schema !== SAVE_SCHEMA_ID) {
    return null;
  }

  const currentChapter: ChapterId = isChapterId(raw.currentChapter)
    ? raw.currentChapter
    : 'ch01';
  const currentScene: SceneId = isSceneId(raw.currentScene) ? raw.currentScene : '1-1';

  const rawPos = isPlainRecord(raw.playerPos) ? raw.playerPos : {};
  const px = typeof rawPos.x === 'number' && Number.isFinite(rawPos.x) ? rawPos.x : 640;
  const py = typeof rawPos.y === 'number' && Number.isFinite(rawPos.y) ? rawPos.y : 720;

  const playerFacing: Facing = raw.playerFacing === 'left' ? 'left' : 'right';

  const unlockedSet = new Set<ChapterId>(['ch01', currentChapter]);
  if (Array.isArray(raw.unlockedChapters)) {
    for (const ch of raw.unlockedChapters) {
      if (isChapterId(ch)) unlockedSet.add(ch);
    }
  }
  const unlockedChapters = CHAPTER_IDS.filter((ch) => unlockedSet.has(ch));

  const visitedSet = new Set<SceneId>([currentScene]);
  if (Array.isArray(raw.visitedScenes)) {
    for (const sc of raw.visitedScenes) {
      if (isSceneId(sc)) visitedSet.add(sc);
    }
  }

  const flags: Record<string, boolean> = {};
  if (isPlainRecord(raw.flags)) {
    for (const [k, v] of Object.entries(raw.flags)) {
      if (typeof v === 'boolean') flags[k] = v;
    }
  }

  const inventorySet = new Set<ItemId>();
  if (Array.isArray(raw.inventory)) {
    for (const item of raw.inventory) {
      if (isItemId(item)) inventorySet.add(item);
    }
  }

  const usedSet = new Set<ItemId>();
  if (Array.isArray(raw.usedItems)) {
    for (const item of raw.usedItems) {
      if (isItemId(item)) usedSet.add(item);
    }
  }

  const clues = Array.isArray(raw.clues)
    ? Array.from(new Set(raw.clues.filter((c): c is string => typeof c === 'string')))
    : [];

  const sketches = Array.isArray(raw.sketches)
    ? Array.from(new Set(raw.sketches.filter((s): s is string => typeof s === 'string')))
    : [];

  const puzzles: Partial<Record<PuzzleId, PuzzleStateRecord>> = {};
  if (isPlainRecord(raw.puzzles)) {
    for (const [k, v] of Object.entries(raw.puzzles)) {
      if (!isPuzzleId(k) || !isPlainRecord(v)) continue;
      const status =
        v.status === 'locked' ||
        v.status === 'available' ||
        v.status === 'in_progress' ||
        v.status === 'solved'
          ? v.status
          : 'available';
      puzzles[k] = {
        status,
        attempts: typeof v.attempts === 'number' && Number.isFinite(v.attempts) ? v.attempts : 0,
        progressData: isPlainRecord(v.progressData) ? v.progressData : undefined,
        solvedAt: typeof v.solvedAt === 'number' ? v.solvedAt : undefined,
      };
    }
  }

  const rawSettings = isPlainRecord(raw.settings) ? raw.settings : {};
  const clamp01 = (val: unknown, fallback: number): number =>
    typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.min(1, val)) : fallback;

  const settings: GameSettings = {
    muted: typeof rawSettings.muted === 'boolean' ? rawSettings.muted : DEFAULT_SETTINGS.muted,
    masterVolume: clamp01(rawSettings.masterVolume, DEFAULT_SETTINGS.masterVolume),
    musicVolume: clamp01(rawSettings.musicVolume, DEFAULT_SETTINGS.musicVolume),
    sfxVolume: clamp01(rawSettings.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
    reducedMotion:
      typeof rawSettings.reducedMotion === 'boolean'
        ? rawSettings.reducedMotion
        : DEFAULT_SETTINGS.reducedMotion,
    textSpeed:
      rawSettings.textSpeed === 'fast' || rawSettings.textSpeed === 'instant'
        ? rawSettings.textSpeed
        : 'normal',
    showHotspotHint:
      typeof rawSettings.showHotspotHint === 'boolean'
        ? rawSettings.showHotspotHint
        : DEFAULT_SETTINGS.showHotspotHint,
  };

  return {
    version: 5,
    schema: SAVE_SCHEMA_ID,
    savedAt: typeof raw.savedAt === 'number' && Number.isFinite(raw.savedAt) ? raw.savedAt : Date.now(),
    playTimeSec:
      typeof raw.playTimeSec === 'number' && Number.isFinite(raw.playTimeSec) && raw.playTimeSec >= 0
        ? raw.playTimeSec
        : 0,
    currentChapter,
    currentScene,
    playerPos: { x: px, y: py },
    playerFacing,
    unlockedChapters,
    visitedScenes: Array.from(visitedSet),
    flags,
    inventory: Array.from(inventorySet),
    usedItems: Array.from(usedSet),
    clues,
    sketches,
    puzzles,
    settings,
  };
}

function hasLocalStorage(): boolean {
  try {
    return typeof globalThis.localStorage !== 'undefined' && globalThis.localStorage !== null;
  } catch {
    return false;
  }
}

function hasIndexedDB(): boolean {
  try {
    return typeof globalThis.indexedDB !== 'undefined' && globalThis.indexedDB !== null;
  } catch {
    return false;
  }
}

function openSaveDb(): Promise<IDBDatabase | null> {
  if (!hasIndexedDB()) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = globalThis.indexedDB.open(SAVE_IDB_DB, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(SAVE_IDB_STORE)) {
          db.createObjectStore(SAVE_IDB_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeToIndexedDB(data: SaveGameDataV5): Promise<boolean> {
  const db = await openSaveDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SAVE_IDB_STORE, 'readwrite');
      const store = tx.objectStore(SAVE_IDB_STORE);
      store.put(data, SAVE_IDB_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

async function readFromIndexedDB(): Promise<SaveGameDataV5 | null> {
  const db = await openSaveDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SAVE_IDB_STORE, 'readonly');
      const store = tx.objectStore(SAVE_IDB_STORE);
      const req = store.get(SAVE_IDB_KEY);
      req.onsuccess = () => {
        db.close();
        resolve(validateAndSanitizeSave(req.result));
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function deleteFromIndexedDB(): Promise<void> {
  const db = await openSaveDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(SAVE_IDB_STORE, 'readwrite');
      tx.objectStore(SAVE_IDB_STORE).delete(SAVE_IDB_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export class SaveManager {
  /**
   * IndexedDB + LocalStorage 双写保存。
   */
  async save(data: SaveGameDataV5): Promise<{ localOk: boolean; idbOk: boolean }> {
    const sanitized = validateAndSanitizeSave({
      ...data,
      version: 5,
      schema: SAVE_SCHEMA_ID,
      savedAt: Date.now(),
    });
    if (!sanitized) {
      return { localOk: false, idbOk: false };
    }

    let localOk = false;
    if (hasLocalStorage()) {
      try {
        globalThis.localStorage.setItem(SAVE_LOCAL_KEY, JSON.stringify(sanitized));
        localOk = true;
      } catch {
        localOk = false;
      }
    }

    const idbOk = await writeToIndexedDB(sanitized);
    return { localOk, idbOk };
  }

  /**
   * 同时读取 IndexedDB 与 LocalStorage，自动选取时间戳更新且校验合法的存档。
   */
  async load(): Promise<SaveGameDataV5 | null> {
    let localSave: SaveGameDataV5 | null = null;
    if (hasLocalStorage()) {
      try {
        const raw = globalThis.localStorage.getItem(SAVE_LOCAL_KEY);
        if (raw) {
          localSave = validateAndSanitizeSave(JSON.parse(raw));
        }
      } catch {
        localSave = null;
      }
    }

    const idbSave = await readFromIndexedDB();

    if (localSave && idbSave) {
      return idbSave.savedAt >= localSave.savedAt ? idbSave : localSave;
    }
    return idbSave ?? localSave;
  }

  /**
   * 同步快速读取 LocalStorage（适合初始化首帧判断是否有续玩存档）。
   */
  loadSync(): SaveGameDataV5 | null {
    if (!hasLocalStorage()) return null;
    try {
      const raw = globalThis.localStorage.getItem(SAVE_LOCAL_KEY);
      if (!raw) return null;
      return validateAndSanitizeSave(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  async clear(): Promise<void> {
    if (hasLocalStorage()) {
      try {
        globalThis.localStorage.removeItem(SAVE_LOCAL_KEY);
      } catch {
        // ignore storage quota / privacy errors
      }
    }
    await deleteFromIndexedDB();
  }

  /**
   * 导出可读且带版本戳的 JSON 字符串。
   */
  exportJson(data: SaveGameDataV5): string {
    const sanitized = validateAndSanitizeSave(data) ?? createDefaultSaveData();
    return JSON.stringify(sanitized, null, 2);
  }

  /**
   * 解析并校验外部导入的 JSON 存档字符串。
   */
  importJson(jsonText: string): { ok: true; data: SaveGameDataV5 } | { ok: false; error: string } {
    try {
      const parsed: unknown = JSON.parse(jsonText);
      const sanitized = validateAndSanitizeSave(parsed);
      if (!sanitized) {
        return {
          ok: false,
          error: '存档格式无效：仅支持 hilda-homeward-v5 协议存档文件。',
        };
      }
      return { ok: true, data: sanitized };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? `JSON 解析失败：${err.message}` : 'JSON 解析失败。',
      };
    }
  }

  /**
   * 检测旧版 V3/V4 纪念存档（如 hilda-echoes-homeward-v3），
   * 用于标题页展示温和提示并开放「全章节箱庭纪念解锁」选项。
   */
  detectLegacySave(): LegacySaveInfo {
    if (!hasLocalStorage()) return { detected: false };
    for (const key of LEGACY_V3_KEYS) {
      try {
        const raw = globalThis.localStorage.getItem(key);
        if (!raw) continue;
        let savedAt: number | undefined;
        try {
          const parsed: unknown = JSON.parse(raw);
          if (isPlainRecord(parsed) && typeof parsed.savedAt === 'number') {
            savedAt = parsed.savedAt;
          }
        } catch {
          // legacy save may be plain string or non-JSON
        }
        return {
          detected: true,
          sourceKey: key,
          savedAt,
          summary: '检测到旧版特洛尔堡归途纪念存档，可直接解锁全部 6 大章箱庭漫游！',
        };
      } catch {
        continue;
      }
    }
    return { detected: false };
  }
}

export const saveManager = new SaveManager();
