/**
 * 《希尔达：黄昏的回声·归途 V5.0》分层手绘质感木偶骨骼与表演渲染器
 * 为全部 9 名核心角色构建独立可动骨骼、2-Bone IK 双臂、弹簧物理围巾/发丝/尾巴、
 * 实时瞳孔追踪、异步眨眼、11 种细腻表情、22 种微动作与手绘涂鸦气泡。
 */

import { Container, Graphics } from 'pixi.js';
import { CHARACTER_PALETTES, type PuppetPalette } from '../../content/cast';
import type {
  CharacterId,
  ExpressionId,
  Facing,
  MicroActionId,
  ThoughtBubbleIcon,
  Vec2,
} from '../../state/types';

/* -------------------------------------------------------------------------- */
/* 数学工具：2-Bone Analytical IK & 弹簧链条                                    */
/* -------------------------------------------------------------------------- */

interface TwoBoneResult {
  elbowX: number;
  elbowY: number;
  handX: number;
  handY: number;
}

function solveTwoBoneIK(
  shoulderX: number,
  shoulderY: number,
  targetX: number,
  targetY: number,
  len1: number,
  len2: number,
  bendSign = 1,
): TwoBoneResult {
  const dx = targetX - shoulderX;
  const dy = targetY - shoulderY;
  const rawDist = Math.hypot(dx, dy);
  const maxReach = Math.max(0.001, len1 + len2 - 0.5);
  const minReach = Math.abs(len1 - len2) + 0.5;
  const dist = Math.max(minReach, Math.min(maxReach, rawDist));

  const baseAngle = Math.atan2(dy, dx);
  const cosA = Math.max(
    -1,
    Math.min(1, (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist)),
  );
  const angleA = Math.acos(cosA);
  const jointAngle = baseAngle + bendSign * angleA;

  const elbowX = shoulderX + Math.cos(jointAngle) * len1;
  const elbowY = shoulderY + Math.sin(jointAngle) * len1;
  const handX = shoulderX + Math.cos(baseAngle) * dist;
  const handY = shoulderY + Math.sin(baseAngle) * dist;

  return { elbowX, elbowY, handX, handY };
}

interface SpringNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

class SpringChain {
  public readonly nodes: SpringNode[] = [];
  private readonly segLen: number;

  constructor(count: number, segLen: number) {
    this.segLen = segLen;
    for (let i = 0; i < count; i += 1) {
      this.nodes.push({ x: -i * segLen, y: i * segLen * 0.25, vx: 0, vy: 0 });
    }
  }

  public reset(anchorX: number, anchorY: number, dir = -1): void {
    for (let i = 0; i < this.nodes.length; i += 1) {
      this.nodes[i].x = anchorX + dir * i * this.segLen;
      this.nodes[i].y = anchorY + i * this.segLen * 0.2;
      this.nodes[i].vx = 0;
      this.nodes[i].vy = 0;
    }
  }

  public step(
    dt: number,
    anchorX: number,
    anchorY: number,
    windX: number,
    gravityY: number,
    flutterPhase: number,
  ): void {
    const safeDt = Math.min(0.04, Math.max(0.004, dt));
    this.nodes[0].x = anchorX;
    this.nodes[0].y = anchorY;

    for (let i = 1; i < this.nodes.length; i += 1) {
      const prev = this.nodes[i - 1];
      const curr = this.nodes[i];
      const flutter = Math.sin(flutterPhase + i * 1.15) * (14 + Math.abs(windX) * 0.22);

      curr.vx = (curr.vx + (windX + flutter * 0.4) * safeDt) * 0.88;
      curr.vy = (curr.vy + (gravityY + flutter * 0.65) * safeDt) * 0.88;
      curr.x += curr.vx * safeDt;
      curr.y += curr.vy * safeDt;

      // 距离约束
      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      curr.x = prev.x + (dx / dist) * this.segLen;
      curr.y = prev.y + (dy / dist) * this.segLen;
    }
  }
}

/* -------------------------------------------------------------------------- */
/* PuppetRenderer 状态接口                                                     */
/* -------------------------------------------------------------------------- */

export interface PuppetUpdateContext {
  dt: number;
  windX: number;
  worldLookAt?: Vec2;
  hasLantern?: boolean;
  hasShadedLantern?: boolean;
  hasRedScarf?: boolean;
  reducedMotion?: boolean;
  onWaterShakeEmit?: (worldX: number, worldY: number) => void;
}

export class PuppetRenderer extends Container {
  public readonly characterId: CharacterId;
  private readonly palette: PuppetPalette;
  private readonly visualScale: number;

  private shadowGfx: Graphics;
  private rigContainer: Container;
  private backGfx: Graphics;
  private bodyGfx: Graphics;
  private headGfx: Graphics;
  private frontGfx: Graphics;
  private bubbleGfx: Graphics;

  private facing: Facing = 'right';
  private expression: ExpressionId = 'neutral';
  private microAction: MicroActionId = 'idle_breathe';
  private isWalking = false;
  private isTalking = false;
  private isListeningNod = false;

  private bubbleIcon: ThoughtBubbleIcon | null = null;
  private bubbleAge = 0;
  private bubbleDuration = 0;

  private elapsed = 0;
  private walkCycle = 0;
  private actionTime = 0;
  private blinkTimer = 1.8 + Math.random() * 2.5;
  private blinkAmount = 0;
  private talkCycle = 0;
  private prevWorldX = 0;
  private speedX = 0;
  private waterShakeEmitted = false;

  private pupilOffset: Vec2 = { x: 0, y: 0 };
  private scarfChain: SpringChain;
  private hairChain: SpringChain;
  private tailChain: SpringChain;
  private lanternSwing = 0;
  private lanternWorldPos: Vec2 = { x: 0, y: 0 };
  private holdingLanternNow = false;
  private holdingShadedLantern = false;

  // 沃夫吐泡泡状态
  private woffBubbles: Array<{ x: number; y: number; r: number; age: number; maxAge: number }> = [];

  constructor(characterId: CharacterId) {
    super();
    this.characterId = characterId;
    this.palette = CHARACTER_PALETTES[characterId];
    this.visualScale =
      characterId === 'trollMother'
        ? 1.12
        : characterId === 'alfur'
          ? 1.32
          : 1.38;
    this.label = `Puppet_${characterId}`;

    this.shadowGfx = new Graphics();
    this.rigContainer = new Container();
    this.backGfx = new Graphics();
    this.bodyGfx = new Graphics();
    this.headGfx = new Graphics();
    this.frontGfx = new Graphics();
    this.bubbleGfx = new Graphics();

    this.shadowGfx.scale.set(this.visualScale);
    this.rigContainer.scale.set(this.visualScale);

    this.rigContainer.addChild(this.backGfx, this.bodyGfx, this.headGfx, this.frontGfx);
    this.addChild(this.shadowGfx, this.rigContainer, this.bubbleGfx);

    this.scarfChain = new SpringChain(5, 8.5);
    this.scarfChain.reset(-4, -56, -1);
    this.hairChain = new SpringChain(4, 9.5);
    this.hairChain.reset(-8, -74, -1);
    this.tailChain = new SpringChain(4, 7.5);
    this.tailChain.reset(-18, -22, -1);
  }

  public setState(params: {
    facing?: Facing;
    expression?: ExpressionId;
    microAction?: MicroActionId;
    isWalking?: boolean;
    isTalking?: boolean;
    isListeningNod?: boolean;
  }): void {
    if (params.facing && params.facing !== this.facing) {
      this.facing = params.facing;
    }
    if (params.expression) {
      this.expression = params.expression;
    }
    if (params.microAction && params.microAction !== this.microAction) {
      this.microAction = params.microAction;
      this.actionTime = 0;
      this.waterShakeEmitted = false;
    }
    if (params.isWalking !== undefined) {
      this.isWalking = params.isWalking;
    }
    if (params.isTalking !== undefined) {
      this.isTalking = params.isTalking;
    }
    if (params.isListeningNod !== undefined) {
      this.isListeningNod = params.isListeningNod;
    }
  }

  public showBubble(icon: ThoughtBubbleIcon | null, durationSec = 3.2): void {
    if (!icon) {
      this.bubbleIcon = null;
      this.bubbleDuration = 0;
      return;
    }
    if (this.bubbleIcon !== icon) {
      this.bubbleAge = 0;
    }
    this.bubbleIcon = icon;
    this.bubbleDuration = durationSec;
  }

  public getLanternLightPosition(): { active: boolean; x: number; y: number; shaded: boolean } {
    return {
      active: this.holdingLanternNow,
      x: this.lanternWorldPos.x,
      y: this.lanternWorldPos.y,
      shaded: this.holdingShadedLantern,
    };
  }

  /** 返回角色头部的世界坐标（供其他角色视线联动） */
  public getHeadWorldPosition(): Vec2 {
    const headHeight =
      this.characterId === 'twig'
        ? 36
        : this.characterId === 'alfur'
          ? 28
          : this.characterId === 'trollMother'
            ? 145
            : this.characterId === 'babyTroll'
              ? 46
              : this.characterId === 'woff'
                ? 76
                : this.characterId === 'mom'
                  ? 112
                  : 88;
    return {
      x: this.x,
      y: this.y - headHeight * this.visualScale * Math.abs(this.scale.y || 1),
    };
  }

  public update(ctx: PuppetUpdateContext): void {
    const dt = Math.min(0.05, Math.max(0.001, ctx.dt));
    this.elapsed += dt;
    this.actionTime += dt;

    // 速度估算（驱动飘带/发丝惯性）
    const rawVx = (this.x - this.prevWorldX) / dt;
    this.speedX += (rawVx - this.speedX) * Math.min(1, dt * 10);
    this.prevWorldX = this.x;

    // 步态周期
    if (this.isWalking) {
      const rate = this.characterId === 'twig' ? 11.5 : 8.4;
      this.walkCycle += dt * rate;
    } else {
      // 平滑归位站姿
      this.walkCycle *= Math.max(0, 1 - dt * 8);
    }

    // 异步自然眨眼
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkTimer = 2.6 + Math.random() * 3.4;
    }
    if (this.blinkTimer > 0 && this.blinkTimer < 0.14) {
      this.blinkAmount = Math.sin((this.blinkTimer / 0.14) * Math.PI);
    } else {
      this.blinkAmount = 0;
    }

    // 说话口型节奏
    if (this.isTalking) {
      this.talkCycle += dt * 15;
    } else {
      this.talkCycle = 0;
    }

    // 实时瞳孔追踪（转换到角色局部方向坐标系）
    const faceSign = this.facing === 'right' ? 1 : -1;
    let targetPx = 0.6;
    let targetPy = 0;
    if (ctx.worldLookAt) {
      const headWorld = this.getHeadWorldPosition();
      const dx = (ctx.worldLookAt.x - headWorld.x) * faceSign;
      const dy = ctx.worldLookAt.y - headWorld.y;
      const dist = Math.hypot(dx, dy) || 1;
      targetPx = Math.max(-2.1, Math.min(2.4, (dx / dist) * 2.2));
      targetPy = Math.max(-1.6, Math.min(1.8, (dy / dist) * 1.7));
    }
    this.pupilOffset.x += (targetPx - this.pupilOffset.x) * Math.min(1, dt * 12);
    this.pupilOffset.y += (targetPy - this.pupilOffset.y) * Math.min(1, dt * 12);

    // 气泡计时
    if (this.bubbleIcon) {
      this.bubbleAge += dt;
      if (this.bubbleAge >= this.bubbleDuration) {
        this.bubbleIcon = null;
      }
    }

    // 水平翻转朝向并保持绘本视觉比例（仅翻转 rigContainer，保证头顶涂鸦气泡文字/符号永远正向可读！）
    this.rigContainer.scale.set(faceSign * this.visualScale, this.visualScale);
    this.shadowGfx.scale.set(this.visualScale);

    // 清理并重绘各层
    this.shadowGfx.clear();
    this.backGfx.clear();
    this.bodyGfx.clear();
    this.headGfx.clear();
    this.frontGfx.clear();
    this.bubbleGfx.clear();

    this.holdingLanternNow = false;

    switch (this.characterId) {
      case 'hilda':
        this.drawHilda(ctx, faceSign);
        break;
      case 'twig':
        this.drawTwig(ctx);
        break;
      case 'david':
        this.drawDavid(ctx);
        break;
      case 'frida':
        this.drawFrida(ctx);
        break;
      case 'alfur':
        this.drawAlfur(ctx);
        break;
      case 'mom':
        this.drawMom(ctx);
        break;
      case 'babyTroll':
        this.drawBabyTroll(ctx);
        break;
      case 'trollMother':
        this.drawTrollMother(ctx);
        break;
      case 'woff':
        this.drawWoff(ctx);
        break;
    }

    // 绘制手绘涂鸦微互动气泡
    if (this.bubbleIcon) {
      this.drawThoughtBubble();
    }
  }

  /* ------------------------------------------------------------------------ */
  /* 通用绘制辅助：温暖透视脚底阴影 & 细腻表情脸部                              */
  /* ------------------------------------------------------------------------ */

  private drawGroundShadow(rx: number, ry: number, offsetY = 0): void {
    this.shadowGfx.ellipse(0, offsetY, rx, ry);
    this.shadowGfx.fill({ color: 0x241a18, alpha: 0.28 });
    this.shadowGfx.ellipse(0, offsetY, rx * 0.65, ry * 0.62);
    this.shadowGfx.fill({ color: 0x1b1210, alpha: 0.16 });
  }

  private drawExpressiveFace(
    g: Graphics,
    cx: number,
    cy: number,
    faceRadius: number,
    pal: PuppetPalette,
    options: {
      freckles?: boolean;
      glasses?: boolean;
      eyeScale?: number;
    } = {},
  ): void {
    const es = options.eyeScale ?? 1;
    const expr = this.expression;

    // 颊红
    const cheekAlpha =
      expr === 'happy' || expr === 'warm' || expr === 'proud'
        ? 0.42
        : expr === 'scared'
          ? 0.15
          : 0.25;
    g.ellipse(cx - 4.5 * es, cy + 5.2 * es, 4.2 * es, 2.3 * es);
    g.fill({ color: pal.cheek, alpha: cheekAlpha });
    g.ellipse(cx + 11.5 * es, cy + 5.0 * es, 3.6 * es, 2.1 * es);
    g.fill({ color: pal.cheek, alpha: cheekAlpha });

    // 大卫标志性雀斑
    if (options.freckles) {
      const dots = [
        [-6, 4.5],
        [-3.5, 5.8],
        [-1.8, 4.2],
        [9.5, 4.4],
        [11.6, 5.5],
      ];
      for (const [dx, dy] of dots) {
        g.circle(cx + dx * es, cy + dy * es, 0.85 * es);
        g.fill({ color: 0xa66341, alpha: 0.65 });
      }
    }

    // 双眼位置（3/4 绘本侧面构图）
    const leftEyeX = cx - 1.5 * es;
    const rightEyeX = cx + 9.2 * es;
    const eyeY = cy - 0.8 * es;
    const isSquint =
      this.microAction === 'squint_fog' ||
      expr === 'sleepy' ||
      this.blinkAmount > 0.65;
    const isHappyArc = expr === 'happy' && this.blinkAmount < 0.3;
    const eyeRadiusX = (expr === 'surprised' || expr === 'scared' ? 4.3 : 3.7) * es;
    const eyeRadiusY =
      (expr === 'surprised' || expr === 'scared'
        ? 4.7
        : expr === 'thinking' || expr === 'determined'
          ? 3.2
          : 4.0) *
      es *
      (1 - this.blinkAmount * 0.85);

    const drawEye = (ex: number, ey: number, rx: number, ry: number) => {
      if (isHappyArc) {
        g.moveTo(ex - rx, ey + 0.5);
        g.quadraticCurveTo(ex, ey - 4.5 * es, ex + rx, ey + 0.5);
        g.stroke({ width: 2.1, color: pal.ink, cap: 'round' });
        return;
      }
      if (isSquint) {
        g.moveTo(ex - rx, ey + 0.6);
        g.quadraticCurveTo(ex, ey - 0.8, ex + rx, ey + 0.6);
        g.stroke({ width: 2.0, color: pal.ink, cap: 'round' });
        return;
      }

      g.ellipse(ex, ey, rx, Math.max(1.1, ry));
      g.fill({ color: 0xfffcf6 });
      g.stroke({ width: 1.5, color: pal.ink });

      // 实时追踪瞳孔
      const px = ex + this.pupilOffset.x * 0.65 * es;
      const py = ey + this.pupilOffset.y * 0.55 * es;
      const pr = (expr === 'scared' ? 1.3 : 1.95) * es;
      g.circle(px, py, pr);
      g.fill({ color: pal.ink });
      // 灵动高光点
      g.circle(px - 0.6 * es, py - 0.7 * es, 0.7 * es);
      g.fill({ color: 0xffffff, alpha: 0.92 });
    };

    drawEye(leftEyeX, eyeY, eyeRadiusX, eyeRadiusY);
    drawEye(rightEyeX, eyeY, eyeRadiusX * 0.92, eyeRadiusY);

    // 眉毛表情驱动
    const browY = eyeY - 6.6 * es;
    let leftTilt = 0;
    let rightTilt = 0;
    let browLift = 0;
    if (expr === 'worried' || expr === 'scared') {
      leftTilt = -2.2;
      rightTilt = 2.2;
      browLift = -1.2;
    } else if (expr === 'determined') {
      leftTilt = 2.3;
      rightTilt = -2.3;
      browLift = 1.1;
    } else if (expr === 'thinking' || expr === 'curious') {
      leftTilt = 1.4;
      rightTilt = -1.2;
      browLift = -0.8;
    } else if (expr === 'surprised') {
      browLift = -2.6;
    } else if (expr === 'happy' || expr === 'warm' || expr === 'proud') {
      browLift = -1.0;
    }

    g.moveTo(leftEyeX - 3.6 * es, browY + browLift - leftTilt * 0.5);
    g.quadraticCurveTo(leftEyeX, browY + browLift - 1.2, leftEyeX + 3.6 * es, browY + browLift + leftTilt * 0.5);
    g.stroke({ width: 1.75, color: pal.ink, cap: 'round' });

    g.moveTo(rightEyeX - 3.2 * es, browY + browLift + rightTilt * 0.5);
    g.quadraticCurveTo(rightEyeX, browY + browLift - 1.2, rightEyeX + 3.2 * es, browY + browLift - rightTilt * 0.5);
    g.stroke({ width: 1.75, color: pal.ink, cap: 'round' });

    // 小巧鼻子
    g.moveTo(cx + 4.8 * es, cy + 1.4 * es);
    g.quadraticCurveTo(cx + 6.4 * es, cy + 2.8 * es, cx + 4.3 * es, cy + 3.6 * es);
    g.stroke({ width: 1.45, color: pal.ink, cap: 'round' });

    // 眼镜（阿尔弗）
    if (options.glasses) {
      g.circle(leftEyeX, eyeY, 4.6 * es);
      g.stroke({ width: 1.35, color: pal.accent });
      g.circle(rightEyeX, eyeY, 4.4 * es);
      g.stroke({ width: 1.35, color: pal.accent });
      g.moveTo(leftEyeX + 4.5 * es, eyeY);
      g.lineTo(rightEyeX - 4.3 * es, eyeY);
      g.stroke({ width: 1.25, color: pal.accent });
    }

    // 可变口型（说话音节驱动 + 表情弧度）
    const mx = cx + 3.8 * es;
    const my = cy + 8.0 * es;
    const talkOpen = this.isTalking
      ? (Math.sin(this.talkCycle) * 0.5 + 0.5) * 3.4 + (Math.sin(this.talkCycle * 1.7) * 0.5 + 0.5) * 1.4
      : 0;

    if (talkOpen > 1.2) {
      g.ellipse(mx, my + 0.6, 3.2 * es, Math.min(3.8, talkOpen) * es);
      g.fill({ color: 0x8a3d34 });
      g.stroke({ width: 1.45, color: pal.ink });
    } else if (expr === 'happy' || expr === 'proud') {
      g.moveTo(mx - 4.2 * es, my - 0.5);
      g.quadraticCurveTo(mx, my + 4.2 * es, mx + 4.4 * es, my - 0.8);
      g.fill({ color: 0x9e4338 });
      g.stroke({ width: 1.6, color: pal.ink, cap: 'round' });
    } else if (expr === 'warm' || expr === 'neutral') {
      g.moveTo(mx - 3.6 * es, my - 0.3);
      g.quadraticCurveTo(mx, my + 2.3 * es, mx + 3.8 * es, my - 0.6);
      g.stroke({ width: 1.65, color: pal.ink, cap: 'round' });
    } else if (expr === 'surprised' || expr === 'scared') {
      g.ellipse(mx, my + 0.8, 2.3 * es, 3.1 * es);
      g.fill({ color: 0x7d362e });
      g.stroke({ width: 1.5, color: pal.ink });
    } else if (expr === 'worried') {
      g.moveTo(mx - 3.5 * es, my + 1.4);
      g.quadraticCurveTo(mx, my - 1.5 * es, mx + 3.5 * es, my + 1.2);
      g.stroke({ width: 1.6, color: pal.ink, cap: 'round' });
    } else {
      // thinking / determined / curious
      g.moveTo(mx - 3.1 * es, my + 0.4);
      g.quadraticCurveTo(mx + 0.5, my - 0.3, mx + 3.3 * es, my + 0.1);
      g.stroke({ width: 1.6, color: pal.ink, cap: 'round' });
    }

    // 轮廓微影确保脸圆润
    void faceRadius;
  }

  /* ------------------------------------------------------------------------ */
  /* 1. 希尔达（Hilda）：双层物理蓝发、贝雷帽、围巾飘带、2-Bone IK 双臂与提灯    */
  /* ------------------------------------------------------------------------ */

  private drawHilda(ctx: PuppetUpdateContext, faceSign: number): void {
    const pal = this.palette;
    const stride = this.isWalking ? Math.sin(this.walkCycle) : 0;
    const bounce = this.isWalking ? Math.abs(Math.sin(this.walkCycle)) * 4.2 : 0;
    const breathe = Math.sin(this.elapsed * 2.5) * 1.4;
    const nodOffset = this.isListeningNod ? Math.sin(this.elapsed * 5.2) * 2.4 : 0;

    // 环境微动作姿态参数
    let crouchY = 0;
    let bodyTilt = this.isWalking ? 0.06 : 0;
    let shiverX = 0;
    if (this.microAction === 'flinch_thunder') {
      crouchY = 6 * Math.exp(-this.actionTime * 1.6);
      shiverX = Math.sin(this.elapsed * 38) * 1.8 * Math.exp(-this.actionTime * 1.4);
    } else if (this.microAction === 'shiver_rain') {
      shiverX = Math.sin(this.elapsed * 24) * 0.9;
      bodyTilt = 0.05;
    } else if (this.microAction === 'pet_twig' || this.microAction === 'reach_grasp') {
      crouchY = 8;
      bodyTilt = 0.14;
    } else if (this.microAction === 'inspect_close' || this.microAction === 'squint_fog') {
      bodyTilt = 0.11;
    }

    this.drawGroundShadow(24, 7.5);

    const hipY = -36 - bounce + crouchY;
    const shoulderY = hipY - 26 + breathe;
    const headX = 2 + Math.sin(bodyTilt) * 14 + shiverX;
    const headY = shoulderY - 19 + nodOffset * 0.6;

    // 物理弹簧：背发与围巾飘带（转换风力到角色局部朝向）
    const localWind = (ctx.windX * 145 - this.speedX * 0.45) * faceSign - 24;
    const scarfColor = ctx.hasRedScarf ? 0xc94f3d : pal.accent;
    const scarfShadow = ctx.hasRedScarf ? 0x993528 : pal.accentShadow;

    if (!ctx.reducedMotion) {
      this.hairChain.step(ctx.dt, headX - 9, headY - 4, localWind * 0.85, 115, this.elapsed * 3.8);
      this.scarfChain.step(ctx.dt, headX - 4, shoulderY + 3, localWind * 1.15, 78, this.elapsed * 5.2);
    }

    // 1) 后层：物理蓝发与围巾后尾
    this.backGfx.moveTo(headX - 4, headY - 14);
    const hn = this.hairChain.nodes;
    this.backGfx.bezierCurveTo(
      hn[1].x - 12,
      hn[1].y - 6,
      hn[2].x - 14,
      hn[2].y + 8,
      hn[3].x - 6,
      hn[3].y + 10,
    );
    this.backGfx.quadraticCurveTo(headX + 6, headY + 26, headX + 12, headY + 6);
    this.backGfx.closePath();
    this.backGfx.fill({ color: pal.hairShadow });
    this.backGfx.stroke({ width: 2.1, color: pal.ink, join: 'round' });

    // 后飘围巾尾带
    const sn = this.scarfChain.nodes;
    this.backGfx.moveTo(sn[0].x, sn[0].y);
    for (let i = 1; i < sn.length; i += 1) {
      this.backGfx.lineTo(sn[i].x, sn[i].y);
    }
    this.backGfx.stroke({ width: 9.5, color: pal.ink, cap: 'round', join: 'round' });
    this.backGfx.moveTo(sn[0].x, sn[0].y);
    for (let i = 1; i < sn.length; i += 1) {
      this.backGfx.lineTo(sn[i].x, sn[i].y);
    }
    this.backGfx.stroke({ width: 6.2, color: scarfShadow, cap: 'round', join: 'round' });

    // 2) 双腿与小靴子（带前后景深度交错）
    const leftFootX = -4 + stride * 14;
    const leftFootY = -2 - Math.max(0, stride) * 6;
    const rightFootX = 5 - stride * 14;
    const rightFootY = -2 - Math.max(0, -stride) * 6;

    const drawLeg = (fx: number, fy: number, dark: boolean) => {
      this.bodyGfx.moveTo(shiverX, hipY + 4);
      this.bodyGfx.quadraticCurveTo(fx * 0.5, (hipY + fy) * 0.52, fx, fy - 6);
      this.bodyGfx.stroke({ width: 6.8, color: pal.ink, cap: 'round' });
      this.bodyGfx.moveTo(shiverX, hipY + 4);
      this.bodyGfx.quadraticCurveTo(fx * 0.5, (hipY + fy) * 0.52, fx, fy - 6);
      this.bodyGfx.stroke({ width: 3.6, color: dark ? 0x262632 : 0x323544, cap: 'round' });

      // 红褐短靴
      this.bodyGfx.roundRect(fx - 5, fy - 9, 13, 9, 3.5);
      this.bodyGfx.fill({ color: dark ? 0x4b2a1d : pal.boots });
      this.bodyGfx.stroke({ width: 1.8, color: pal.ink });
    };

    drawLeg(leftFootX, leftFootY, true);
    drawLeg(rightFootX, rightFootY, false);

    // 深蓝百褶裙摆
    this.bodyGfx.moveTo(-11 + shiverX, hipY - 3);
    this.bodyGfx.lineTo(12 + shiverX, hipY - 3);
    this.bodyGfx.lineTo(16 + shiverX - stride * 2, hipY + 11);
    this.bodyGfx.lineTo(-15 + shiverX + stride * 2, hipY + 11);
    this.bodyGfx.closePath();
    this.bodyGfx.fill({ color: pal.outfitSecondary });
    this.bodyGfx.stroke({ width: 2.0, color: pal.ink, join: 'round' });

    // 暖红探险毛衣/外套上身
    this.bodyGfx.moveTo(-10 + shiverX, shoulderY + 1);
    this.bodyGfx.lineTo(11 + shiverX, shoulderY + 1);
    this.bodyGfx.lineTo(13 + shiverX, hipY + 1);
    this.bodyGfx.lineTo(-12 + shiverX, hipY + 1);
    this.bodyGfx.closePath();
    this.bodyGfx.fill({ color: pal.outfitPrimary });
    this.bodyGfx.stroke({ width: 2.1, color: pal.ink, join: 'round' });

    // 精致浅色小纽扣细节
    this.bodyGfx.circle(3 + shiverX, shoulderY + 12, 2.1);
    this.bodyGfx.fill({ color: 0xf7ecd7 });
    this.bodyGfx.stroke({ width: 1.1, color: pal.ink });

    // 3) 2-Bone IK 双臂与提灯/微动作表演
    const backShoulderX = -5 + shiverX;
    const frontShoulderX = 6 + shiverX;
    const armSy = shoulderY + 5;

    let frontTarget: Vec2 = { x: 14 - stride * 10, y: hipY + 4 };
    let backTarget: Vec2 = { x: -12 + stride * 10, y: hipY + 3 };

    const showLantern = Boolean(ctx.hasLantern || ctx.hasShadedLantern);
    if (this.microAction === 'warm_hands') {
      const rub = Math.sin(this.elapsed * 9) * 2.5;
      frontTarget = { x: 24, y: shoulderY + 8 + rub };
      backTarget = { x: 21, y: shoulderY + 11 - rub };
    } else if (this.microAction === 'adjust_scarf') {
      const pull = Math.sin(this.elapsed * 6) * 2;
      frontTarget = { x: 8, y: shoulderY + 1 + pull };
      backTarget = { x: -2, y: shoulderY + 4 - pull };
    } else if (this.microAction === 'reach_grasp') {
      frontTarget = { x: 30, y: shoulderY - 2 };
      backTarget = { x: -6, y: hipY + 2 };
    } else if (this.microAction === 'pet_twig') {
      const pat = Math.sin(this.elapsed * 8) * 3.5;
      frontTarget = { x: 24, y: hipY + 12 + pat };
      backTarget = { x: -4, y: hipY + 4 };
    } else if (this.microAction === 'turn_crank') {
      const ang = this.elapsed * 5.8;
      frontTarget = { x: 22 + Math.cos(ang) * 9, y: shoulderY + 6 + Math.sin(ang) * 9 };
      backTarget = { x: 15 + Math.cos(ang + 0.5) * 6, y: shoulderY + 10 + Math.sin(ang + 0.5) * 6 };
    } else if (this.microAction === 'sketch_note') {
      const scribble = Math.sin(this.elapsed * 16) * 2.4;
      backTarget = { x: 18, y: shoulderY + 14 };
      frontTarget = { x: 20 + scribble, y: shoulderY + 11 + Math.cos(this.elapsed * 14) * 1.8 };
    } else if (this.microAction === 'squint_fog') {
      frontTarget = { x: 12, y: headY - 8 };
    } else if (showLantern) {
      // 高举提灯照亮前方
      frontTarget = {
        x: 24 + Math.sin(this.elapsed * 2.1) * 1.5,
        y: shoulderY + 2 + Math.cos(this.elapsed * 2.1) * 1.5,
      };
    }

    const backArm = solveTwoBoneIK(backShoulderX, armSy, backTarget.x, backTarget.y, 13.5, 13, 1);
    const frontArm = solveTwoBoneIK(frontShoulderX, armSy, frontTarget.x, frontTarget.y, 13.5, 13, 1);

    // 后臂
    this.backGfx.moveTo(backShoulderX, armSy);
    this.backGfx.lineTo(backArm.elbowX, backArm.elbowY);
    this.backGfx.lineTo(backArm.handX, backArm.handY);
    this.backGfx.stroke({ width: 7.4, color: pal.ink, cap: 'round', join: 'round' });
    this.backGfx.moveTo(backShoulderX, armSy);
    this.backGfx.lineTo(backArm.elbowX, backArm.elbowY);
    this.backGfx.lineTo(backArm.handX, backArm.handY);
    this.backGfx.stroke({ width: 4.4, color: 0xb14132, cap: 'round', join: 'round' });
    this.backGfx.circle(backArm.handX, backArm.handY, 3.3);
    this.backGfx.fill({ color: pal.skinShadow });
    this.backGfx.stroke({ width: 1.5, color: pal.ink });

    // 4) 头部：脸庞 + 表情 + 蓝发刘海 + 贝雷帽
    this.headGfx.circle(headX, headY, 17.2);
    this.headGfx.fill({ color: pal.skin });
    this.headGfx.stroke({ width: 2.1, color: pal.ink });

    // 耳朵
    this.headGfx.circle(headX - 15.5, headY + 2.5, 4.2);
    this.headGfx.fill({ color: pal.skin });
    this.headGfx.stroke({ width: 1.8, color: pal.ink });

    // 精细五官与实时瞳孔追踪
    this.drawExpressiveFace(this.headGfx, headX, headY, 17.2, pal);

    // 蓝发前额波浪刘海
    this.headGfx.moveTo(headX - 17, headY + 3);
    this.headGfx.bezierCurveTo(headX - 20, headY - 14, headX - 6, headY - 22, headX + 12, headY - 17);
    this.headGfx.bezierCurveTo(headX + 20, headY - 13, headX + 19, headY - 3, headX + 15, headY - 5);
    this.headGfx.quadraticCurveTo(headX + 6, headY - 12, headX - 2, headY - 7);
    this.headGfx.quadraticCurveTo(headX - 9, headY - 13, headX - 14, headY + 1);
    this.headGfx.closePath();
    this.headGfx.fill({ color: pal.hairMain });
    this.headGfx.stroke({ width: 2.0, color: pal.ink, join: 'round' });

    // 柔和发丝水粉高光
    this.headGfx.moveTo(headX - 8, headY - 14);
    this.headGfx.quadraticCurveTo(headX + 2, headY - 17, headX + 9, headY - 12);
    this.headGfx.stroke({ width: 2.4, color: pal.hairHighlight, alpha: 0.7, cap: 'round' });

    // 深蓝斜戴贝雷帽
    this.headGfx.ellipse(headX - 4, headY - 18.5, 16.5, 7.6);
    this.headGfx.fill({ color: 0x263142 });
    this.headGfx.stroke({ width: 2.0, color: pal.ink });
    this.headGfx.moveTo(headX - 5, headY - 25.5);
    this.headGfx.lineTo(headX - 7, headY - 29.5);
    this.headGfx.stroke({ width: 2.6, color: pal.ink, cap: 'round' });

    // 5) 前层：蓬松围巾领圈、前臂、手账或提灯
    this.frontGfx.roundRect(headX - 12, shoulderY - 3, 25, 10, 5);
    this.frontGfx.fill({ color: scarfColor });
    this.frontGfx.stroke({ width: 2.0, color: pal.ink });
    // 围巾垂片
    this.frontGfx.roundRect(headX + 1, shoulderY + 4, 8.5, 15, 3);
    this.frontGfx.fill({ color: scarfColor });
    this.frontGfx.stroke({ width: 1.8, color: pal.ink });

    // 前臂
    this.frontGfx.moveTo(frontShoulderX, armSy);
    this.frontGfx.lineTo(frontArm.elbowX, frontArm.elbowY);
    this.frontGfx.lineTo(frontArm.handX, frontArm.handY);
    this.frontGfx.stroke({ width: 7.6, color: pal.ink, cap: 'round', join: 'round' });
    this.frontGfx.moveTo(frontShoulderX, armSy);
    this.frontGfx.lineTo(frontArm.elbowX, frontArm.elbowY);
    this.frontGfx.lineTo(frontArm.handX, frontArm.handY);
    this.frontGfx.stroke({ width: 4.6, color: pal.outfitPrimary, cap: 'round', join: 'round' });
    this.frontGfx.circle(frontArm.handX, frontArm.handY, 3.5);
    this.frontGfx.fill({ color: pal.skin });
    this.frontGfx.stroke({ width: 1.5, color: pal.ink });

    // 手记本（速写微动作时显露）
    if (this.microAction === 'sketch_note') {
      this.frontGfx.roundRect(backArm.handX - 5, backArm.handY - 6, 12, 14, 2);
      this.frontGfx.fill({ color: 0xf4e4c4 });
      this.frontGfx.stroke({ width: 1.5, color: pal.ink });
    }

    // 黄铜提灯 / 红围巾柔光提灯（带钟摆物理惯性）
    if (showLantern && this.microAction !== 'sketch_note' && this.microAction !== 'warm_hands') {
      const targetSwing = Math.max(-0.42, Math.min(0.42, -this.speedX * faceSign * 0.002 + ctx.windX * 0.16));
      this.lanternSwing += (targetSwing - this.lanternSwing) * Math.min(1, ctx.dt * 7);
      const lx = frontArm.handX + Math.sin(this.lanternSwing) * 14;
      const ly = frontArm.handY + 13 + Math.cos(this.lanternSwing) * 4;

      // 提灯挂环
      this.frontGfx.moveTo(frontArm.handX, frontArm.handY);
      this.frontGfx.lineTo(lx, ly - 7);
      this.frontGfx.stroke({ width: 1.8, color: 0x8f662e });

      // 灯芯暖光（柔光红围巾包裹或标准琥珀光）
      const flameColor = ctx.hasShadedLantern ? 0xf2905c : 0xffdf85;
      this.frontGfx.roundRect(lx - 5.5, ly - 6, 11, 13, 3);
      this.frontGfx.fill({ color: flameColor });
      this.frontGfx.stroke({ width: 1.8, color: pal.ink });

      if (ctx.hasShadedLantern) {
        // 红围巾包裹条纹遮光罩
        this.frontGfx.rect(lx - 5.5, ly - 3, 11, 5.5);
        this.frontGfx.fill({ color: 0xc94f3d, alpha: 0.86 });
        this.frontGfx.stroke({ width: 1.2, color: pal.ink });
      }

      // 黄铜灯顶与底座
      this.frontGfx.moveTo(lx - 7, ly - 6);
      this.frontGfx.lineTo(lx, ly - 11);
      this.frontGfx.lineTo(lx + 7, ly - 6);
      this.frontGfx.closePath();
      this.frontGfx.fill({ color: 0xc99642 });
      this.frontGfx.stroke({ width: 1.6, color: pal.ink });

      this.holdingLanternNow = true;
      this.holdingShadedLantern = Boolean(ctx.hasShadedLantern);
      const scaleVal = Math.abs(this.scale.y || 1) * this.visualScale;
      // 光源中心落在提灯手部外侧偏前，温暖照亮周边而非直接洗白角色面部
      this.lanternWorldPos.x = this.x + (lx + 18) * faceSign * scaleVal;
      this.lanternWorldPos.y = this.y + (ly + 4) * scaleVal;
    }
  }

  /* ------------------------------------------------------------------------ */
  /* 2. 枝枝（Twig）：四足弹性步态、蓬松弹簧尾、可动鹿耳、嗅探/刨爪/甩水/打盹    */
  /* ------------------------------------------------------------------------ */

  private drawTwig(ctx: PuppetUpdateContext): void {
    const pal = this.palette;
    const isNap = this.microAction === 'warm_hands' || this.expression === 'sleepy';
    const isSniff = this.microAction === 'twig_sniff';
    const isDig = this.microAction === 'twig_dig';
    const isShake = this.microAction === 'twig_shake_water';
    const isWag = this.microAction === 'twig_wag' || this.expression === 'happy';
    const isScared = this.microAction === 'flinch_thunder' || this.expression === 'scared';

    if (isShake && !this.waterShakeEmitted && this.actionTime > 0.25) {
      this.waterShakeEmitted = true;
      ctx.onWaterShakeEmit?.(this.x, this.y);
    }

    const stride = this.isWalking ? Math.sin(this.walkCycle) : 0;
    const bounce = this.isWalking ? Math.abs(Math.cos(this.walkCycle)) * 4.5 : 0;
    const shakeJitter = isShake ? Math.sin(this.elapsed * 46) * 3.8 : isScared ? Math.sin(this.elapsed * 32) * 1.1 : 0;

    this.drawGroundShadow(isNap ? 24 : 21, 6.2);

    // 炉火旁蜷身打盹专属造型
    if (isNap && !this.isWalking) {
      const breathe = Math.sin(this.elapsed * 1.8) * 1.4;
      this.bodyGfx.ellipse(0, -10, 21 + breathe * 0.5, 12 - breathe * 0.3);
      this.bodyGfx.fill({ color: pal.skin });
      this.bodyGfx.stroke({ width: 2.0, color: pal.ink });

      // 蓬松尾巴环绕身体
      this.frontGfx.ellipse(-10, -7, 13, 6.5);
      this.frontGfx.fill({ color: 0xffffff });
      this.frontGfx.stroke({ width: 1.8, color: pal.ink });

      // 蜷缩头部 + 闭眼微笑
      this.headGfx.circle(11, -14, 11.5);
      this.headGfx.fill({ color: pal.skin });
      this.headGfx.stroke({ width: 2.0, color: pal.ink });
      // 小鹿角
      this.headGfx.moveTo(8, -24);
      this.headGfx.lineTo(6, -32);
      this.headGfx.moveTo(13, -24);
      this.headGfx.lineTo(15, -32);
      this.headGfx.stroke({ width: 2.2, color: pal.outfitPrimary, cap: 'round' });
      // 闭眼安睡弧线
      this.headGfx.moveTo(12, -14);
      this.headGfx.quadraticCurveTo(15, -12, 18, -14);
      this.headGfx.stroke({ width: 1.7, color: pal.ink, cap: 'round' });
      this.headGfx.circle(21.5, -12, 2.2);
      this.headGfx.fill({ color: pal.outfitSecondary });
      return;
    }

    const bodyY = -20 - bounce + (isScared ? 4 : 0);

    // 蓬松尾巴物理摇摆
    const wagFreq = isWag || isDig ? 18 : 6.5;
    const wagAmp = isScared ? 2 : isWag || isDig ? 15 : 6;
    const tailTipX = -27 + Math.sin(this.elapsed * wagFreq) * 4;
    const tailTipY = bodyY - (isScared ? -8 : 13) + Math.cos(this.elapsed * wagFreq) * wagAmp * 0.35;

    this.backGfx.moveTo(-13, bodyY - 2);
    this.backGfx.bezierCurveTo(-24, bodyY - 12, tailTipX - 6, tailTipY - 4, tailTipX, tailTipY);
    this.backGfx.bezierCurveTo(tailTipX + 8, tailTipY + 8, -20, bodyY + 6, -12, bodyY + 4);
    this.backGfx.closePath();
    this.backGfx.fill({ color: 0xffffff });
    this.backGfx.stroke({ width: 2.0, color: pal.ink, join: 'round' });

    // 四条灵巧小腿 + 深棕小鹿蹄
    const digCycle = isDig ? Math.sin(this.elapsed * 20) * 9 : 0;
    const drawPawLeg = (hipX: number, swing: number, liftY: number, isBack: boolean) => {
      const fx = hipX + swing;
      const fy = -2 - liftY;
      this.bodyGfx.moveTo(hipX, bodyY + 5);
      this.bodyGfx.lineTo(fx, fy - 3);
      this.bodyGfx.stroke({ width: 6.2, color: pal.ink, cap: 'round' });
      this.bodyGfx.moveTo(hipX, bodyY + 5);
      this.bodyGfx.lineTo(fx, fy - 3);
      this.bodyGfx.stroke({ width: 3.4, color: isBack ? pal.skinShadow : pal.skin, cap: 'round' });
      this.bodyGfx.circle(fx, fy - 1.5, 2.6);
      this.bodyGfx.fill({ color: pal.boots });
    };

    drawPawLeg(-11, -stride * 11, Math.max(0, -stride) * 5, true);
    drawPawLeg(10, stride * 11, Math.max(0, stride) * 5, true);
    drawPawLeg(-8, stride * 11, Math.max(0, stride) * 5, false);
    drawPawLeg(12, isDig ? 8 + digCycle : -stride * 11, isDig ? Math.max(0, digCycle) : Math.max(0, -stride) * 5, false);

    // 白毛绒躯干
    this.bodyGfx.ellipse(shakeJitter * 0.6, bodyY, 18.5, 10.2);
    this.bodyGfx.fill({ color: pal.skin });
    this.bodyGfx.stroke({ width: 2.0, color: pal.ink });

    // 胸前毛领
    this.bodyGfx.moveTo(10 + shakeJitter, bodyY - 6);
    this.bodyGfx.lineTo(20 + shakeJitter, bodyY - 2);
    this.bodyGfx.lineTo(14 + shakeJitter, bodyY + 6);
    this.bodyGfx.closePath();
    this.bodyGfx.fill({ color: 0xffffff });
    this.bodyGfx.stroke({ width: 1.6, color: pal.ink, join: 'round' });

    // 头部位置（嗅探/刨爪时低头靠近地面）
    const headDrop = isSniff ? 12 + Math.sin(this.elapsed * 11) * 1.8 : isDig ? 7 : isScared ? 4 : 0;
    const headX = 16 + (isSniff ? 5 : 0) + shakeJitter;
    const headY = bodyY - 14 + headDrop;

    // 鹿耳角度（随声源/害怕垂耳/好奇竖耳动态转动！）
    const earTilt = isScared ? 0.68 : isSniff ? -0.18 : Math.sin(this.elapsed * 2.2) * 0.08;
    const drawEar = (ox: number, oy: number, back: boolean) => {
      const tipX = ox + Math.sin(earTilt - (back ? 0.35 : -0.1)) * 12;
      const tipY = oy - Math.cos(earTilt) * 14;
      this.headGfx.moveTo(ox - 4, oy);
      this.headGfx.lineTo(tipX, tipY);
      this.headGfx.lineTo(ox + 4, oy + 1);
      this.headGfx.closePath();
      this.headGfx.fill({ color: back ? pal.skinShadow : pal.skin });
      this.headGfx.stroke({ width: 1.8, color: pal.ink, join: 'round' });
      if (!back) {
        this.headGfx.moveTo(ox - 1.5, oy - 1);
        this.headGfx.lineTo(tipX * 0.7 + ox * 0.3, tipY * 0.75 + oy * 0.25);
        this.headGfx.lineTo(ox + 2, oy);
        this.headGfx.closePath();
        this.headGfx.fill({ color: pal.accent, alpha: 0.7 });
      }
    };

    drawEar(headX - 6, headY - 8, true);

    // 精致分叉小鹿角
    const drawAntler = (ax: number, ay: number, lean: number) => {
      this.headGfx.moveTo(ax, ay);
      this.headGfx.lineTo(ax + lean * 4, ay - 12);
      this.headGfx.moveTo(ax + lean * 2, ay - 6);
      this.headGfx.lineTo(ax + lean * 7.5, ay - 9.5);
      this.headGfx.stroke({ width: 2.3, color: pal.outfitPrimary, cap: 'round' });
    };
    drawAntler(headX - 3, headY - 10, -0.7);
    drawAntler(headX + 4, headY - 10, 0.7);

    // 狐狸脸轮廓
    this.headGfx.ellipse(headX, headY, 12.5, 10.5);
    this.headGfx.fill({ color: pal.skin });
    this.headGfx.stroke({ width: 2.0, color: pal.ink });

    // 俏皮小嘴吻与黑亮鼻尖
    const snoutY = headY + 2 + (isSniff ? Math.sin(this.elapsed * 22) * 0.9 : 0);
    this.headGfx.ellipse(headX + 10.5, snoutY, 6.2, 4.4);
    this.headGfx.fill({ color: pal.skin });
    this.headGfx.stroke({ width: 1.8, color: pal.ink });
    this.headGfx.ellipse(headX + 15.5, snoutY - 0.8, 2.7, 2.0);
    this.headGfx.fill({ color: pal.outfitSecondary });

    drawEar(headX - 1, headY - 8, false);

    // 枝枝大眼与微表情
    const ex = headX + 4.8;
    const ey = headY - 2.2;
    if (this.expression === 'happy' && this.blinkAmount < 0.3) {
      this.headGfx.moveTo(ex - 3.2, ey + 0.5);
      this.headGfx.quadraticCurveTo(ex, ey - 3.5, ex + 3.2, ey + 0.5);
      this.headGfx.stroke({ width: 1.9, color: pal.ink, cap: 'round' });
    } else if (this.blinkAmount > 0.6) {
      this.headGfx.moveTo(ex - 3, ey);
      this.headGfx.lineTo(ex + 3, ey);
      this.headGfx.stroke({ width: 1.8, color: pal.ink, cap: 'round' });
    } else {
      this.headGfx.ellipse(ex, ey, 3.0, 3.4);
      this.headGfx.fill({ color: pal.ink });
      this.headGfx.circle(
        ex + this.pupilOffset.x * 0.35 - 0.6,
        ey + this.pupilOffset.y * 0.35 - 1.0,
        1.05,
      );
      this.headGfx.fill({ color: 0xffffff });
    }

    // 嗅探气流小线条
    if (isSniff) {
      const pulse = Math.sin(this.elapsed * 16) * 0.5 + 0.5;
      this.frontGfx.moveTo(headX + 18, snoutY + 3);
      this.frontGfx.lineTo(headX + 23, snoutY + 5);
      this.frontGfx.moveTo(headX + 17, snoutY + 6);
      this.frontGfx.lineTo(headX + 21, snoutY + 9);
      this.frontGfx.stroke({ width: 1.4, color: pal.ink, alpha: 0.4 + pulse * 0.4, cap: 'round' });
    }
  }

  /* ------------------------------------------------------------------------ */
  /* 3. 大卫（David）：重心切换、抓背包带、雨中微抖、挠头微笑、棕卷发雀斑        */
  /* ------------------------------------------------------------------------ */

  private drawDavid(_ctx: PuppetUpdateContext): void {
    const pal = this.palette;
    const stride = this.isWalking ? Math.sin(this.walkCycle) : 0;
    const bounce = this.isWalking ? Math.abs(Math.sin(this.walkCycle)) * 3.8 : 0;
    const weightShift = this.isWalking ? 0 : Math.sin(this.elapsed * 1.15) * 2.2;
    const shiver =
      this.microAction === 'shiver_rain' || this.microAction === 'flinch_thunder'
        ? Math.sin(this.elapsed * 32) * 1.4
        : 0;
    const deepBreath = Math.sin(this.elapsed * 2.2) * 1.5;

    this.drawGroundShadow(24, 7.5);

    const hipY = -36 - bounce;
    const shoulderY = hipY - 27 + deepBreath;
    const headX = 1 + weightShift + shiver;
    const headY = shoulderY - 18 + (this.isListeningNod ? Math.sin(this.elapsed * 4.8) * 2.2 : 0);

    // 背后双肩探险背包
    this.backGfx.roundRect(-18 + weightShift + shiver, shoulderY + 1, 14, 24, 5);
    this.backGfx.fill({ color: 0x764f35 });
    this.backGfx.stroke({ width: 2.0, color: pal.ink });

    // 双腿
    const lfX = -4 + stride * 12 + weightShift * 0.4;
    const rfX = 6 - stride * 12 + weightShift * 0.4;
    for (const [fx, dark] of [
      [lfX, true],
      [rfX, false],
    ] as const) {
      this.bodyGfx.moveTo(weightShift * 0.5, hipY + 3);
      this.bodyGfx.lineTo(fx, -6);
      this.bodyGfx.stroke({ width: 7.4, color: pal.ink, cap: 'round' });
      this.bodyGfx.moveTo(weightShift * 0.5, hipY + 3);
      this.bodyGfx.lineTo(fx, -6);
      this.bodyGfx.stroke({ width: 4.2, color: dark ? 0x475244 : pal.outfitSecondary, cap: 'round' });
      this.bodyGfx.roundRect(fx - 5, -9, 13, 8.5, 3);
      this.bodyGfx.fill({ color: pal.boots });
      this.bodyGfx.stroke({ width: 1.7, color: pal.ink });
    }

    // 童子军卡其上衣
    this.bodyGfx.roundRect(-12 + weightShift + shiver, shoulderY, 24, 29, 6);
    this.bodyGfx.fill({ color: pal.outfitPrimary });
    this.bodyGfx.stroke({ width: 2.1, color: pal.ink });

    // 背包肩带
    this.bodyGfx.moveTo(-7 + weightShift + shiver, shoulderY + 1);
    this.bodyGfx.lineTo(-5 + weightShift + shiver, hipY - 1);
    this.bodyGfx.moveTo(7 + weightShift + shiver, shoulderY + 1);
    this.bodyGfx.lineTo(6 + weightShift + shiver, hipY - 1);
    this.bodyGfx.stroke({ width: 2.6, color: 0x6b452c });

    // 蓝绿童子军领巾
    this.frontGfx.moveTo(-7 + headX, shoulderY + 1);
    this.frontGfx.lineTo(9 + headX, shoulderY + 1);
    this.frontGfx.lineTo(3 + headX, shoulderY + 13);
    this.frontGfx.closePath();
    this.frontGfx.fill({ color: pal.accent });
    this.frontGfx.stroke({ width: 1.8, color: pal.ink, join: 'round' });

    // 双臂 IK（抓紧背包带 / 抱臂微抖 / 害羞挠头 / 稳住机关）
    let fTarget: Vec2 = { x: 12 - stride * 9 + weightShift, y: hipY + 2 };
    let bTarget: Vec2 = { x: -11 + stride * 9 + weightShift, y: hipY + 2 };
    if (this.microAction === 'clutch_strap') {
      fTarget = { x: 6 + weightShift, y: shoulderY + 11 };
      bTarget = { x: -5 + weightShift, y: shoulderY + 11 };
    } else if (this.microAction === 'shiver_rain') {
      fTarget = { x: -4 + shiver, y: shoulderY + 15 };
      bTarget = { x: 9 + shiver, y: shoulderY + 14 };
    } else if (this.expression === 'happy' || this.expression === 'proud') {
      fTarget = { x: -4 + headX, y: headY - 14 }; // 害羞挠头
    } else if (this.microAction === 'turn_crank') {
      fTarget = { x: 24, y: shoulderY + 8 };
      bTarget = { x: 20, y: shoulderY + 12 };
    }

    const frontArm = solveTwoBoneIK(6 + weightShift + shiver, shoulderY + 5, fTarget.x, fTarget.y, 13.5, 13, 1);
    const backArm = solveTwoBoneIK(-6 + weightShift + shiver, shoulderY + 5, bTarget.x, bTarget.y, 13.5, 13, 1);

    this.backGfx.moveTo(-6 + weightShift + shiver, shoulderY + 5);
    this.backGfx.lineTo(backArm.elbowX, backArm.elbowY);
    this.backGfx.lineTo(backArm.handX, backArm.handY);
    this.backGfx.stroke({ width: 7.4, color: pal.ink, cap: 'round', join: 'round' });
    this.backGfx.moveTo(-6 + weightShift + shiver, shoulderY + 5);
    this.backGfx.lineTo(backArm.elbowX, backArm.elbowY);
    this.backGfx.lineTo(backArm.handX, backArm.handY);
    this.backGfx.stroke({ width: 4.5, color: 0xb19264, cap: 'round', join: 'round' });

    // 头部 + 蓬松棕卷发 + 雀斑
    this.headGfx.circle(headX, headY, 16.8);
    this.headGfx.fill({ color: pal.skin });
    this.headGfx.stroke({ width: 2.1, color: pal.ink });

    this.drawExpressiveFace(this.headGfx, headX, headY, 16.8, pal, { freckles: true });

    // 蓬松多层卷发簇
    const curls = [
      [-14, -6, 7.5],
      [-9, -15, 8.8],
      [1, -17.5, 9.2],
      [11, -14, 7.8],
      [-15, 2, 5.5],
    ];
    for (const [cx, cy, r] of curls) {
      this.headGfx.circle(headX + cx, headY + cy, r);
      this.headGfx.fill({ color: pal.hairMain });
      this.headGfx.stroke({ width: 1.9, color: pal.ink });
    }

    // 前臂
    this.frontGfx.moveTo(6 + weightShift + shiver, shoulderY + 5);
    this.frontGfx.lineTo(frontArm.elbowX, frontArm.elbowY);
    this.frontGfx.lineTo(frontArm.handX, frontArm.handY);
    this.frontGfx.stroke({ width: 7.4, color: pal.ink, cap: 'round', join: 'round' });
    this.frontGfx.moveTo(6 + weightShift + shiver, shoulderY + 5);
    this.frontGfx.lineTo(frontArm.elbowX, frontArm.elbowY);
    this.frontGfx.lineTo(frontArm.handX, frontArm.handY);
    this.frontGfx.stroke({ width: 4.5, color: pal.outfitPrimary, cap: 'round', join: 'round' });
    this.frontGfx.circle(frontArm.handX, frontArm.handY, 3.4);
    this.frontGfx.fill({ color: pal.skin });
    this.frontGfx.stroke({ width: 1.5, color: pal.ink });
  }

  /* ------------------------------------------------------------------------ */
  /* 4. 芙丽达（Frida）：深棕蓬松卷发、双金发夹、翻手记本推算逻辑               */
  /* ------------------------------------------------------------------------ */

  private drawFrida(_ctx: PuppetUpdateContext): void {
    const pal = this.palette;
    const stride = this.isWalking ? Math.sin(this.walkCycle) : 0;
    const bounce = this.isWalking ? Math.abs(Math.sin(this.walkCycle)) * 3.8 : 0;
    const leanForward = this.microAction === 'inspect_close' || this.microAction === 'flip_book' ? 4 : 0;
    const breathe = Math.sin(this.elapsed * 2.3) * 1.3;

    this.drawGroundShadow(24, 7.5);

    const hipY = -36 - bounce;
    const shoulderY = hipY - 27 + breathe;
    const headX = 1 + leanForward;
    const headY = shoulderY - 18 + (this.isListeningNod ? Math.sin(this.elapsed * 5.0) * 2.2 : 0);

    // 蓬松深棕大卷发背影层
    const backPuffs = [
      [-14, -4, 10],
      [-15, 7, 9.5],
      [-7, 13, 8.5],
      [11, 5, 8.5],
    ];
    for (const [cx, cy, r] of backPuffs) {
      this.backGfx.circle(headX + cx, headY + cy, r);
      this.backGfx.fill({ color: pal.hairShadow });
      this.backGfx.stroke({ width: 1.9, color: pal.ink });
    }

    // 双腿
    for (const [fx, dark] of [
      [-4 + stride * 12, true],
      [6 - stride * 12, false],
    ] as const) {
      this.bodyGfx.moveTo(0, hipY + 3);
      this.bodyGfx.lineTo(fx, -6);
      this.bodyGfx.stroke({ width: 7.0, color: pal.ink, cap: 'round' });
      this.bodyGfx.moveTo(0, hipY + 3);
      this.bodyGfx.lineTo(fx, -6);
      this.bodyGfx.stroke({ width: 4.0, color: dark ? 0x3b4856 : pal.outfitSecondary, cap: 'round' });
      this.bodyGfx.roundRect(fx - 5, -9, 13, 8.5, 3);
      this.bodyGfx.fill({ color: pal.boots });
      this.bodyGfx.stroke({ width: 1.7, color: pal.ink });
    }

    // 童子军短裙与上衣
    this.bodyGfx.roundRect(-12 + leanForward * 0.4, shoulderY, 24, 30, 6);
    this.bodyGfx.fill({ color: pal.outfitPrimary });
    this.bodyGfx.stroke({ width: 2.1, color: pal.ink });

    // 薄荷绿童子军领巾
    this.frontGfx.moveTo(-7 + leanForward * 0.5, shoulderY + 1);
    this.frontGfx.lineTo(9 + leanForward * 0.5, shoulderY + 1);
    this.frontGfx.lineTo(3 + leanForward * 0.5, shoulderY + 13);
    this.frontGfx.closePath();
    this.frontGfx.fill({ color: pal.accent });
    this.frontGfx.stroke({ width: 1.8, color: pal.ink, join: 'round' });

    // 头部与面孔
    this.headGfx.circle(headX, headY, 16.5);
    this.headGfx.fill({ color: pal.skin });
    this.headGfx.stroke({ width: 2.0, color: pal.ink });
    this.drawExpressiveFace(this.headGfx, headX, headY, 16.5, pal);

    // 顶层卷发与双金色发夹
    const topPuffs = [
      [-11, -13, 8.5],
      [0, -17, 9.5],
      [11, -13, 8.2],
    ];
    for (const [cx, cy, r] of topPuffs) {
      this.headGfx.circle(headX + cx, headY + cy, r);
      this.headGfx.fill({ color: pal.hairMain });
      this.headGfx.stroke({ width: 1.9, color: pal.ink });
    }
    // 两枚醒目的明黄发夹
    this.headGfx.roundRect(headX - 14, headY - 12, 7.5, 3.0, 1.5);
    this.headGfx.fill({ color: pal.accentShadow });
    this.headGfx.stroke({ width: 1.2, color: pal.ink });
    this.headGfx.roundRect(headX - 11, headY - 16, 7.5, 3.0, 1.5);
    this.headGfx.fill({ color: pal.accentShadow });
    this.headGfx.stroke({ width: 1.2, color: pal.ink });

    // 双臂与翻阅手记本 / 指向思考
    const flipPage = this.microAction === 'flip_book';
    const fTarget: Vec2 = flipPage
      ? { x: 20 + Math.sin(this.elapsed * 7) * 2.5, y: shoulderY + 14 }
      : this.expression === 'happy' || this.expression === 'surprised'
        ? { x: 22, y: headY + 2 } // 竖起食指灵感动作！
        : { x: 14 - stride * 8, y: hipY + 3 };

    const frontArm = solveTwoBoneIK(6 + leanForward * 0.4, shoulderY + 5, fTarget.x, fTarget.y, 13.5, 13, 1);
    this.frontGfx.moveTo(6 + leanForward * 0.4, shoulderY + 5);
    this.frontGfx.lineTo(frontArm.elbowX, frontArm.elbowY);
    this.frontGfx.lineTo(frontArm.handX, frontArm.handY);
    this.frontGfx.stroke({ width: 7.4, color: pal.ink, cap: 'round', join: 'round' });
    this.frontGfx.moveTo(6 + leanForward * 0.4, shoulderY + 5);
    this.frontGfx.lineTo(frontArm.elbowX, frontArm.elbowY);
    this.frontGfx.lineTo(frontArm.handX, frontArm.handY);
    this.frontGfx.stroke({ width: 4.4, color: pal.outfitPrimary, cap: 'round', join: 'round' });
    this.frontGfx.circle(frontArm.handX, frontArm.handY, 3.3);
    this.frontGfx.fill({ color: pal.skin });
    this.frontGfx.stroke({ width: 1.5, color: pal.ink });

    if (flipPage) {
      // 翻开的绘本手记本
      this.frontGfx.roundRect(15, shoulderY + 9, 15, 11, 2);
      this.frontGfx.fill({ color: 0xf6e8c8 });
      this.frontGfx.stroke({ width: 1.5, color: pal.ink });
      this.frontGfx.moveTo(22.5, shoulderY + 9);
      this.frontGfx.lineTo(22.5, shoulderY + 20);
      this.frontGfx.stroke({ width: 1.2, color: pal.ink });
    }
  }

  /* ------------------------------------------------------------------------ */
  /* 5. 阿尔弗（Alfur）：微型精灵 + 绘本放大光圈 + 推眼镜 + 挥舞羽毛笔          */
  /* ------------------------------------------------------------------------ */

  private drawAlfur(_ctx: PuppetUpdateContext): void {
    const pal = this.palette;
    const hop =
      this.expression === 'surprised' || this.microAction === 'sketch_note'
        ? Math.abs(Math.sin(this.elapsed * 9.5)) * 6.5
        : Math.sin(this.elapsed * 3.4) * 1.6;

    this.drawGroundShadow(11, 3.8);

    // 标志性「绘本放大镜暖光圆环」，确保微型精灵在大场景里既精巧又清晰可读
    const ringPulse = 0.55 + Math.sin(this.elapsed * 2.8) * 0.15;
    this.backGfx.circle(0, -24 - hop * 0.3, 24);
    this.backGfx.fill({ color: 0xfff3d4, alpha: 0.16 });
    this.backGfx.circle(0, -24 - hop * 0.3, 24);
    this.backGfx.stroke({ width: 1.4, color: 0xf4cf76, alpha: ringPulse });

    const bodyY = -14 - hop;
    const headY = bodyY - 12;

    // 红色尖帽小外袍
    this.bodyGfx.moveTo(-7, bodyY + 10);
    this.bodyGfx.lineTo(0, bodyY - 4);
    this.bodyGfx.lineTo(7, bodyY + 10);
    this.bodyGfx.closePath();
    this.bodyGfx.fill({ color: pal.outfitPrimary });
    this.bodyGfx.stroke({ width: 1.6, color: pal.ink, join: 'round' });

    // 圆脸 + 小圆眼镜
    this.headGfx.circle(0, headY, 8.2);
    this.headGfx.fill({ color: pal.skin });
    this.headGfx.stroke({ width: 1.6, color: pal.ink });
    this.drawExpressiveFace(this.headGfx, 0, headY, 8.2, pal, { glasses: true, eyeScale: 0.52 });

    // 精灵红尖帽
    this.headGfx.moveTo(-9, headY - 4);
    this.headGfx.quadraticCurveTo(-2, headY - 22, 5, headY - 24);
    this.headGfx.quadraticCurveTo(8, headY - 12, 9, headY - 4);
    this.headGfx.closePath();
    this.headGfx.fill({ color: pal.outfitPrimary });
    this.headGfx.stroke({ width: 1.6, color: pal.ink, join: 'round' });

    // 推眼镜 / 挥舞羽毛笔批注
    const quillWave = Math.sin(this.elapsed * 14) * 5;
    const armX = this.microAction === 'adjust_glasses' ? 4 : 9;
    const armY = this.microAction === 'adjust_glasses' ? headY : bodyY + 1 + quillWave * 0.3;
    this.frontGfx.moveTo(4, bodyY);
    this.frontGfx.lineTo(armX, armY);
    this.frontGfx.stroke({ width: 2.2, color: pal.ink, cap: 'round' });

    // 鹅毛笔
    this.frontGfx.moveTo(armX, armY);
    this.frontGfx.lineTo(armX + 8, armY - 12 + quillWave * 0.4);
    this.frontGfx.stroke({ width: 1.6, color: 0xfff8e6, cap: 'round' });
    this.frontGfx.ellipse(armX + 6, armY - 9 + quillWave * 0.3, 3.2, 6.2);
    this.frontGfx.fill({ color: 0xfff6e0 });
    this.frontGfx.stroke({ width: 1.1, color: pal.ink });
  }

  /* ------------------------------------------------------------------------ */
  /* 6. 妈妈乔安娜（Mom）：温柔长发、暖紫毛衣、米色围巾                          */
  /* ------------------------------------------------------------------------ */

  private drawMom(_ctx: PuppetUpdateContext): void {
    const pal = this.palette;
    const breathe = Math.sin(this.elapsed * 2.0) * 1.4;
    this.drawGroundShadow(28, 8.2);

    const hipY = -48;
    const shoulderY = hipY - 38 + breathe;
    const headY = shoulderY - 20 + (this.isListeningNod ? Math.sin(this.elapsed * 4.2) * 2.2 : 0);

    // 背后温柔长棕发
    this.backGfx.roundRect(-17, headY - 8, 30, 44, 14);
    this.backGfx.fill({ color: pal.hairShadow });
    this.backGfx.stroke({ width: 2.1, color: pal.ink });

    // 长裤与短靴
    for (const fx of [-6, 7]) {
      this.bodyGfx.moveTo(fx * 0.4, hipY + 2);
      this.bodyGfx.lineTo(fx, -6);
      this.bodyGfx.stroke({ width: 8.6, color: pal.ink, cap: 'round' });
      this.bodyGfx.moveTo(fx * 0.4, hipY + 2);
      this.bodyGfx.lineTo(fx, -6);
      this.bodyGfx.stroke({ width: 5.2, color: pal.outfitSecondary, cap: 'round' });
      this.bodyGfx.roundRect(fx - 5, -9, 14, 8.5, 3);
      this.bodyGfx.fill({ color: pal.boots });
      this.bodyGfx.stroke({ width: 1.8, color: pal.ink });
    }

    // 暖紫针织长毛衣
    this.bodyGfx.roundRect(-15, shoulderY, 30, 44, 9);
    this.bodyGfx.fill({ color: pal.outfitPrimary });
    this.bodyGfx.stroke({ width: 2.1, color: pal.ink });

    // 米色温暖围巾
    this.frontGfx.roundRect(-13, shoulderY - 2, 26, 11, 5);
    this.frontGfx.fill({ color: pal.accent });
    this.frontGfx.stroke({ width: 1.9, color: pal.ink });
    this.frontGfx.roundRect(2, shoulderY + 6, 9, 20, 3.5);
    this.frontGfx.fill({ color: pal.accent });
    this.frontGfx.stroke({ width: 1.7, color: pal.ink });

    // 头部与柔和五官
    this.headGfx.circle(1, headY, 17.5);
    this.headGfx.fill({ color: pal.skin });
    this.headGfx.stroke({ width: 2.1, color: pal.ink });
    this.drawExpressiveFace(this.headGfx, 1, headY, 17.5, pal);

    // 侧分长棕发刘海
    this.headGfx.moveTo(-16, headY + 4);
    this.headGfx.bezierCurveTo(-19, headY - 15, -4, headY - 23, 14, headY - 16);
    this.headGfx.quadraticCurveTo(6, headY - 10, -3, headY - 8);
    this.headGfx.quadraticCurveTo(-11, headY - 8, -14, headY + 4);
    this.headGfx.closePath();
    this.headGfx.fill({ color: pal.hairMain });
    this.headGfx.stroke({ width: 1.9, color: pal.ink, join: 'round' });

    // 柔和交叠双臂
    const warmLift = this.microAction === 'warm_hands' ? -8 : 0;
    const arm = solveTwoBoneIK(8, shoulderY + 8, 16, shoulderY + 28 + warmLift, 16, 15, 1);
    this.frontGfx.moveTo(8, shoulderY + 8);
    this.frontGfx.lineTo(arm.elbowX, arm.elbowY);
    this.frontGfx.lineTo(arm.handX, arm.handY);
    this.frontGfx.stroke({ width: 8.2, color: pal.ink, cap: 'round', join: 'round' });
    this.frontGfx.moveTo(8, shoulderY + 8);
    this.frontGfx.lineTo(arm.elbowX, arm.elbowY);
    this.frontGfx.lineTo(arm.handX, arm.handY);
    this.frontGfx.stroke({ width: 5.0, color: pal.outfitPrimary, cap: 'round', join: 'round' });
    this.frontGfx.circle(arm.handX, arm.handY, 3.6);
    this.frontGfx.fill({ color: pal.skin });
    this.frontGfx.stroke({ width: 1.5, color: pal.ink });
  }

  /* ------------------------------------------------------------------------ */
  /* 7. 小石巨魔（Baby Troll）：惊吓缩成石球偷瞄 → 暖光下舒展好奇哼歌            */
  /* ------------------------------------------------------------------------ */

  private drawBabyTroll(_ctx: PuppetUpdateContext): void {
    const pal = this.palette;
    const curled = this.microAction === 'flinch_thunder' || this.expression === 'scared';
    const peeking = this.microAction === 'troll_peek';
    const humming = this.microAction === 'troll_hum' || this.expression === 'happy';
    const sway = humming ? Math.sin(this.elapsed * 3.8) * 4.5 : 0;
    const breathe = Math.sin(this.elapsed * 2.1) * 1.6;

    this.drawGroundShadow(curled ? 28 : 26, 8);

    if (curled) {
      // 惊吓缩成一颗圆润青灰石球，只露出一双大眼胆怯偷瞄！
      const tremble = Math.sin(this.elapsed * 28) * 1.2;
      this.bodyGfx.ellipse(tremble, -21, 25, 21);
      this.bodyGfx.fill({ color: pal.skin });
      this.bodyGfx.stroke({ width: 2.3, color: pal.ink });

      // 额顶苔藓
      this.bodyGfx.ellipse(tremble - 4, -39, 13, 6);
      this.bodyGfx.fill({ color: pal.hairMain });
      this.bodyGfx.stroke({ width: 1.8, color: pal.ink });

      // 偷瞄大眼
      for (const ex of [-4, 8]) {
        this.headGfx.circle(ex + tremble, -23, 4.4);
        this.headGfx.fill({ color: 0xfff8e2 });
        this.headGfx.stroke({ width: 1.6, color: pal.ink });
        this.headGfx.circle(ex + tremble + this.pupilOffset.x * 0.5, -23 + this.pupilOffset.y * 0.4, 2.0);
        this.headGfx.fill({ color: pal.ink });
      }
      return;
    }

    const bodyY = -26 + breathe + (peeking ? 4 : 0);

    // 粗壮可爱石脚
    for (const fx of [-11, 11]) {
      this.bodyGfx.roundRect(fx - 6, -12, 12, 12, 5);
      this.bodyGfx.fill({ color: pal.skinShadow });
      this.bodyGfx.stroke({ width: 2.0, color: pal.ink });
    }

    // 圆润青灰石身
    this.bodyGfx.ellipse(sway * 0.4, bodyY, 24, 23 - breathe * 0.4);
    this.bodyGfx.fill({ color: pal.skin });
    this.bodyGfx.stroke({ width: 2.3, color: pal.ink });

    // 圆石大鼻子（北欧巨魔特征）
    this.headGfx.ellipse(14 + sway * 0.6, bodyY - 2, 10, 7.5);
    this.headGfx.fill({ color: pal.skinShadow });
    this.headGfx.stroke({ width: 2.0, color: pal.ink });

    // 头顶青翠苔藓与小嫩芽
    this.headGfx.ellipse(-3 + sway * 0.5, bodyY - 22, 16, 7);
    this.headGfx.fill({ color: pal.hairMain });
    this.headGfx.stroke({ width: 1.8, color: pal.ink });

    // 标志性清澈大眼
    for (const ex of [-4, 8]) {
      const cx = ex + sway * 0.6;
      const cy = bodyY - 7;
      if (humming && this.blinkAmount < 0.3) {
        this.headGfx.moveTo(cx - 4, cy);
        this.headGfx.quadraticCurveTo(cx, cy - 4.5, cx + 4, cy);
        this.headGfx.stroke({ width: 2.1, color: pal.ink, cap: 'round' });
      } else {
        this.headGfx.circle(cx, cy, 4.8);
        this.headGfx.fill({ color: 0xfff8e2 });
        this.headGfx.stroke({ width: 1.7, color: pal.ink });
        this.headGfx.circle(cx + this.pupilOffset.x * 0.6, cy + this.pupilOffset.y * 0.5, 2.3);
        this.headGfx.fill({ color: pal.ink });
        this.headGfx.circle(cx - 1.0, cy - 1.2, 0.9);
        this.headGfx.fill({ color: 0xffffff });
      }
    }

    // 哼歌或腼腆微笑小嘴
    if (humming) {
      this.headGfx.circle(5 + sway * 0.6, bodyY + 6, 3.2);
      this.headGfx.fill({ color: 0x454e4d });
      this.headGfx.stroke({ width: 1.5, color: pal.ink });
    } else {
      this.headGfx.moveTo(-1 + sway * 0.6, bodyY + 6);
      this.headGfx.quadraticCurveTo(4 + sway * 0.6, bodyY + 9, 9 + sway * 0.6, bodyY + 6);
      this.headGfx.stroke({ width: 1.7, color: pal.ink, cap: 'round' });
    }

    // 小石臂（好奇伸展）
    const reach = humming ? Math.sin(this.elapsed * 3.8) * 6 : peeking ? -4 : 0;
    this.frontGfx.moveTo(-16, bodyY);
    this.frontGfx.quadraticCurveTo(-24, bodyY + 8, -18, bodyY + 14 + reach * 0.4);
    this.frontGfx.stroke({ width: 9, color: pal.ink, cap: 'round' });
    this.frontGfx.moveTo(-16, bodyY);
    this.frontGfx.quadraticCurveTo(-24, bodyY + 8, -18, bodyY + 14 + reach * 0.4);
    this.frontGfx.stroke({ width: 5.8, color: pal.skin, cap: 'round' });
  }

  /* ------------------------------------------------------------------------ */
  /* 8. 巨魔妈妈（Troll Mother）：巍峨慈爱古老石巨魔、摇曳蕨草、温和呼吸        */
  /* ------------------------------------------------------------------------ */

  private drawTrollMother(_ctx: PuppetUpdateContext): void {
    const pal = this.palette;
    const breathe = Math.sin(this.elapsed * 1.25) * 2.5;
    const sway = Math.sin(this.elapsed * 1.1) * 2.5;

    this.drawGroundShadow(62, 16);

    // 沉稳岩石巨足
    for (const fx of [-26, 26]) {
      this.bodyGfx.roundRect(fx - 15, -24, 30, 24, 10);
      this.bodyGfx.fill({ color: pal.skinShadow });
      this.bodyGfx.stroke({ width: 2.8, color: pal.ink });
    }

    // 巍峨慈爱石躯
    this.bodyGfx.ellipse(sway * 0.3, -72 + breathe, 54, 58 - breathe * 0.4);
    this.bodyGfx.fill({ color: pal.skin });
    this.bodyGfx.stroke({ width: 3.0, color: pal.ink });

    // 古老头部与温柔大鼻
    const headY = -126 + breathe * 1.2;
    this.headGfx.ellipse(4 + sway * 0.5, headY, 34, 28);
    this.headGfx.fill({ color: pal.skin });
    this.headGfx.stroke({ width: 2.8, color: pal.ink });

    this.headGfx.ellipse(26 + sway * 0.5, headY + 4, 16, 12);
    this.headGfx.fill({ color: pal.skinShadow });
    this.headGfx.stroke({ width: 2.4, color: pal.ink });

    // 头顶摇曳蕨草与古苔冠
    const fernWave = Math.sin(this.elapsed * 1.8) * 4;
    this.headGfx.ellipse(-2 + sway * 0.5, headY - 24, 26, 10);
    this.headGfx.fill({ color: pal.hairMain });
    this.headGfx.stroke({ width: 2.2, color: pal.ink });
    this.headGfx.moveTo(-6, headY - 30);
    this.headGfx.quadraticCurveTo(-14 + fernWave, headY - 48, -2 + fernWave, headY - 54);
    this.headGfx.moveTo(6, headY - 30);
    this.headGfx.quadraticCurveTo(16 + fernWave, headY - 46, 22 + fernWave, headY - 42);
    this.headGfx.stroke({ width: 3.0, color: pal.hairHighlight, cap: 'round' });

    // 慈爱弯眼与温暖微笑
    for (const ex of [-4, 14]) {
      const cx = ex + sway * 0.5;
      const cy = headY - 5;
      if (this.expression === 'warm' || this.expression === 'happy' || this.blinkAmount > 0.5) {
        this.headGfx.moveTo(cx - 5.5, cy + 1);
        this.headGfx.quadraticCurveTo(cx, cy - 5, cx + 5.5, cy + 1);
        this.headGfx.stroke({ width: 2.4, color: pal.ink, cap: 'round' });
      } else {
        this.headGfx.circle(cx, cy, 5.2);
        this.headGfx.fill({ color: 0xfff5d6 });
        this.headGfx.stroke({ width: 1.9, color: pal.ink });
        this.headGfx.circle(cx + this.pupilOffset.x * 0.5, cy + this.pupilOffset.y * 0.4, 2.5);
        this.headGfx.fill({ color: pal.ink });
      }
    }
    this.headGfx.moveTo(0 + sway * 0.5, headY + 13);
    this.headGfx.quadraticCurveTo(10 + sway * 0.5, headY + 19, 20 + sway * 0.5, headY + 12);
    this.headGfx.stroke({ width: 2.2, color: pal.ink, cap: 'round' });
  }

  /* ------------------------------------------------------------------------ */
  /* 9. 沃夫（Woff）：浮空暖云毛团、摇摆圆耳、吐出微光小气泡                    */
  /* ------------------------------------------------------------------------ */

  private drawWoff(ctx: PuppetUpdateContext): void {
    const pal = this.palette;
    const floatY = -74 + Math.sin(this.elapsed * 2.4) * 11;
    const squash = Math.sin(this.elapsed * 2.4) * 0.06;

    // 地面柔和浮空投射影
    this.drawGroundShadow(22 - squash * 30, 5.5);

    // 吐出可爱透明小气泡
    if (!ctx.reducedMotion && Math.random() < ctx.dt * 1.5 && this.woffBubbles.length < 6) {
      this.woffBubbles.push({
        x: 24,
        y: floatY + 4,
        r: 2.5 + Math.random() * 3.5,
        age: 0,
        maxAge: 1.6 + Math.random() * 0.9,
      });
    }
    for (let i = this.woffBubbles.length - 1; i >= 0; i -= 1) {
      const b = this.woffBubbles[i];
      b.age += ctx.dt;
      b.x += 18 * ctx.dt;
      b.y -= 24 * ctx.dt;
      if (b.age >= b.maxAge) {
        this.woffBubbles.splice(i, 1);
        continue;
      }
      const alpha = (1 - b.age / b.maxAge) * 0.65;
      this.frontGfx.circle(b.x, b.y, b.r);
      this.frontGfx.fill({ color: 0xf7fbff, alpha: alpha * 0.35 });
      this.frontGfx.stroke({ width: 1.2, color: 0xfff8e6, alpha });
    }

    // 蓬松尾毛
    const tailWag = Math.sin(this.elapsed * 5.2) * 4;
    this.backGfx.ellipse(-28, floatY + 2 + tailWag * 0.4, 14, 9);
    this.backGfx.fill({ color: pal.hairShadow });
    this.backGfx.stroke({ width: 2.0, color: pal.ink });

    // 圆滚滚毛茸茸云团身体
    this.bodyGfx.ellipse(0, floatY, 29 * (1 + squash), 23 * (1 - squash));
    this.bodyGfx.fill({ color: pal.skin });
    this.bodyGfx.stroke({ width: 2.2, color: pal.ink });

    // 毛茸茸高亮暖腹
    this.bodyGfx.ellipse(6, floatY + 5, 16, 11);
    this.bodyGfx.fill({ color: pal.accent, alpha: 0.7 });

    // 灵动小圆耳
    const earBob = Math.sin(this.elapsed * 4.4) * 2.5;
    this.headGfx.circle(-8, floatY - 19 + earBob, 7.5);
    this.headGfx.fill({ color: pal.hairMain });
    this.headGfx.stroke({ width: 1.9, color: pal.ink });
    this.headGfx.circle(10, floatY - 19 - earBob, 7.5);
    this.headGfx.fill({ color: pal.hairMain });
    this.headGfx.stroke({ width: 1.9, color: pal.ink });

    // 温柔黑豆眼与可爱小 O 嘴
    for (const ex of [6, 17]) {
      this.headGfx.circle(ex, floatY - 3, 2.7);
      this.headGfx.fill({ color: pal.ink });
      this.headGfx.circle(ex - 0.8, floatY - 4, 0.9);
      this.headGfx.fill({ color: 0xffffff });
    }
    this.headGfx.ellipse(14, floatY + 5, 2.8, 3.2);
    this.headGfx.fill({ color: 0x7b4c3d });
    this.headGfx.stroke({ width: 1.4, color: pal.ink });
  }

  /* ------------------------------------------------------------------------ */
  /* 头顶极简手绘涂鸦微气泡（绝不生硬弹窗，保持绘本沉浸感）                      */
  /* ------------------------------------------------------------------------ */

  private drawThoughtBubble(): void {
    if (!this.bubbleIcon) return;

    const pIn = Math.min(1, this.bubbleAge / 0.24);
    const pOut = Math.min(1, Math.max(0, (this.bubbleDuration - this.bubbleAge) / 0.35));
    const popScale = pIn < 1 ? 0.5 + 0.58 * Math.sin(pIn * Math.PI * 0.65) : 1;
    const alpha = Math.min(1, pIn * 1.4) * pOut;
    if (alpha <= 0.02) return;

    const baseHeight =
      (this.characterId === 'twig'
        ? -62
        : this.characterId === 'alfur'
          ? -58
          : this.characterId === 'trollMother'
            ? -184
            : this.characterId === 'babyTroll'
              ? -74
              : this.characterId === 'woff'
                ? -118
                : this.characterId === 'mom'
                  ? -134
                  : -116) * this.visualScale;
    const bob = Math.sin(this.elapsed * 4.2) * 2.6;
    const bx = 0;
    const by = baseHeight + bob;
    const r = 17.5 * popScale;

    // 羊皮纸云朵气泡主体
    this.bubbleGfx.circle(bx, by, r);
    this.bubbleGfx.fill({ color: 0xfbf3e0, alpha: 0.95 * alpha });
    this.bubbleGfx.stroke({ width: 1.9, color: 0x452d22, alpha });

    // 底部小圆点尾巴
    this.bubbleGfx.circle(bx - 3, by + r + 4.5, 3.1 * popScale);
    this.bubbleGfx.fill({ color: 0xfbf3e0, alpha: 0.92 * alpha });
    this.bubbleGfx.stroke({ width: 1.4, color: 0x452d22, alpha });

    const ink = 0x3b261d;
    const s = popScale;

    switch (this.bubbleIcon) {
      case 'exclamation':
        this.bubbleGfx.moveTo(bx, by - 7.5 * s);
        this.bubbleGfx.lineTo(bx, by + 1.8 * s);
        this.bubbleGfx.stroke({ width: 2.8, color: 0xc94f3d, alpha, cap: 'round' });
        this.bubbleGfx.circle(bx, by + 6.2 * s, 1.9 * s);
        this.bubbleGfx.fill({ color: 0xc94f3d, alpha });
        break;
      case 'question':
        this.bubbleGfx.arc(bx, by - 3.5 * s, 4.2 * s, Math.PI, Math.PI * 2.25);
        this.bubbleGfx.lineTo(bx, by + 2.2 * s);
        this.bubbleGfx.stroke({ width: 2.3, color: 0x356982, alpha, cap: 'round' });
        this.bubbleGfx.circle(bx, by + 6.4 * s, 1.7 * s);
        this.bubbleGfx.fill({ color: 0x356982, alpha });
        break;
      case 'gear': {
        this.bubbleGfx.circle(bx, by, 5.2 * s);
        this.bubbleGfx.stroke({ width: 2.2, color: 0xb67d2d, alpha });
        for (let k = 0; k < 6; k += 1) {
          const ang = (Math.PI * 2 * k) / 6 + this.elapsed * 1.4;
          this.bubbleGfx.moveTo(bx + Math.cos(ang) * 5.2 * s, by + Math.sin(ang) * 5.2 * s);
          this.bubbleGfx.lineTo(bx + Math.cos(ang) * 8.2 * s, by + Math.sin(ang) * 8.2 * s);
        }
        this.bubbleGfx.stroke({ width: 2.1, color: 0xb67d2d, alpha, cap: 'round' });
        break;
      }
      case 'music':
        this.bubbleGfx.circle(bx - 3.5 * s, by + 4.5 * s, 2.7 * s);
        this.bubbleGfx.fill({ color: 0x567f78, alpha });
        this.bubbleGfx.circle(bx + 4.5 * s, by + 2.5 * s, 2.7 * s);
        this.bubbleGfx.fill({ color: 0x567f78, alpha });
        this.bubbleGfx.moveTo(bx - 1.2 * s, by + 4 * s);
        this.bubbleGfx.lineTo(bx - 1.2 * s, by - 5.5 * s);
        this.bubbleGfx.lineTo(bx + 6.8 * s, by - 7.5 * s);
        this.bubbleGfx.lineTo(bx + 6.8 * s, by + 2 * s);
        this.bubbleGfx.stroke({ width: 2.0, color: 0x567f78, alpha, cap: 'round', join: 'round' });
        break;
      case 'bulb':
        this.bubbleGfx.circle(bx, by - 2.2 * s, 5.4 * s);
        this.bubbleGfx.fill({ color: 0xf7cf60, alpha });
        this.bubbleGfx.stroke({ width: 1.5, color: ink, alpha });
        this.bubbleGfx.roundRect(bx - 2.6 * s, by + 3.2 * s, 5.2 * s, 3.6 * s, 1.2);
        this.bubbleGfx.fill({ color: 0x8f887d, alpha });
        break;
      case 'heart':
        this.bubbleGfx.circle(bx - 3.2 * s, by - 2 * s, 3.6 * s);
        this.bubbleGfx.circle(bx + 3.2 * s, by - 2 * s, 3.6 * s);
        this.bubbleGfx.moveTo(bx - 6.6 * s, by - 0.5 * s);
        this.bubbleGfx.lineTo(bx, by + 6.8 * s);
        this.bubbleGfx.lineTo(bx + 6.6 * s, by - 0.5 * s);
        this.bubbleGfx.closePath();
        this.bubbleGfx.fill({ color: 0xd96152, alpha });
        break;
      case 'warmth':
        this.bubbleGfx.moveTo(bx, by - 8 * s);
        this.bubbleGfx.quadraticCurveTo(bx + 6.5 * s, by, bx, by + 7 * s);
        this.bubbleGfx.quadraticCurveTo(bx - 6.5 * s, by, bx, by - 8 * s);
        this.bubbleGfx.fill({ color: 0xee893b, alpha });
        this.bubbleGfx.circle(bx, by + 2 * s, 2.6 * s);
        this.bubbleGfx.fill({ color: 0xffe48b, alpha });
        break;
      case 'rain':
        this.bubbleGfx.moveTo(bx, by - 7.5 * s);
        this.bubbleGfx.quadraticCurveTo(bx + 5.5 * s, by + 1 * s, bx, by + 6.8 * s);
        this.bubbleGfx.quadraticCurveTo(bx - 5.5 * s, by + 1 * s, bx, by - 7.5 * s);
        this.bubbleGfx.fill({ color: 0x5c96b8, alpha });
        break;
      case 'paw':
        this.bubbleGfx.circle(bx, by + 2.5 * s, 3.6 * s);
        this.bubbleGfx.circle(bx - 4.5 * s, by - 2.6 * s, 1.8 * s);
        this.bubbleGfx.circle(bx, by - 4.8 * s, 1.8 * s);
        this.bubbleGfx.circle(bx + 4.5 * s, by - 2.6 * s, 1.8 * s);
        this.bubbleGfx.fill({ color: 0x855a44, alpha });
        break;
      case 'sweat':
        this.bubbleGfx.moveTo(bx - 2 * s, by - 6.5 * s);
        this.bubbleGfx.quadraticCurveTo(bx + 3 * s, by + 1 * s, bx - 2 * s, by + 6 * s);
        this.bubbleGfx.quadraticCurveTo(bx - 7 * s, by + 1 * s, bx - 2 * s, by - 6.5 * s);
        this.bubbleGfx.fill({ color: 0x73b0d4, alpha });
        this.bubbleGfx.circle(bx + 4.8 * s, by - 2.5 * s, 2.0 * s);
        this.bubbleGfx.fill({ color: 0x73b0d4, alpha });
        break;
      case 'zzz':
        this.bubbleGfx.moveTo(bx - 5 * s, by - 4 * s);
        this.bubbleGfx.lineTo(bx + 2 * s, by - 4 * s);
        this.bubbleGfx.lineTo(bx - 5 * s, by + 4 * s);
        this.bubbleGfx.lineTo(bx + 3 * s, by + 4 * s);
        this.bubbleGfx.stroke({ width: 2.1, color: 0x5a6d85, alpha, cap: 'round', join: 'round' });
        break;
      case 'sparkle':
      default:
        this.bubbleGfx.moveTo(bx, by - 7.5 * s);
        this.bubbleGfx.lineTo(bx, by + 7.5 * s);
        this.bubbleGfx.moveTo(bx - 7.5 * s, by);
        this.bubbleGfx.lineTo(bx + 7.5 * s, by);
        this.bubbleGfx.stroke({ width: 2.1, color: 0xe3a835, alpha, cap: 'round' });
        break;
    }
  }
}
