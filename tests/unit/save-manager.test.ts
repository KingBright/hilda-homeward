import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  LEGACY_V3_KEYS,
  SAVE_LOCAL_KEY,
  SAVE_SCHEMA_ID,
  SaveManager,
  createDefaultSaveData,
  validateAndSanitizeSave,
} from '../../src/engine/save/SaveManager';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();

  get length(): number {
    return this.map.size;
  }

  clear(): void {
    this.map.clear();
  }

  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }

  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }

  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
}

describe('SaveManager V5 存档序列化、清洗降级、导入导出与旧 V3 识别', () => {
  const originalLocalStorage = globalThis.localStorage;
  let storage: MemoryStorage;
  let manager: SaveManager;

  beforeEach(() => {
    storage = new MemoryStorage();
    Object.defineProperty(globalThis, 'localStorage', {
      value: storage,
      configurable: true,
      writable: true,
    });
    manager = new SaveManager();
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalLocalStorage,
      configurable: true,
      writable: true,
    });
  });

  it('V5 存档 save / load / loadSync / clear 正常往返', async () => {
    const sample = createDefaultSaveData({
      currentChapter: 'ch03',
      currentScene: '3-3',
      playerPos: { x: 812, y: 745 },
      playerFacing: 'left',
      playTimeSec: 1234,
      unlockedChapters: ['ch01', 'ch02', 'ch03'],
      visitedScenes: ['1-1', '1-2', '3-1', '3-3'],
      flags: { mk01_solved: true, central_pipes_connected: false },
      inventory: ['brass_lantern', 'copper_valve'],
      usedItems: ['paper_bird'],
      clues: ['clue_ch01_bird_cipher'],
      sketches: ['sketch_ch01_01'],
      puzzles: {
        mk01: { status: 'solved', attempts: 2, solvedAt: 1700000000000 },
      },
      settings: {
        ...DEFAULT_SETTINGS,
        muted: true,
        masterVolume: 0.5,
        textSpeed: 'fast',
      },
    });

    const saveRes = await manager.save(sample);
    expect(saveRes.localOk).toBe(true);

    const syncLoaded = manager.loadSync();
    expect(syncLoaded).not.toBeNull();
    expect(syncLoaded!.schema).toBe(SAVE_SCHEMA_ID);
    expect(syncLoaded!.currentChapter).toBe('ch03');
    expect(syncLoaded!.currentScene).toBe('3-3');
    expect(syncLoaded!.inventory).toEqual(['brass_lantern', 'copper_valve']);
    expect(syncLoaded!.puzzles.mk01?.status).toBe('solved');
    expect(syncLoaded!.settings.textSpeed).toBe('fast');

    const asyncLoaded = await manager.load();
    expect(asyncLoaded).not.toBeNull();
    expect(asyncLoaded!.currentScene).toBe('3-3');

    await manager.clear();
    expect(manager.loadSync()).toBeNull();
    expect(await manager.load()).toBeNull();
  });

  it('损坏 JSON 与脏字段安全降级清洗，不抛异常', async () => {
    // 1. localStorage 损坏 JSON 降级返回 null
    storage.setItem(SAVE_LOCAL_KEY, '{broken_json:::');
    expect(manager.loadSync()).toBeNull();
    expect(await manager.load()).toBeNull();

    // 2. importJson 对损坏 JSON / 错误 schema 返回 ok: false
    expect(manager.importJson('{not-json').ok).toBe(false);
    expect(manager.importJson(JSON.stringify({ version: 2, schema: 'old' })).ok).toBe(false);

    // 3. validateAndSanitizeSave 清洗非法枚举、NaN 坐标、越界音量与重复项
    const dirty = {
      version: 5,
      schema: SAVE_SCHEMA_ID,
      savedAt: Number.NaN,
      playTimeSec: -99,
      currentChapter: 'ch99',
      currentScene: '9-9',
      playerPos: { x: Number.POSITIVE_INFINITY, y: 'bad' },
      playerFacing: 'up',
      unlockedChapters: ['ch02', 'invalid_ch', 'ch02'],
      visitedScenes: ['1-2', 'bad-scene', '1-2'],
      flags: { good_flag: true, bad_flag: 'yes', num_flag: 1 },
      inventory: ['brass_lantern', 'nonexistent_item', 'brass_lantern'],
      usedItems: ['paper_bird', 'ghost_item'],
      clues: ['c1', 123, 'c1'],
      sketches: ['s1', null, 's1'],
      puzzles: {
        mk01: { status: 'bogus_status', attempts: Number.NaN },
        mk99: { status: 'solved', attempts: 1 },
      },
      settings: {
        muted: 'nope',
        masterVolume: 99,
        musicVolume: -5,
        sfxVolume: Number.NaN,
        textSpeed: 'ludicrous',
      },
    };

    const clean = validateAndSanitizeSave(dirty);
    expect(clean).not.toBeNull();
    expect(clean!.currentChapter).toBe('ch01');
    expect(clean!.currentScene).toBe('1-1');
    expect(clean!.playerPos).toEqual({ x: 640, y: 720 });
    expect(clean!.playerFacing).toBe('right');
    expect(clean!.playTimeSec).toBe(0);
    expect(clean!.unlockedChapters).toEqual(['ch01', 'ch02']);
    expect(clean!.visitedScenes).toEqual(['1-1', '1-2']);
    expect(clean!.flags).toEqual({ good_flag: true });
    expect(clean!.inventory).toEqual(['brass_lantern']);
    expect(clean!.usedItems).toEqual(['paper_bird']);
    expect(clean!.clues).toEqual(['c1']);
    expect(clean!.sketches).toEqual(['s1']);
    expect(clean!.puzzles.mk01?.status).toBe('available');
    expect(clean!.puzzles.mk01?.attempts).toBe(0);
    expect((clean!.puzzles as Record<string, unknown>).mk99).toBeUndefined();
    expect(clean!.settings.masterVolume).toBe(1);
    expect(clean!.settings.musicVolume).toBe(0);
    expect(clean!.settings.sfxVolume).toBe(DEFAULT_SETTINGS.sfxVolume);
    expect(clean!.settings.textSpeed).toBe('normal');
  });

  it('exportJson 与 importJson 往返一致', () => {
    const original = createDefaultSaveData({
      savedAt: 1730000000000,
      playTimeSec: 456,
      currentChapter: 'ch05',
      currentScene: '5-8',
      playerPos: { x: 777, y: 710 },
      playerFacing: 'right',
      unlockedChapters: ['ch01', 'ch02', 'ch03', 'ch04', 'ch05'],
      visitedScenes: ['1-1', '5-1', '5-8'],
      flags: { mk20_solved: true, mk21_solved: true },
      inventory: ['echo_fork', 'brass_lantern'],
      clues: ['clue_ch05_valve_order'],
      sketches: ['sketch_ch05_01'],
      puzzles: {
        mk20: { status: 'solved', attempts: 1, solvedAt: 1730000000000 },
      },
    });

    const json = manager.exportJson(original);
    const imported = manager.importJson(json);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(manager.exportJson(imported.data)).toBe(json);
      expect(imported.data.currentChapter).toBe(original.currentChapter);
      expect(imported.data.currentScene).toBe(original.currentScene);
      expect(imported.data.playerPos).toEqual(original.playerPos);
      expect(imported.data.playTimeSec).toBe(original.playTimeSec);
      expect(new Set(imported.data.visitedScenes)).toEqual(new Set(original.visitedScenes));
      expect(imported.data.flags).toEqual(original.flags);
      expect(imported.data.inventory).toEqual(original.inventory);
      expect(imported.data.puzzles.mk20?.status).toBe('solved');
      expect(imported.data.puzzles.mk20?.attempts).toBe(1);
    }
  });

  it('正确识别旧版 V3/V4 存档（含 JSON 与纯文本容错）', () => {
    expect(manager.detectLegacySave().detected).toBe(false);

    // JSON 格式 V3 存档
    const key = LEGACY_V3_KEYS[0];
    storage.setItem(key, JSON.stringify({ chapter: 3, savedAt: 1710000000000 }));
    const info = manager.detectLegacySave();
    expect(info.detected).toBe(true);
    expect(info.sourceKey).toBe(key);
    expect(info.savedAt).toBe(1710000000000);
    expect(info.summary).toContain('旧版');

    // 非 JSON 纯文本旧存档也能识别而不崩溃
    storage.clear();
    storage.setItem(LEGACY_V3_KEYS[1], 'legacy-raw-payload');
    const rawInfo = manager.detectLegacySave();
    expect(rawInfo.detected).toBe(true);
    expect(rawInfo.sourceKey).toBe(LEGACY_V3_KEYS[1]);
    expect(rawInfo.savedAt).toBeUndefined();
  });
});
