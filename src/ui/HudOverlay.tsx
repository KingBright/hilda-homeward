import { getItemDef } from '../content/items';
import { useGameStore } from '../state/gameStore';
import type { ChapterDef, SceneDef } from '../state/types';

export interface HudOverlayProps {
  chapter: ChapterDef;
  scene: SceneDef;
  inventoryOpen: boolean;
  onToggleInventory: () => void;
}

export function HudOverlay({
  chapter,
  scene,
  inventoryOpen,
  onToggleInventory,
}: HudOverlayProps) {
  const activePanel = useGameStore((s) => s.activePanel);
  const setActivePanel = useGameStore((s) => s.setActivePanel);
  const setJournalTab = useGameStore((s) => s.setJournalTab);
  const settings = useGameStore((s) => s.settings);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const focusInspectMode = useGameStore((s) => s.focusInspectMode);
  const toggleFocusInspect = useGameStore((s) => s.toggleFocusInspect);
  const pulseHotspots = useGameStore((s) => s.pulseHotspots);
  const inventory = useGameStore((s) => s.inventory);
  const selectedItemId = useGameStore((s) => s.selectedItemId);
  const selectItem = useGameStore((s) => s.selectItem);
  const clues = useGameStore((s) => s.clues);
  const toast = useGameStore((s) => s.toast);

  const selectedItem = selectedItemId ? getItemDef(selectedItemId) : null;

  return (
    <>
      <div className="hud-layer">
        <header className="hud-topbar" aria-label="探索顶栏">
          <div className="hud-plaque">
            <span className="hud-plaque__chapter">第 {chapter.index} 章</span>
            <span className="hud-plaque__scene">{scene.title}</span>
          </div>

          <nav className="hud-toolbar" aria-label="快捷工具">
            <button
              type="button"
              className={`sb-btn sb-btn-hud ${activePanel === 'journal' ? 'is-active' : ''}`}
              onClick={() => setJournalTab('hints')}
              aria-label="打开涂鸦提示本"
            >
              💡 涂鸦提示
            </button>
            <button
              type="button"
              className={`sb-btn sb-btn-hud ${activePanel === 'map' ? 'is-active' : ''}`}
              onClick={() => setActivePanel('map')}
              aria-label="打开箱庭拓扑地图"
            >
              🗺 箱庭地图
            </button>
            <button
              type="button"
              className={`sb-icon-btn sb-btn-hud ${settings.muted ? '' : 'is-active'}`}
              aria-pressed={!settings.muted}
              aria-label={settings.muted ? '开启声音' : '静音'}
              onClick={toggleMute}
            >
              {settings.muted ? '🔇' : '🔊'}
            </button>
            <button
              type="button"
              className={`sb-icon-btn sb-btn-hud ${focusInspectMode ? 'is-active' : ''}`}
              aria-pressed={focusInspectMode}
              aria-label="切换聚焦观察模式"
              onClick={toggleFocusInspect}
            >
              🔍
            </button>
            <button
              type="button"
              className="sb-icon-btn sb-btn-hud"
              aria-label="显露当前场景热点"
              onClick={() => pulseHotspots(3000)}
            >
              ✨
            </button>
            <button
              type="button"
              className={`sb-icon-btn sb-btn-hud ${activePanel === 'pause' ? 'is-active' : ''}`}
              aria-label="暂停与存档菜单"
              onClick={() => setActivePanel('pause')}
            >
              ☰
            </button>
          </nav>
        </header>

        {selectedItem && (
          <div className="hud-selected-banner" role="status">
            <span>
              当前手持：<strong>{selectedItem.name}</strong>（点击场景热点使用，或点背包内另一道具组合）
            </span>
            <button
              type="button"
              className="sb-btn sb-btn-soft"
              style={{ minBlockSize: '28px', padding: '0.15rem 0.6rem' }}
              onClick={() => selectItem(null)}
            >
              放下
            </button>
          </div>
        )}

        <footer className="hud-bottom-row">
          <div className="hud-corner-group">
            <button
              type="button"
              className={`sb-btn sb-btn-hud ${activePanel === 'journal' ? 'is-active' : ''}`}
              onClick={() => setJournalTab('clues')}
            >
              📓 手记与线索板（{clues.length}）
            </button>
          </div>

          <div className="hud-corner-group">
            <button
              type="button"
              className={`sb-btn sb-btn-hud ${inventoryOpen ? 'is-active' : ''}`}
              aria-expanded={inventoryOpen}
              onClick={onToggleInventory}
            >
              🎒 绘本背包（{inventory.length}）
            </button>
          </div>
        </footer>
      </div>

      {/* 单一 polite 实时播报区（兼做视觉 Toast 与屏幕阅读器通知） */}
      <div aria-live="polite" aria-atomic="true">
        {toast && <div className="hud-toast">✦ {toast.text}</div>}
      </div>
    </>
  );
}
