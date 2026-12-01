/**
 * 《希尔达：黄昏的回声·归途 V5.0》2.5D 绘本舞台镜头控制器
 * 特性：
 * - 丝滑阻尼跟随主角（带轻微视线前导）
 * - 鼠标微距视差偏移（6 层不同深度系数流动）
 * - 聚焦观察模式平滑推拉特写
 * - 雷暴 / 机关启动微震动反馈
 * - 完整兼容 PC 宽屏、iPad 与移动横屏的等比 cover/contain 智能适配
 */

import { STAGE_HEIGHT, STAGE_WIDTH, type Vec2 } from '../../state/types';

export interface CameraParallaxOffsets {
  x: number;
  y: number;
  zoom: number;
  shakeX: number;
  shakeY: number;
  mouseNormX: number;
  mouseNormY: number;
}

export class CameraController {
  private viewportW = STAGE_WIDTH;
  private viewportH = STAGE_HEIGHT;
  private focusTarget: Vec2 = { x: STAGE_WIDTH * 0.5, y: STAGE_HEIGHT * 0.62 };
  private currentFocus: Vec2 = { x: STAGE_WIDTH * 0.5, y: STAGE_HEIGHT * 0.62 };

  private mouseNorm: Vec2 = { x: 0, y: 0 };
  private smoothMouse: Vec2 = { x: 0, y: 0 };

  private targetZoom = 1.0;
  private currentZoom = 1.0;

  private shakeMagnitude = 0;
  private shakeTime = 0;
  private reducedMotion = false;

  public setViewport(width: number, height: number): void {
    this.viewportW = Math.max(320, width);
    this.viewportH = Math.max(240, height);
  }

  public setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
    if (enabled) {
      this.shakeMagnitude = 0;
    }
  }

  /** 设置镜头逻辑关注点（通常为主角位置或对话/特写目标） */
  public setTarget(x: number, y: number, immediate = false): void {
    this.focusTarget.x = Math.max(0, Math.min(STAGE_WIDTH, x));
    this.focusTarget.y = Math.max(0, Math.min(STAGE_HEIGHT, y));
    if (immediate) {
      this.currentFocus.x = this.focusTarget.x;
      this.currentFocus.y = this.focusTarget.y;
    }
  }

  /** 设置聚焦放大系数（常规 1.0，聚焦观察 1.18~1.26） */
  public setZoom(zoom: number, immediate = false): void {
    this.targetZoom = Math.max(1.0, Math.min(1.38, zoom));
    if (immediate) {
      this.currentZoom = this.targetZoom;
    }
  }

  /** 输入归一化鼠标位置（-1 ~ 1）驱动微距视差 */
  public setMouseNormalized(nx: number, ny: number): void {
    this.mouseNorm.x = Math.max(-1, Math.min(1, nx));
    this.mouseNorm.y = Math.max(-1, Math.min(1, ny));
  }

  /** 触发雷暴/大闸启动镜头微震动 */
  public shake(intensity = 6, durationSec = 0.38): void {
    if (this.reducedMotion) return;
    this.shakeMagnitude = Math.max(this.shakeMagnitude, intensity);
    this.shakeTime = Math.max(this.shakeTime, durationSec);
  }

  /** 获取 1600x900 逻辑舞台到当前画布的基础等比缩放与居中偏移 */
  public getFitTransform(): { scale: number; offsetX: number; offsetY: number } {
    const scaleX = this.viewportW / STAGE_WIDTH;
    const scaleY = this.viewportH / STAGE_HEIGHT;
    // 在超宽屏或窄屏上优先保证 16:9 完整可读，轻微留白由背景外延覆盖
    const aspect = this.viewportW / this.viewportH;
    const stageAspect = STAGE_WIDTH / STAGE_HEIGHT;
    const scale =
      Math.abs(aspect - stageAspect) < 0.26
        ? Math.max(scaleX, scaleY)
        : Math.min(scaleX, scaleY);
    const offsetX = (this.viewportW - STAGE_WIDTH * scale) * 0.5;
    const offsetY = (this.viewportH - STAGE_HEIGHT * scale) * 0.5;
    return { scale, offsetX, offsetY };
  }

  /** 将画布屏幕像素坐标反投影回 1600x900 逻辑舞台坐标 */
  public screenToWorld(screenX: number, screenY: number): Vec2 {
    const { scale, offsetX, offsetY } = this.getFitTransform();
    const zoom = this.currentZoom;
    const centerShiftX = (STAGE_WIDTH * 0.5 - this.currentFocus.x) * (zoom - 1) * 0.65;
    const centerShiftY = (STAGE_HEIGHT * 0.55 - this.currentFocus.y) * (zoom - 1) * 0.65;

    const stageX = (screenX - offsetX) / scale;
    const stageY = (screenY - offsetY) / scale;

    const worldX = (stageX - STAGE_WIDTH * 0.5 - centerShiftX) / zoom + STAGE_WIDTH * 0.5;
    const worldY = (stageY - STAGE_HEIGHT * 0.5 - centerShiftY) / zoom + STAGE_HEIGHT * 0.5;

    return {
      x: Math.max(0, Math.min(STAGE_WIDTH, worldX)),
      y: Math.max(0, Math.min(STAGE_HEIGHT, worldY)),
    };
  }

  public update(dt: number): CameraParallaxOffsets {
    const damp = 1 - Math.exp(-5.4 * dt);
    const mouseDamp = 1 - Math.exp(-6.2 * dt);
    const zoomDamp = 1 - Math.exp(-4.5 * dt);

    this.currentFocus.x += (this.focusTarget.x - this.currentFocus.x) * damp;
    this.currentFocus.y += (this.focusTarget.y - this.currentFocus.y) * damp;
    this.currentZoom += (this.targetZoom - this.currentZoom) * zoomDamp;

    if (this.reducedMotion) {
      this.smoothMouse.x += (0 - this.smoothMouse.x) * mouseDamp;
      this.smoothMouse.y += (0 - this.smoothMouse.y) * mouseDamp;
    } else {
      this.smoothMouse.x += (this.mouseNorm.x - this.smoothMouse.x) * mouseDamp;
      this.smoothMouse.y += (this.mouseNorm.y - this.smoothMouse.y) * mouseDamp;
    }

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTime > 0 && !this.reducedMotion) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const decay = Math.min(1, this.shakeTime * 3.2);
      const amp = this.shakeMagnitude * decay;
      shakeX = (Math.random() - 0.5) * 2 * amp;
      shakeY = (Math.random() - 0.5) * 2 * amp;
      if (this.shakeTime <= 0) {
        this.shakeMagnitude = 0;
      }
    }

    // 柔和视差偏移（聚焦 + 鼠标微距）
    const focusRatioX = (this.currentFocus.x / STAGE_WIDTH - 0.5) * 2;
    const focusRatioY = (this.currentFocus.y / STAGE_HEIGHT - 0.55) * 2;

    const parallaxX =
      -(focusRatioX * 22 + this.smoothMouse.x * 16) * (this.reducedMotion ? 0.2 : 1);
    const parallaxY =
      -(focusRatioY * 10 + this.smoothMouse.y * 8) * (this.reducedMotion ? 0.2 : 1);

    return {
      x: parallaxX,
      y: parallaxY,
      zoom: this.currentZoom,
      shakeX,
      shakeY,
      mouseNormX: this.smoothMouse.x,
      mouseNormY: this.smoothMouse.y,
    };
  }

  /** 计算舞台根容器在给定 zoom + focus 下的变换参数 */
  public computeRootTransform(offsets: CameraParallaxOffsets): {
    x: number;
    y: number;
    scale: number;
  } {
    const { scale: fitScale, offsetX, offsetY } = this.getFitTransform();
    const z = offsets.zoom;
    const centerShiftX = (STAGE_WIDTH * 0.5 - this.currentFocus.x) * (z - 1) * 0.65;
    const centerShiftY = (STAGE_HEIGHT * 0.55 - this.currentFocus.y) * (z - 1) * 0.65;

    const finalScale = fitScale * z;
    const x =
      offsetX +
      (STAGE_WIDTH * 0.5 + centerShiftX + offsets.shakeX) * fitScale -
      STAGE_WIDTH * 0.5 * finalScale;
    const y =
      offsetY +
      (STAGE_HEIGHT * 0.5 + centerShiftY + offsets.shakeY) * fitScale -
      STAGE_HEIGHT * 0.5 * finalScale;

    return { x, y, scale: finalScale };
  }
}
