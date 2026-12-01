import { useState, type DragEvent, type PointerEvent } from 'react';
import { canCombineItems, getItemDef } from '../content/items';
import { soundscapeEngine } from '../engine/audio/SoundscapeEngine';
import { useGameStore } from '../state/gameStore';
import type { ItemId } from '../state/types';
import { StorybookDialog } from './utils/dialogHelpers';

export interface InventoryDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function InventoryDrawer({ open, onClose }: InventoryDrawerProps) {
  const inventory = useGameStore((s) => s.inventory);
  const selectedItemId = useGameStore((s) => s.selectedItemId);
  const inspectingItemId = useGameStore((s) => s.inspectingItemId);
  const activePanel = useGameStore((s) => s.activePanel);
  const selectItem = useGameStore((s) => s.selectItem);
  const openItemInspect = useGameStore((s) => s.openItemInspect);
  const combineItems = useGameStore((s) => s.combineItems);
  const showToast = useGameStore((s) => s.showToast);

  const [draggingId, setDraggingId] = useState<ItemId | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const tryCombineOrSelect = (clickedId: ItemId) => {
    if (selectedItemId && selectedItemId !== clickedId) {
      if (canCombineItems(selectedItemId, clickedId)) {
        const res = combineItems(selectedItemId, clickedId);
        if (res.ok && res.recipe) {
          soundscapeEngine.playMechanismSfx(res.recipe.sfx);
        }
        return;
      }
    }
    soundscapeEngine.playMechanismSfx('click');
    selectItem(clickedId);
  };

  const handleDropOnItem = (targetId: ItemId, e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const sourceId = (e.dataTransfer.getData('text/plain') || draggingId) as ItemId | '';
    setDraggingId(null);
    if (!sourceId || sourceId === targetId) return;
    const res = combineItems(sourceId as ItemId, targetId);
    if (res.ok && res.recipe) {
      soundscapeEngine.playMechanismSfx(res.recipe.sfx);
    } else {
      soundscapeEngine.playMechanismSfx('error');
      showToast(res.message, 'info');
    }
  };

  const inspectingItem = inspectingItemId ? getItemDef(inspectingItemId) : null;

  const handleInspectPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -py * 24, ry: px * 28 });
  };

  return (
    <>
      {open && (
        <aside className="inv-drawer-wrap" aria-label="绘本道具背包">
          <div className="inv-drawer">
            <div className="inv-drawer__head">
              <h2 className="inv-drawer__title">🎒 希尔达的随身背包（{inventory.length}）</h2>
              <button
                type="button"
                className="sb-icon-btn"
                style={{ minBlockSize: '28px', minInlineSize: '28px', padding: '0.15rem 0.45rem' }}
                aria-label="收起背包"
                onClick={onClose}
              >
                ✕
              </button>
            </div>

            {inventory.length === 0 ? (
              <p style={{ margin: '0.4rem 0', fontSize: '0.86rem', color: 'var(--sb-ink-soft)' }}>
                背包里还是空的。试着点击场景里的闪光物件、桌案或工具架拾取旅途道具！
              </p>
            ) : (
              <>
                <div className="inv-grid" role="list">
                  {inventory.map((itemId) => {
                    const item = getItemDef(itemId);
                    const isSelected = selectedItemId === itemId;
                    const isCombineCandidate = Boolean(
                      (selectedItemId && selectedItemId !== itemId && canCombineItems(selectedItemId, itemId)) ||
                        (draggingId && draggingId !== itemId && canCombineItems(draggingId, itemId)),
                    );

                    return (
                      <div
                        key={itemId}
                        role="listitem"
                        className={`inv-slot ${isSelected ? 'is-selected' : ''} ${isCombineCandidate ? 'is-combine-target' : ''}`}
                        draggable
                        onDragStart={(e) => {
                          setDraggingId(itemId);
                          e.dataTransfer.setData('text/plain', itemId);
                        }}
                        onDragEnd={() => setDraggingId(null)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => handleDropOnItem(itemId, e)}
                      >
                        <button
                          type="button"
                          style={{
                            all: 'unset',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '0.28rem',
                            inlineSize: '100%',
                            cursor: 'pointer',
                          }}
                          aria-pressed={isSelected}
                          onClick={() => tryCombineOrSelect(itemId)}
                        >
                          <img
                            src={item.iconAsset}
                            alt={item.name}
                            className="inv-slot__img"
                            loading="lazy"
                          />
                          <span className="inv-slot__name">
                            {isCombineCandidate ? '✦ 组合 ' : ''}
                            {item.shortName}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="inv-slot__inspect"
                          aria-label={`检视 ${item.name} 的 360 度详情`}
                          onClick={(e) => {
                            e.stopPropagation();
                            soundscapeEngine.playMechanismSfx('paper');
                            openItemInspect(itemId);
                          }}
                        >
                          🔍
                        </button>
                      </div>
                    );
                  })}
                </div>
                <p style={{ margin: '0.5rem 0 0', fontSize: '0.78rem', color: 'var(--sb-ink-soft)' }}>
                  提示：点击选中道具后点击场景使用；点击或拖拽两件可配对道具即可组合；点右上角 🔍 检视细节。
                </p>
              </>
            )}
          </div>
        </aside>
      )}

      {/* 360° 道具手绘检视卡片（基于原生 <dialog>） */}
      <StorybookDialog
        open={activePanel === 'inventory_inspect' && Boolean(inspectingItem)}
        onClose={() => openItemInspect(null)}
        title={inspectingItem?.name ?? '道具检视'}
        subtitle={inspectingItem?.summary}
        badge={inspectingItem ? `材质 · ${inspectingItem.materialLabel}` : undefined}
        variant="compact"
        lightDismiss
      >
        {inspectingItem && (
          <div className="inspect-card">
            <div className="inspect-stage">
              <div
                className="inspect-medallion"
                style={{
                  transform: `rotateX(${tilt.rx.toFixed(1)}deg) rotateY(${tilt.ry.toFixed(1)}deg)`,
                }}
                onPointerMove={handleInspectPointerMove}
                onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
              >
                <img src={inspectingItem.iconAsset} alt={inspectingItem.name} />
              </div>
              <span style={{ fontSize: '0.76rem', color: 'var(--sb-ink-soft)' }}>
                移动指针可微倾 360° 端详绘本材质
              </span>
            </div>

            <div>
              <div className="inspect-tags">
                {inspectingItem.tags.map((tag) => (
                  <span key={tag} className="sb-code-pill">
                    {tag}
                  </span>
                ))}
              </div>
              <p style={{ margin: '0 0 0.6rem', lineHeight: 1.6 }}>{inspectingItem.inspectDetail}</p>
              <div className="inspect-hint">
                <strong>💡 希尔达的直觉：</strong>
                {inspectingItem.usageHint}
              </div>
              <div style={{ marginTop: '0.85rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="sb-btn sb-btn-primary"
                  onClick={() => {
                    selectItem(inspectingItem.id);
                    openItemInspect(null);
                  }}
                >
                  拿在手里使用
                </button>
              </div>
            </div>
          </div>
        )}
      </StorybookDialog>
    </>
  );
}
