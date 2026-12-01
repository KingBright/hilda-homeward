import './ui/styles/storybook.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getItemDef } from './content/items';
import { soundscapeEngine } from './engine/audio/SoundscapeEngine';
import { StageEngine } from './engine/pixi/StageEngine';
import { PuzzleRegistry } from './puzzles/PuzzleRegistry';
import { useGameStore } from './state/gameStore';
import {
  STAGE_HEIGHT,
  STAGE_WIDTH,
  type ChapterId,
  type ExitDef,
  type HotspotDef,
  type MechanismSfxId,
  type SceneId,
} from './state/types';
import { BoxGardenMap } from './ui/BoxGardenMap';
import { DialogueBox } from './ui/DialogueBox';
import { HudOverlay } from './ui/HudOverlay';
import { InventoryDrawer } from './ui/InventoryDrawer';
import { PauseModal } from './ui/PauseModal';
import { SketchJournal } from './ui/SketchJournal';
import { TitleScreen } from './ui/TitleScreen';
import { StorybookDialog } from './ui/utils/dialogHelpers';
import {
  MERGED_PUZZLE_DEFS,
  WORLD_CHAPTERS,
  WORLD_CHAPTER_MAP,
  WORLD_CLUES,
  WORLD_SCENE_MAP,
  WORLD_SKETCHES,
  getWorldChapterScenes,
} from './ui/worldData';

export function App() {
  const screenMode = useGameStore((s) => s.screenMode);
  const currentChapterId = useGameStore((s) => s.currentChapter);
  const currentSceneId = useGameStore((s) => s.currentScene);
  const flags = useGameStore((s) => s.flags);
  const puzzles = useGameStore((s) => s.puzzles);
  const inventory = useGameStore((s) => s.inventory);
  const selectedItemId = useGameStore((s) => s.selectedItemId);
  const dialogueQueue = useGameStore((s) => s.dialogueQueue);
  const dialogueIndex = useGameStore((s) => s.dialogueIndex);
  const activePanel = useGameStore((s) => s.activePanel);
  const activePuzzleId = useGameStore((s) => s.activePuzzleId);
  const hotspotPulseUntil = useGameStore((s) => s.hotspotPulseUntil);
  const focusInspectMode = useGameStore((s) => s.focusInspectMode);
  const settings = useGameStore((s) => s.settings);
  const audioMoodOverride = useGameStore((s) => s.audioMoodOverride);
  const toast = useGameStore((s) => s.toast);
  const unlockedClueIds = useGameStore((s) => s.clues);

  const stageHostRef = useRef<HTMLDivElement | null>(null);
  const stageEngineRef = useRef<StageEngine | null>(null);
  const stageMountedRef = useRef(false);
  const [stageFallback, setStageFallback] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [endingDismissed, setEndingDismissed] = useState(false);

  const currentChapter = WORLD_CHAPTER_MAP[currentChapterId] ?? WORLD_CHAPTERS[0];
  const currentScene = WORLD_SCENE_MAP[currentSceneId] ?? WORLD_SCENE_MAP['1-1'];
  const chapterScenes = useMemo(
    () => getWorldChapterScenes(currentChapter.id),
    [currentChapter.id],
  );
  const unlockedClues = useMemo(
    () => WORLD_CLUES.filter((c) => unlockedClueIds.includes(c.id)),
    [unlockedClueIds],
  );

  const solvedPuzzleMap = useMemo(() => {
    const out: Record<string, boolean> = {};
    for (const [k, rec] of Object.entries(puzzles)) {
      if (rec?.status === 'solved') out[k] = true;
    }
    return out;
  }, [puzzles]);

  const playSfx = useCallback((sfx: MechanismSfxId) => {
    soundscapeEngine.unlock();
    soundscapeEngine.playMechanismSfx(sfx);
  }, []);

  // 启动时从 IndexedDB/LocalStorage 恢复存档与纪念信息
  useEffect(() => {
    void useGameStore.getState().hydrateFromStorage();
  }, []);

  // 同步音频设置与音景氛围
  useEffect(() => {
    soundscapeEngine.setVolumes({
      muted: settings.muted,
      masterVolume: settings.masterVolume,
      musicVolume: settings.musicVolume,
      sfxVolume: settings.sfxVolume,
    });
  }, [settings.muted, settings.masterVolume, settings.musicVolume, settings.sfxVolume]);

  useEffect(() => {
    if (screenMode !== 'playing') return;
    soundscapeEngine.setChapter(currentChapter.id);
    soundscapeEngine.setMood(audioMoodOverride ?? currentScene.audioMood);
  }, [screenMode, currentChapter.id, currentScene.audioMood, audioMoodOverride]);

  // 随当前界面与场景更新文档标题（WCAG 2.4.2 SPA 标题更新）
  useEffect(() => {
    if (screenMode === 'title') {
      document.title = '希尔达：黄昏的回声·归途 V5.0';
    } else {
      document.title = `第${currentChapter.index}章 ${currentScene.title} | 希尔达：归途`;
    }
  }, [screenMode, currentChapter.index, currentScene.title]);

  // 自动淡出轻提示 Toast
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      useGameStore.getState().clearToast();
    }, 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // 计时器累计游玩时长并清理过期气泡
  useEffect(() => {
    if (screenMode !== 'playing') return;
    const id = window.setInterval(() => {
      const st = useGameStore.getState();
      st.tickPlayTime(1);
      st.clearExpiredBubbles();
    }, 1000);
    return () => window.clearInterval(id);
  }, [screenMode]);

  // 检测 MK-27 真结局解锁
  const trueEndingOpen =
    screenMode === 'playing' &&
    Boolean(flags.true_ending_unlocked || flags.puzzle_mk27_solved) &&
    dialogueQueue.length === 0 &&
    !activePuzzleId &&
    !endingDismissed;

  // 热点交互处理器（完整支持道具使用、拾取、风物素描、微缩机关、NPC 对话与观察）
  const handleHotspotInteract = useCallback((hotspot: HotspotDef) => {
    const st = useGameStore.getState();
    soundscapeEngine.unlock();

    // 1. 若手持道具，优先匹配热点专属 onUseItem 逻辑
    if (st.selectedItemId && hotspot.onUseItem && hotspot.onUseItem.length > 0) {
      const matched = hotspot.onUseItem.find((eff) => eff.itemId === st.selectedItemId);
      if (matched) {
        if (matched.requiredFlag && !st.flags[matched.requiredFlag]) {
          soundscapeEngine.playMechanismSfx('error');
          st.showToast('似乎还缺少前置步骤，先检查周围或手账线索吧。', 'info');
          return;
        }
        if (matched.consume) {
          st.removeItem(matched.itemId, true);
        } else {
          st.selectItem(null);
        }
        if (matched.setFlags) {
          const patch: Record<string, boolean> = {};
          for (const f of matched.setFlags) patch[f] = true;
          st.setFlags(patch);
        }
        if (matched.grantItems) {
          for (const item of matched.grantItems) st.addItem(item);
        }
        if (matched.grantClues) {
          for (const clue of matched.grantClues) st.unlockClue(clue);
        }
        if (matched.sfx) soundscapeEngine.playMechanismSfx(matched.sfx);
        if (matched.reaction) {
          st.triggerMicroAction(matched.reaction.character, matched.reaction.microAction, {
            expression: matched.reaction.expression,
          });
          stageEngineRef.current?.triggerCharacterReaction(
            matched.reaction.character,
            matched.reaction.expression,
            matched.reaction.microAction,
          );
        }
        stageEngineRef.current?.emitSparkBurst(hotspot.walkTo.x, hotspot.walkTo.y - 60);
        if (matched.dialogue && matched.dialogue.length > 0) {
          st.startDialogue(matched.dialogue);
        }
        if (matched.triggerPuzzle) {
          st.openPuzzle(matched.triggerPuzzle);
        }
        return;
      }
      // 玩家手里拿着其他不匹配的道具
      const held = getItemDef(st.selectedItemId);
      soundscapeEngine.playMechanismSfx('error');
      st.showToast(`「${held.shortName}」似乎不适合直接用在「${hotspot.label}」上。`, 'info');
      st.selectItem(null);
      return;
    }

    // 2. 前置条件门禁检查
    if (hotspot.requiredFlag && !st.flags[hotspot.requiredFlag]) {
      soundscapeEngine.playMechanismSfx('click');
      if (hotspot.lockedDialogue && hotspot.lockedDialogue.length > 0) {
        st.startDialogue(hotspot.lockedDialogue);
      } else {
        st.showToast(`「${hotspot.label}」目前还无法直接操作，先寻找线索或同伴帮忙吧。`, 'lock');
      }
      return;
    }

    // 3. 通用标志位与线索解锁
    if (hotspot.setFlagsOnInteract && hotspot.setFlagsOnInteract.length > 0) {
      const patch: Record<string, boolean> = {};
      for (const f of hotspot.setFlagsOnInteract) patch[f] = true;
      st.setFlags(patch);
    }
    if (hotspot.grantCluesOnInteract && hotspot.grantCluesOnInteract.length > 0) {
      for (const c of hotspot.grantCluesOnInteract) {
        if (!st.clues.includes(c)) {
          st.unlockClue(c);
          st.showToast('新线索已抄录进冒险手账！', 'clue');
        }
      }
    }
    if (hotspot.clueId && !st.clues.includes(hotspot.clueId)) {
      st.unlockClue(hotspot.clueId);
      st.showToast('新线索已抄录进冒险手账！', 'clue');
    }

    // 4. 按热点类别执行核心交互
    if (hotspot.kind === 'pickup' && hotspot.itemId) {
      if (!st.inventory.includes(hotspot.itemId) && !st.usedItems.includes(hotspot.itemId)) {
        st.addItem(hotspot.itemId);
        const def = getItemDef(hotspot.itemId);
        soundscapeEngine.playMechanismSfx(hotspot.sfx ?? 'chime');
        st.showToast(`获得道具：${def.name}`, 'item');
        st.triggerMicroAction('hilda', 'reach_grasp', { expression: 'happy', durationSec: 1.8 });
        stageEngineRef.current?.emitSparkBurst(hotspot.walkTo.x, hotspot.walkTo.y - 70);
      }
      if (hotspot.inspectDialogue && hotspot.inspectDialogue.length > 0) {
        st.startDialogue(hotspot.inspectDialogue);
      }
      return;
    }

    if (hotspot.kind === 'sketch' && hotspot.sketchId) {
      soundscapeEngine.playMechanismSfx(hotspot.sfx ?? 'paper');
      st.unlockSketch(hotspot.sketchId);
      st.triggerMicroAction('hilda', 'sketch_note', { expression: 'curious', durationSec: 2.2 });
      if (hotspot.inspectDialogue && hotspot.inspectDialogue.length > 0) {
        st.startDialogue(hotspot.inspectDialogue);
      }
      return;
    }

    if (hotspot.kind === 'puzzle' && hotspot.puzzleId) {
      const pDef = MERGED_PUZZLE_DEFS[hotspot.puzzleId];
      const isSolved = st.puzzles[hotspot.puzzleId]?.status === 'solved';
      if (isSolved && hotspot.solvedDialogue && hotspot.solvedDialogue.length > 0) {
        soundscapeEngine.playMechanismSfx('chime');
        st.startDialogue(hotspot.solvedDialogue);
        return;
      }
      // 校验是否具备所需前置道具（放宽：已用过或已在背包均认可）
      if (pDef?.requiredItems && pDef.requiredItems.length > 0) {
        const missing = pDef.requiredItems.find(
          (req) => !st.inventory.includes(req) && !st.usedItems.includes(req),
        );
        if (missing) {
          soundscapeEngine.playMechanismSfx('click');
          if (hotspot.lockedDialogue && hotspot.lockedDialogue.length > 0) {
            st.startDialogue(hotspot.lockedDialogue);
          } else {
            const missDef = getItemDef(missing);
            st.showToast(`操作此机关前似乎还需要「${missDef.name}」。`, 'info');
          }
          return;
        }
      }
      soundscapeEngine.playMechanismSfx(hotspot.sfx ?? 'click');
      st.openPuzzle(hotspot.puzzleId);
      return;
    }

    if (hotspot.kind === 'npc' && hotspot.characterId) {
      const scene = WORLD_SCENE_MAP[st.currentScene];
      const placement = scene?.characters.find((c) => c.characterId === hotspot.characterId);
      soundscapeEngine.playMechanismSfx(hotspot.sfx ?? 'click');
      if (placement?.postFlagDialogue) {
        for (let i = placement.postFlagDialogue.length - 1; i >= 0; i--) {
          const entry = placement.postFlagDialogue[i];
          if (st.flags[entry.flag]) {
            st.startDialogue(entry.dialogue);
            return;
          }
        }
      }
      if (placement?.dialogue && placement.dialogue.length > 0) {
        st.startDialogue(placement.dialogue);
        return;
      }
    }

    // 兜底：观察或触发机关对话
    if (hotspot.sfx) soundscapeEngine.playMechanismSfx(hotspot.sfx);
    if (hotspot.inspectDialogue && hotspot.inspectDialogue.length > 0) {
      st.startDialogue(hotspot.inspectDialogue);
    } else if (hotspot.hintText) {
      st.showToast(hotspot.hintText, 'info');
    }
  }, []);

  // 场景出口切换处理器
  const handleExitInteract = useCallback((exit: ExitDef) => {
    const st = useGameStore.getState();
    soundscapeEngine.unlock();
    if (exit.requiredFlag && !st.flags[exit.requiredFlag]) {
      soundscapeEngine.playMechanismSfx('error');
      if (exit.lockedDialogue && exit.lockedDialogue.length > 0) {
        st.startDialogue(exit.lockedDialogue);
      } else {
        st.showToast(`通往「${exit.label}」的通道尚未开启。`, 'lock');
      }
      return;
    }
    const prevChapter = st.currentChapter;
    soundscapeEngine.playMechanismSfx('click');
    st.enterScene(exit.targetScene, exit.targetSpawn);
    const nextScene = WORLD_SCENE_MAP[exit.targetScene];
    if (nextScene && nextScene.chapterId !== prevChapter) {
      const nextCh = WORLD_CHAPTER_MAP[nextScene.chapterId];
      st.showToast(`踏入第 ${nextCh.index} 章 · ${nextCh.title}`, 'sparkle');
    }
  }, []);

  // 挂载 PixiJS 8 StageEngine
  useEffect(() => {
    if (screenMode !== 'playing' || !stageHostRef.current) return;
    let disposed = false;
    const host = stageHostRef.current;

    const engine = new StageEngine({
      onHotspotInteract: handleHotspotInteract,
      onExitInteract: handleExitInteract,
      onPlayerMove: (pos, facing) => {
        useGameStore.getState().setPlayerPosition(pos, facing);
      },
      onCharacterExpressionChange: (charId, expr, action, bubble) => {
        const st = useGameStore.getState();
        st.triggerMicroAction(charId, action, {
          expression: expr,
          bubbleIcon: bubble,
          durationSec: 2.8,
        });
      },
    });
    stageEngineRef.current = engine;

    engine
      .mount(host)
      .then(async () => {
        if (disposed) {
          engine.destroy();
          return;
        }
        stageMountedRef.current = true;
        setStageFallback(false);
        const st = useGameStore.getState();
        const scene = WORLD_SCENE_MAP[st.currentScene] ?? WORLD_SCENE_MAP['1-1'];
        const solved: Record<string, boolean> = {};
        for (const [k, rec] of Object.entries(st.puzzles)) {
          if (rec?.status === 'solved') solved[k] = true;
        }
        await engine.loadScene(scene, {
          spawn: st.playerPos,
          facing: st.playerFacing,
          flags: st.flags,
          solvedPuzzles: solved,
          inventory: st.inventory,
        });
        engine.syncState({
          flags: st.flags,
          solvedPuzzles: solved,
          inventory: st.inventory,
          selectedItemId: st.selectedItemId,
          activeDialogue: st.dialogueQueue[st.dialogueIndex] ?? null,
          hotspotPulseUntil: st.hotspotPulseUntil,
          focusInspectMode: st.focusInspectMode,
          reducedMotion: st.settings.reducedMotion,
        });
        st.syncSceneActors(scene.characters, st.playerPos, st.playerFacing);
      })
      .catch(() => {
        stageMountedRef.current = false;
        if (!disposed) setStageFallback(true);
      });

    return () => {
      disposed = true;
      stageMountedRef.current = false;
      engine.destroy();
      stageEngineRef.current = null;
    };
  }, [screenMode, handleHotspotInteract, handleExitInteract]);

  // 切换场景时加载新场景资源、同步角色并触发首次入场对白
  useEffect(() => {
    if (screenMode !== 'playing') return;
    const st = useGameStore.getState();
    const scene = WORLD_SCENE_MAP[currentSceneId];
    if (!scene) return;

    const preloadAssets = getWorldChapterScenes(scene.chapterId)
      .filter((s) => s.id !== scene.id)
      .slice(0, 4)
      .map((s) => s.backgroundAsset);

    if (stageEngineRef.current && stageMountedRef.current) {
      void stageEngineRef.current.loadScene(scene, {
        spawn: st.playerPos,
        facing: st.playerFacing,
        flags: st.flags,
        solvedPuzzles: solvedPuzzleMap,
        inventory: st.inventory,
        preloadAssets,
      });
    }
    st.syncSceneActors(scene.characters, st.playerPos, st.playerFacing);

    const enterFlagKey = scene.onEnterFlag ?? `entered_scene_${scene.id}`;
    if (scene.onEnterDialogue && scene.onEnterDialogue.length > 0 && !st.flags[enterFlagKey]) {
      st.setFlag(enterFlagKey, true);
      st.startDialogue(scene.onEnterDialogue);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screenMode, currentSceneId]);

  // 实时同步 Zustand 状态至 PixiJS 舞台（动态道具、光源、按 H 显露热点、对话双向注视、柔和动态）
  useEffect(() => {
    if (screenMode !== 'playing' || !stageEngineRef.current || !stageMountedRef.current) return;
    const activeLine = dialogueQueue[dialogueIndex] ?? null;
    stageEngineRef.current.syncState({
      flags,
      solvedPuzzles: solvedPuzzleMap,
      inventory,
      selectedItemId,
      activeDialogue: activeLine,
      hotspotPulseUntil,
      focusInspectMode,
      reducedMotion: settings.reducedMotion,
    });
  }, [
    screenMode,
    flags,
    solvedPuzzleMap,
    inventory,
    selectedItemId,
    dialogueQueue,
    dialogueIndex,
    hotspotPulseUntil,
    focusInspectMode,
    settings.reducedMotion,
  ]);

  // 全局便捷探索快捷键（H 热点 / M 地图 / J 手账 / I 背包 / F 聚焦）
  useEffect(() => {
    if (screenMode !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (activePuzzleId) return;
      const tag = (document.activeElement?.tagName ?? '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      const key = e.key.toLowerCase();
      const st = useGameStore.getState();
      if (key === 'h') {
        st.pulseHotspots(3000);
        playSfx('chime');
      } else if (key === 'm') {
        st.setActivePanel('map');
        playSfx('paper');
      } else if (key === 'j') {
        st.setActivePanel('journal');
        playSfx('paper');
      } else if (key === 'i') {
        setInventoryOpen((v) => !v);
        playSfx('click');
      } else if (key === 'f') {
        st.toggleFocusInspect();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screenMode, activePuzzleId, playSfx]);

  const handleStartNew = () => {
    soundscapeEngine.unlock();
    soundscapeEngine.playMechanismSfx('chime');
    setEndingDismissed(false);
    useGameStore.getState().startNewGame();
  };

  const handleContinue = () => {
    soundscapeEngine.unlock();
    soundscapeEngine.playMechanismSfx('chime');
    void useGameStore.getState().continueGame();
  };

  const handleJumpChapter = (chapterId: ChapterId) => {
    soundscapeEngine.unlock();
    soundscapeEngine.playMechanismSfx('chime');
    const ch = WORLD_CHAPTER_MAP[chapterId];
    const entry = WORLD_SCENE_MAP[ch.entryScene];
    useGameStore.getState().jumpToChapter(chapterId, ch.entryScene, entry?.defaultSpawn);
  };

  const handleFastTravel = (sceneId: SceneId) => {
    soundscapeEngine.playMechanismSfx('paper');
    const target = WORLD_SCENE_MAP[sceneId];
    if (target) {
      useGameStore.getState().enterScene(sceneId, target.defaultSpawn);
    }
  };

  if (screenMode === 'title') {
    return (
      <TitleScreen
        chapters={WORLD_CHAPTERS}
        onStartNew={handleStartNew}
        onContinue={handleContinue}
        onJumpChapter={handleJumpChapter}
      />
    );
  }

  const isPulsing = hotspotPulseUntil > Date.now();

  return (
    <div className="hilda-app">
      {/* PixiJS 8 2.5D 水粉绘本舞台 */}
      <main className="hilda-stage-host" aria-label={`当前场景：${currentScene.title}`}>
        <div ref={stageHostRef} style={{ inlineSize: '100%', blockSize: '100%' }} />

        {/* 无 WebGL/WebGPU 环境时的优雅水粉静帧兜底交互层 */}
        {stageFallback && (
          <div
            className="hilda-stage-fallback"
            style={{ backgroundImage: `url(${currentScene.backgroundAsset})` }}
          >
            <div className="hilda-stage-fallback__scrim" aria-hidden="true" />
            <div className="hilda-stage-hotspots-layer">
              {currentScene.hotspots
                .filter(
                  (h) =>
                    (!h.visibleWhenFlag || flags[h.visibleWhenFlag]) &&
                    (!h.hiddenWhenFlag || !flags[h.hiddenWhenFlag]),
                )
                .map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    className={`hilda-stage-hotspot ${isPulsing ? 'is-pulsing' : ''}`}
                    style={{
                      left: `${(h.bounds.x / STAGE_WIDTH) * 100}%`,
                      top: `${(h.bounds.y / STAGE_HEIGHT) * 100}%`,
                      width: `${(h.bounds.width / STAGE_WIDTH) * 100}%`,
                      height: `${(h.bounds.height / STAGE_HEIGHT) * 100}%`,
                    }}
                    onClick={() => handleHotspotInteract(h)}
                  >
                    {h.label}
                  </button>
                ))}
              {currentScene.exits.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  className={`hilda-stage-hotspot ${isPulsing ? 'is-pulsing' : ''}`}
                  style={{
                    left: `${(ex.bounds.x / STAGE_WIDTH) * 100}%`,
                    top: `${(ex.bounds.y / STAGE_HEIGHT) * 100}%`,
                    width: `${(ex.bounds.width / STAGE_WIDTH) * 100}%`,
                    height: `${(ex.bounds.height / STAGE_HEIGHT) * 100}%`,
                  }}
                  onClick={() => handleExitInteract(ex)}
                >
                  ➜ {ex.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* 非侵入式北欧绘本 HUD */}
      <HudOverlay
        chapter={currentChapter}
        scene={currentScene}
        inventoryOpen={inventoryOpen}
        onToggleInventory={() => {
          playSfx('click');
          setInventoryOpen((v) => !v);
        }}
      />

      {/* 可展开背包抽屉 + 360° 道具手绘检视卡片 */}
      <InventoryDrawer open={inventoryOpen} onClose={() => setInventoryOpen(false)} />

      {/* 多表情立绘对话系统 */}
      <DialogueBox />

      {/* 交互式手绘羊皮纸箱庭拓扑地图 */}
      <BoxGardenMap
        open={activePanel === 'map'}
        onClose={() => useGameStore.getState().setActivePanel('none')}
        chapter={currentChapter}
        chapterScenes={chapterScenes}
        onFastTravel={handleFastTravel}
      />

      {/* 三标签绘本手账（线索板 / 3级涂鸦提示本 / 观察图鉴） */}
      <SketchJournal
        open={activePanel === 'journal'}
        onClose={() => useGameStore.getState().setActivePanel('none')}
        chapter={currentChapter}
        allClues={WORLD_CLUES}
        allSketches={WORLD_SKETCHES}
      />

      {/* 暂停、音频与双写存档管理 */}
      <PauseModal
        open={activePanel === 'pause'}
        onClose={() => useGameStore.getState().setActivePanel('none')}
        onReturnTitle={() => useGameStore.getState().setScreenMode('title')}
      />

      {/* 27 个可玩微缩机关工作台 */}
      <PuzzleRegistry
        onPlaySfx={playSfx}
        availableClues={unlockedClues}
        puzzleDefs={MERGED_PUZZLE_DEFS}
      />

      {/* 第 6 章破晓真结局温情茶会贺卡 */}
      <StorybookDialog
        open={trueEndingOpen}
        onClose={() => setEndingDismissed(true)}
        title="归途真结局 · 晨光中的希尔达之家"
        subtitle="你护送小巨魔回到了巨魔妈妈身边，并和所有伙伴平平安安回到温暖的家！"
        badge="✦ 全 6 章圆满通关"
        variant="compact"
        lightDismiss
      >
        <div className="ending-banner">
          <h2 style={{ margin: '0 0 0.5rem', fontFamily: 'var(--sb-font-display)' }}>
            ☕ 妈妈的红茶与肉桂松饼已备好
          </h2>
          <p style={{ margin: '0 0 0.9rem', lineHeight: 1.65 }}>
            全 6 座箱庭世界、47 处手绘场景与 27 座微缩机关均已为你敞开！现在你可以随时打开手账欣赏全章风物素描，或返回标题页自由漫游任意章节。
          </p>
          <div className="pz-btn-row" style={{ justifyContent: 'center' }}>
            <button
              type="button"
              className="sb-btn sb-btn-primary"
              onClick={() => {
                useGameStore.getState().unlockAllChaptersMemorial();
                setEndingDismissed(true);
              }}
            >
              继续自由漫游与收集图鉴
            </button>
            <button
              type="button"
              className="sb-btn sb-btn-soft"
              onClick={() => {
                useGameStore.getState().unlockAllChaptersMemorial();
                useGameStore.getState().setScreenMode('title');
              }}
            >
              返回主标题画廊
            </button>
          </div>
        </div>
      </StorybookDialog>
    </div>
  );
}
