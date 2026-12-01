import { useEffect, useId, useRef, type ReactNode } from 'react';

/**
 * Modern Web Guidance 合规的原生 <dialog> Top-Layer 动画与 Light-Dismiss 兼容工具：
 * - `dialog`: 使用 showModal()、无多余 role="dialog" / aria-modal、读完 returnValue 后重置。
 * - `animate-to-from-top-layer`: 通过探针准确检测 Firefox 等不支持离散 display/overlay 退场动画的浏览器，
 *   回退至 data-closing + getAnimations() 等待结束后再 close()。
 * - `light-dismiss-a-dialog`: 声明 closedby="any"，并为暂不支持 closedBy 的 Safari 提供
 *   pointerdown + pointerup 双端坐标边界检测回退（避免拖拽/文本选择滑出时误关）。
 */

let cachedSupportsDisplayTransition: boolean | undefined;

export function canTransitionDisplay(): boolean {
  if (cachedSupportsDisplayTransition !== undefined) return cachedSupportsDisplayTransition;
  if (typeof window === 'undefined' || !document.body) return false;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete')) {
    cachedSupportsDisplayTransition = false;
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  window.getComputedStyle(probe).display;
  probe.style.display = 'none';
  cachedSupportsDisplayTransition = window.getComputedStyle(probe).display === 'block';
  probe.remove();
  return cachedSupportsDisplayTransition;
}

export function supportsTopLayerExit(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
}

export async function closeTopLayerDialog(dialog: HTMLDialogElement): Promise<void> {
  if (!dialog.open) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations ? dialog.getAnimations({ subtree: true }) : [];
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise<void>((r) => window.setTimeout(r, 450)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  if (dialog.open) {
    dialog.close();
  }
}

function isPointerOutsideDialog(e: PointerEvent, dialog: HTMLDialogElement): boolean {
  const rect = dialog.getBoundingClientRect();
  return (
    e.clientX < rect.left ||
    e.clientX > rect.right ||
    e.clientY < rect.top ||
    e.clientY > rect.bottom
  );
}

export interface StorybookDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  badge?: string;
  lightDismiss?: boolean;
  variant?: 'parchment' | 'workbench' | 'compact';
  headerActions?: ReactNode;
  children: ReactNode;
}

export function StorybookDialog({
  open,
  onClose,
  title,
  subtitle,
  badge,
  lightDismiss = true,
  variant = 'parchment',
  headerActions,
  children,
}: StorybookDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      dialog.removeAttribute('data-closing');
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      void closeTopLayerDialog(dialog);
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onCloseRef.current();
    };

    const handleCancel = (event: Event) => {
      event.preventDefault();
      void closeTopLayerDialog(dialog);
    };

    dialog.addEventListener('close', handleClose);
    dialog.addEventListener('cancel', handleCancel);

    let cleanupLightDismiss: (() => void) | undefined;
    const hasNativeClosedBy =
      typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;

    if (lightDismiss && !hasNativeClosedBy) {
      let pressedOutside = false;
      const onPointerDown = (e: PointerEvent) => {
        pressedOutside = isPointerOutsideDialog(e, dialog);
      };
      const onPointerUp = (e: PointerEvent) => {
        if (pressedOutside && isPointerOutsideDialog(e, dialog)) {
          void closeTopLayerDialog(dialog);
        }
        pressedOutside = false;
      };
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      cleanupLightDismiss = () => {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('cancel', handleCancel);
      cleanupLightDismiss?.();
    };
  }, [lightDismiss]);

  const closedByAttr = lightDismiss ? 'any' : 'closerequest';

  return (
    <dialog
      ref={dialogRef}
      className={`sb-dialog sb-dialog--${variant}`}
      aria-labelledby={titleId}
      {...({ closedby: closedByAttr } as Record<string, string>)}
    >
      <div className="sb-dialog__frame">
        <header className="sb-dialog__header">
          <div className="sb-dialog__title-group">
            {badge && <span className="sb-badge">{badge}</span>}
            <div>
              <h1 id={titleId} className="sb-dialog__title">
                {title}
              </h1>
              {subtitle && <p className="sb-dialog__subtitle">{subtitle}</p>}
            </div>
          </div>
          <div className="sb-dialog__header-actions">
            {headerActions}
            <button
              type="button"
              className="sb-icon-btn sb-dialog__close"
              aria-label={`关闭${title}`}
              onClick={() => {
                if (dialogRef.current) {
                  void closeTopLayerDialog(dialogRef.current);
                } else {
                  onClose();
                }
              }}
            >
              ✕
            </button>
          </div>
        </header>
        <div className="sb-dialog__body">{children}</div>
      </div>
    </dialog>
  );
}
