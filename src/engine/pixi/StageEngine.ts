/**
 * 《希尔达：黄昏的回声·归途 V5.0》PixiJS 8 (WebGPU 优先 / WebGL2 无缝降级) 2.5D 绘本舞台主引擎
 *
 * 6 层视差架构：
 *   1. skyLayer         (0.15x) — 北欧水粉渐进天空与远景氛围底色
 *   2. farLayer         (0.35x) — 远景剪影与远景动态道具
 *   3. midLayer         (1.00x) — 主场景高清 WebP 水粉背景 + WaterRippleLayer + 中景动态机关
 *   4. interactiveLayer (1.00x, Y-Sort) — 全 9 角色木偶骨骼、交互层实时动态机关、脚步标点
 *   5. fgLayer          (1.22x) — 前景景深遮挡层 + 手绘粉笔热点光环 + 按 H 水彩星光显露
 *   6. lightingFxLayer  (1.00x) — DynamicLightLayer + GodRayLayer + ParticleSystem
 */

import { Application, Assets, Container, Graphics, Sprite, Texture } from 'pixi.js';
import {
  STAGE_HEIGHT,
  STAGE_WIDTH,
  type AmbientPropDef,
  type CharacterId,
  type CursorKind,
  type DialogueLine,
  type ExitDef,
  type ExpressionId,
  type Facing,
  type HotspotDef,
  type ItemId,
  type MicroActionId,
  type SceneDef,
  type ThoughtBubbleIcon,
  type Vec2,
} from '../../state/types';
import { soundscapeEngine } from '../audio/SoundscapeEngine';
import { NavMesh, distance } from '../nav/NavMesh';
import { CameraController } from './CameraController';
import { CharacterMicroLife, type AmbientNoiseKind } from './CharacterMicroLife';
import { ParticleSystem } from './ParticleSystem';
import { PuppetRenderer } from './PuppetRenderer';
import {
  DynamicLightLayer,
  GodRayLayer,
  StorybookPaperFilter,
  WaterRippleLayer,
  parseHexColor,
} from './Shaders';

/* -------------------------------------------------------------------------- */
/* 公共交互回调与状态同步契约（供 React App / HUD 层挂载调用）                  */
/* -------------------------------------------------------------------------- */

export interface StageHoverInfo {
  kind: 'hotspot' | 'exit' | 'walkable' | 'none';
  id?: string;
  label?: string;
  cursor: CursorKind;
  worldPos: Vec2;
  screenPos: Vec2;
}

export interface StageEngineCallbacks {
  onHotspotInteract?: (hotspot: HotspotDef) => void;
  onExitInteract?: (exit: ExitDef) => void;
  onHoverChange?: (info: StageHoverInfo) => void;
  onPlayerMove?: (pos: Vec2, facing: Facing) => void;
  onCharacterExpressionChange?: (
    characterId: CharacterId,
    expression: ExpressionId,
    microAction: MicroActionId,
    bubbleIcon?: ThoughtBubbleIcon,
  ) => void;
  onRendererReady?: (backend: 'webgpu' | 'webgl') => void;
}

export interface StageSyncPayload {
  flags: Record<string, boolean>;
  solvedPuzzles?: Record<string, boolean>;
  inventory?: ItemId[];
  selectedItemId?: ItemId | null;
  activeDialogue?: DialogueLine | null;
  hotspotPulseUntil?: number;
  focusInspectMode?: boolean;
  reducedMotion?: boolean;
}

export interface StageSceneLoadOptions {
  spawn?: Vec2;
  facing?: Facing;
  flags?: Record<string, boolean>;
  solvedPuzzles?: Record<string, boolean>;
  inventory?: ItemId[];
  preloadAssets?: string[];
}

/* -------------------------------------------------------------------------- */
/* 自定义绘本 SVG 光标映射（放大镜/齿轮/抓手/脚步/对话/门廊箭头/道具使用）      */
/* -------------------------------------------------------------------------- */

function makeSvgCursor(svgBody: string, hotX = 16, hotY = 16): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${svgBody}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${hotX} ${hotY}, pointer`;
}

const CURSOR_MAP: Record<CursorKind, string> = {
  default: 'default',
  walk: makeSvgCursor(
    `<circle cx="16" cy="16" r="10" fill="%23fbf3e0" fill-opacity="0.88" stroke="%233b261d" stroke-width="2"/><circle cx="16" cy="16" r="3.5" fill="%23d95b43"/>`,
  ),
  inspect: makeSvgCursor(
    `<circle cx="13" cy="13" r="8" fill="%23fbf3e0" fill-opacity="0.9" stroke="%233b261d" stroke-width="2.2"/><path d="M19 19 L27 27" stroke="%233b261d" stroke-width="3.2" stroke-linecap="round"/><circle cx="11" cy="11" r="2.2" fill="%2376b8ca" fill-opacity="0.7"/>`,
    13,
    13,
  ),
  pickup: makeSvgCursor(
    `<circle cx="16" cy="16" r="12" fill="%23fbf3e0" fill-opacity="0.9" stroke="%233b261d" stroke-width="2"/><path d="M11 17 V12 a1.5 1.5 0 0 1 3 0 V15 M14 15 V10.5 a1.5 1.5 0 0 1 3 0 V15 M17 15 V11.5 a1.5 1.5 0 0 1 3 0 V18 a5 5 0 0 1 -5 5 h-1 a5 5 0 0 1 -4 -3 l-2 -3 a1.4 1.4 0 0 1 2.2 -1.7" fill="%23f4cfa9" stroke="%233b261d" stroke-width="1.6" stroke-linejoin="round"/>`,
  ),
  gear: makeSvgCursor(
    `<circle cx="16" cy="16" r="11" fill="%23fbf3e0" fill-opacity="0.92" stroke="%233b261d" stroke-width="2"/><circle cx="16" cy="16" r="5" fill="none" stroke="%23c78d32" stroke-width="2.6"/><path d="M16 7 v3 M16 22 v3 M7 16 h3 M22 16 h3 M9.8 9.8 l2.2 2.2 M20 20 l2.2 2.2 M22.2 9.8 l-2.2 2.2 M12 20 l-2.2 2.2" stroke="%23c78d32" stroke-width="2.2" stroke-linecap="round"/>`,
  ),
  talk: makeSvgCursor(
    `<path d="M6 14 a9 8 0 1 1 18 0 a9 8 0 0 1 -11 7.6 L7 25 l1.8 -4.4 A7.8 7.8 0 0 1 6 14 Z" fill="%23fbf3e0" stroke="%233b261d" stroke-width="2" stroke-linejoin="round"/><circle cx="11.5" cy="14" r="1.4" fill="%233b261d"/><circle cx="15" cy="14" r="1.4" fill="%233b261d"/><circle cx="18.5" cy="14" r="1.4" fill="%233b261d"/>`,
  ),
  exit_left: makeSvgCursor(
    `<circle cx="16" cy="16" r="12" fill="%23fbf3e0" fill-opacity="0.92" stroke="%233b261d" stroke-width="2"/><path d="M21 16 H11 M15 11 L10 16 L15 21" fill="none" stroke="%23c94f3d" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  ),
  exit_right: makeSvgCursor(
    `<circle cx="16" cy="16" r="12" fill="%23fbf3e0" fill-opacity="0.92" stroke="%233b261d" stroke-width="2"/><path d="M11 16 H21 M17 11 L22 16 L17 21" fill="none" stroke="%23c94f3d" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  ),
  exit_up: makeSvgCursor(
    `<circle cx="16" cy="16" r="12" fill="%23fbf3e0" fill-opacity="0.92" stroke="%233b261d" stroke-width="2"/><path d="M16 21 V11 M11 15 L16 10 L21 15" fill="none" stroke="%23c94f3d" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  ),
  exit_down: makeSvgCursor(
    `<circle cx="16" cy="16" r="12" fill="%23fbf3e0" fill-opacity="0.92" stroke="%233b261d" stroke-width="2"/><path d="M16 11 V21 M11 17 L16 22 L21 17" fill="none" stroke="%23c94f3d" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  ),
  use_item: makeSvgCursor(
    `<circle cx="16" cy="16" r="12" fill="%23fff0c2" fill-opacity="0.94" stroke="%233b261d" stroke-width="2"/><path d="M16 8 L18.2 13.8 L24 16 L18.2 18.2 L16 24 L13.8 18.2 L8 16 L13.8 13.8 Z" fill="%23d95b43"/>`,
  ),
};

/* -------------------------------------------------------------------------- */
/* 动态世界道具视觉节点（确保机关状态变化在主场景里 100% 实时可见）             */
/* -------------------------------------------------------------------------- */

interface DynamicPropNode {
  def: AmbientPropDef;
  gfx: Graphics;
  progress: number; // 0 -> 1 平滑过渡状态
  spinAngle: number;
}

interface WalkMarker {
  x: number;
  y: number;
  age: number;
  maxAge: number;
}

/* -------------------------------------------------------------------------- */
/* StageEngine 主类                                                            */
/* -------------------------------------------------------------------------- */

export class StageEngine {
  private app: Application | null = null;
  private host: HTMLElement | null = null;
  private callbacks: StageEngineCallbacks;
  private destroyed = false;
  private mounted = false;

  // 根容器与 6 层视差舞台
  private stageRoot = new Container();
  private skyLayer = new Container();
  private farLayer = new Container();
  private midLayer = new Container();
  private interactiveLayer = new Container();
  private fgLayer = new Container();
  private lightingFxLayer = new Container();

  // 背景与渐进北欧水粉兜底图层
  private fallbackSkyGfx = new Graphics();
  private fallbackFarGfx = new Graphics();
  private fallbackMidGfx = new Graphics();
  private backgroundSprite: Sprite | null = null;
  private foregroundSprite: Sprite | null = null;
  private fgVignetteBranches = new Graphics();
  private hotspotOverlayGfx = new Graphics();
  private walkMarkerGfx = new Graphics();

  // 核心视觉与动画子系统
  private paperFilter: StorybookPaperFilter | null = null;
  private dynamicLights = new DynamicLightLayer();
  private godRays = new GodRayLayer();
  private waterRipples = new WaterRippleLayer();
  private particles: ParticleSystem;
  private camera = new CameraController();
  private microLife: CharacterMicroLife;

  // 场景数据与运行时状态
  private currentScene: SceneDef | null = null;
  private navMesh: NavMesh | null = null;
  private puppets = new Map<CharacterId, PuppetRenderer>();
  private propNodes: DynamicPropNode[] = [];
  private textureCache = new Map<string, Texture>();
  private sceneLoadToken = 0;

  // 寻路与脚步状态
  private playerPath: Vec2[] = [];
  private pathIndex = 0;
  private pendingArrivalAction: (() => void) | null = null;
  private footstepAccum = 0;
  private walkMarkers: WalkMarker[] = [];

  // 同步的游戏状态快照
  private flags: Record<string, boolean> = {};
  private solvedPuzzles: Record<string, boolean> = {};
  private inventory: ItemId[] = [];
  private selectedItemId: ItemId | null = null;
  private activeDialogue: DialogueLine | null = null;
  private hotspotPulseUntil = 0;
  private focusInspectMode = false;
  private reducedMotion = false;

  // 指针交互态
  private mouseWorld: Vec2 | null = null;
  private mouseScreen: Vec2 = { x: 0, y: 0 };
  private hoveredHotspot: HotspotDef | null = null;
  private hoveredExit: ExitDef | null = null;
  private currentCursor: CursorKind = 'default';
  private elapsed = 0;

  // 事件解绑句柄
  private resizeObserver: ResizeObserver | null = null;
  private boundPointerMove: ((e: PointerEvent) => void) | null = null;
  private boundPointerDown: ((e: PointerEvent) => void) | null = null;
  private boundPointerLeave: (() => void) | null = null;

  constructor(callbacks: StageEngineCallbacks = {}) {
    this.callbacks = callbacks;

    this.particles = new ParticleSystem({
      onRainImpact: (x, y) => {
        this.waterRipples.spawnRipple(x, y, 16);
      },
      onLightning: (intensity) => {
        this.dynamicLights.triggerLightning(intensity);
        this.camera.shake(7 * intensity, 0.42);
        this.microLife.emitNoise('thunder');
      },
    });

    this.microLife = new CharacterMicroLife({
      onActorExpressionChange: (id, expr, action, bubble) => {
        this.callbacks.onCharacterExpressionChange?.(id, expr, action, bubble);
      },
    });

    // 在构造期即完成 6 层视差舞台树装配，防止 loadScene() 早于 mount() 异步完成时触发 addChildAt 越界
    this.setupStageLayers();
  }

  private layersInitialized = false;

  private setupStageLayers(): void {
    if (this.layersInitialized) return;
    this.layersInitialized = true;

    this.skyLayer.label = 'Layer1_Sky_0.15';
    this.farLayer.label = 'Layer2_Far_0.35';
    this.midLayer.label = 'Layer3_Mid_1.00';
    this.interactiveLayer.label = 'Layer4_Interactive_YSort';
    this.interactiveLayer.sortableChildren = true;
    this.fgLayer.label = 'Layer5_FG_1.22';
    this.lightingFxLayer.label = 'Layer6_LightingFX';

    this.skyLayer.addChild(this.fallbackSkyGfx);
    this.farLayer.addChild(this.fallbackFarGfx);
    this.midLayer.addChild(this.fallbackMidGfx, this.waterRipples);
    this.walkMarkerGfx.zIndex = -100;
    this.interactiveLayer.addChild(this.walkMarkerGfx);
    this.fgLayer.addChild(this.fgVignetteBranches, this.hotspotOverlayGfx);
    this.lightingFxLayer.addChild(this.dynamicLights, this.godRays, this.particles);

    this.stageRoot.addChild(
      this.skyLayer,
      this.farLayer,
      this.midLayer,
      this.interactiveLayer,
      this.fgLayer,
      this.lightingFxLayer,
    );
  }

  /**
   * 异步挂载 PixiJS 8 舞台（WebGPU 优先，优雅回退 WebGL2）
   */
  public async mount(hostElement: HTMLElement): Promise<void> {
    if (this.mounted || this.destroyed) return;
    this.host = hostElement;

    const app = new Application();
    const initOpts = {
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      backgroundColor: 0x142630,
      resizeTo: hostElement,
    } as const;

    let backend: 'webgpu' | 'webgl' = 'webgpu';
    try {
      await app.init({ ...initOpts, preference: 'webgpu' });
      // PixiJS 8 renderer type: 1 = WebGL, 2 = WebGPU
      backend = app.renderer.type === 2 ? 'webgpu' : 'webgl';
    } catch {
      backend = 'webgl';
      await app.init({ ...initOpts, preference: 'webgl' });
    }

    if (this.destroyed) {
      app.destroy(true);
      return;
    }

    this.app = app;
    this.mounted = true;

    const canvas = app.canvas;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    hostElement.innerHTML = '';
    hostElement.appendChild(canvas);

    // 确保 6 层视差舞台已装配并挂载到 PixiJS stage
    this.setupStageLayers();
    app.stage.addChild(this.stageRoot);

    // 挂载冷压水彩纸纹后处理滤镜（双端 WGSL/GLSL）
    try {
      this.paperFilter = new StorybookPaperFilter({
        grain: 0.038,
        vignette: 0.28,
        warmth: 0.045,
      });
      this.paperFilter.setReducedMotion(this.reducedMotion);
      this.stageRoot.filters = [this.paperFilter];
    } catch {
      this.paperFilter = null;
    }

    this.updateViewportSize();
    this.bindInputListeners(canvas);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(hostElement);
    }

    app.ticker.add((ticker) => {
      const dt = Math.min(0.05, ticker.deltaMS / 1000);
      this.tick(dt);
    });

    this.callbacks.onRendererReady?.(backend);
  }

  public resize(): void {
    if (!this.app || !this.host) return;
    this.app.resize();
    this.updateViewportSize();
  }

  private updateViewportSize(): void {
    if (!this.host) return;
    const rect = this.host.getBoundingClientRect();
    this.camera.setViewport(rect.width || window.innerWidth, rect.height || window.innerHeight);
  }

  /* ------------------------------------------------------------------------ */
  /* 场景加载（按章懒加载 WebP + 北欧水粉渐进兜底 + 预热相邻房间）               */
  /* ------------------------------------------------------------------------ */

  public async loadScene(scene: SceneDef, options: StageSceneLoadOptions = {}): Promise<void> {
    const token = ++this.sceneLoadToken;
    this.currentScene = scene;
    this.navMesh = new NavMesh(scene.navMesh);
    this.playerPath = [];
    this.pathIndex = 0;
    this.pendingArrivalAction = null;
    this.walkMarkers = [];
    this.hoveredHotspot = null;
    this.hoveredExit = null;

    if (options.flags) this.flags = { ...options.flags };
    if (options.solvedPuzzles) this.solvedPuzzles = { ...options.solvedPuzzles };
    if (options.inventory) this.inventory = [...options.inventory];

    // 1. 立即绘制精致北欧水粉渐进兜底（绝不黑屏，加载中也可玩）
    this.renderGouacheFallback(scene);

    // 2. 配置光影、体积光、水面波纹、物理粒子与纸纹暖度
    this.dynamicLights.configure(scene.weather, scene.lights);
    this.godRays.configure(scene.lights);
    this.waterRipples.configure(scene.weather);
    this.particles.configure(scene.weather, scene.lights);
    this.paperFilter?.setWarmth(
      scene.isIndoors || scene.weather.kind === 'dawn_breeze' ? 0.08 : 0.03,
    );

    // 3. 构建动态世界道具层（门栅/雨棚/水位/齿轮/巨钟/路灯等）
    this.rebuildAmbientProps(scene);

    // 4. 初始化全角色微互动引擎与木偶实例
    const spawn = options.spawn ?? scene.defaultSpawn;
    const facing = options.facing ?? 'right';
    this.microLife.initScene(scene, this.navMesh, this.flags, spawn, facing);
    this.rebuildPuppets();

    // 5. 镜头立刻平滑对齐新场景出生点
    const hilda = this.microLife.getActor('hilda');
    if (hilda) {
      this.camera.setTarget(hilda.x, hilda.y - 60, true);
    }

    // 6. 异步懒加载当前场景高清 WebP 背景与可选前景
    const bgTex = await this.loadTextureSafe(scene.backgroundAsset);
    if (token !== this.sceneLoadToken || this.destroyed) return;

    if (this.backgroundSprite) {
      this.midLayer.removeChild(this.backgroundSprite);
      this.backgroundSprite.destroy();
      this.backgroundSprite = null;
    }

    if (bgTex) {
      const sp = new Sprite(bgTex);
      sp.x = 0;
      sp.y = 0;
      sp.width = STAGE_WIDTH;
      sp.height = STAGE_HEIGHT;
      // 安全边界插入：放在 fallbackMidGfx 之上、waterRipples 之下
      const insertIndex = Math.min(1, this.midLayer.children.length);
      this.midLayer.addChildAt(sp, insertIndex);
      this.backgroundSprite = sp;
    }

    if (this.foregroundSprite) {
      this.fgLayer.removeChild(this.foregroundSprite);
      this.foregroundSprite.destroy();
      this.foregroundSprite = null;
    }
    if (scene.foregroundAsset) {
      const fgTex = await this.loadTextureSafe(scene.foregroundAsset);
      if (token === this.sceneLoadToken && !this.destroyed && fgTex) {
        const fg = new Sprite(fgTex);
        fg.width = STAGE_WIDTH;
        fg.height = STAGE_HEIGHT;
        const fgInsertIndex = Math.min(0, this.fgLayer.children.length);
        this.fgLayer.addChildAt(fg, fgInsertIndex);
        this.foregroundSprite = fg;
      }
    }

    // 7. 后台静默预加载同章相邻出口贴图
    if (options.preloadAssets && options.preloadAssets.length > 0) {
      for (const assetPath of options.preloadAssets) {
        void this.loadTextureSafe(assetPath);
      }
    }
  }

  private resolveAssetUrl(assetPath: string): string {
    const clean = assetPath.replace(/^\/+/, '');
    return `./${clean}`;
  }

  private async loadTextureSafe(assetPath: string): Promise<Texture | null> {
    const url = this.resolveAssetUrl(assetPath);
    const cached = this.textureCache.get(url);
    if (cached) return cached;

    try {
      const tex = await Assets.load<Texture>(url);
      if (tex && !this.destroyed) {
        this.textureCache.set(url, tex);
        return tex;
      }
    } catch {
      // 网络慢或资源尚未到位时保持精致北欧水粉渐进兜底，绝不抛错黑屏
    }
    return null;
  }

  /**
   * 精致北欧水粉风格渐进兜底场景渲染：
   * 即使 WebP 底图加载较慢或被拦截，玩家看到的依然是温暖层次分明的绘本舞台。
   */
  private renderGouacheFallback(scene: SceneDef): void {
    this.fallbackSkyGfx.clear();
    this.fallbackFarGfx.clear();
    this.fallbackMidGfx.clear();
    this.fgVignetteBranches.clear();

    const baseTint = parseHexColor(scene.weather.ambientTint, 0x1b3746);
    const isWarm = scene.isIndoors || scene.weather.kind === 'dawn_breeze';
    const skyTop = isWarm ? 0x3b302b : baseTint;
    const skyMid = isWarm ? 0x6b4e3d : 0x2a4e5e;
    const groundCol = isWarm ? 0x5c4333 : 0x253c44;

    // 天空渐变分段（比平涂更有水粉层次）
    this.fallbackSkyGfx.rect(-120, -120, STAGE_WIDTH + 240, STAGE_HEIGHT + 240);
    this.fallbackSkyGfx.fill({ color: skyTop });
    this.fallbackSkyGfx.rect(-120, STAGE_HEIGHT * 0.25, STAGE_WIDTH + 240, STAGE_HEIGHT * 0.45);
    this.fallbackSkyGfx.fill({ color: skyMid, alpha: 0.65 });

    // 远景北欧群山剪影
    this.fallbackFarGfx.moveTo(-120, STAGE_HEIGHT * 0.72);
    this.fallbackFarGfx.lineTo(180, STAGE_HEIGHT * 0.44);
    this.fallbackFarGfx.lineTo(490, STAGE_HEIGHT * 0.58);
    this.fallbackFarGfx.lineTo(860, STAGE_HEIGHT * 0.36);
    this.fallbackFarGfx.lineTo(1260, STAGE_HEIGHT * 0.54);
    this.fallbackFarGfx.lineTo(STAGE_WIDTH + 140, STAGE_HEIGHT * 0.42);
    this.fallbackFarGfx.lineTo(STAGE_WIDTH + 140, STAGE_HEIGHT + 120);
    this.fallbackFarGfx.lineTo(-120, STAGE_HEIGHT + 120);
    this.fallbackFarGfx.closePath();
    this.fallbackFarGfx.fill({ color: isWarm ? 0x4b382d : 0x1c3540, alpha: 0.72 });

    // 中景可行走地面兜底
    this.fallbackMidGfx.rect(0, STAGE_HEIGHT * 0.68, STAGE_WIDTH, STAGE_HEIGHT * 0.35);
    this.fallbackMidGfx.fill({ color: groundCol, alpha: 0.85 });

    // 前景两侧极柔和绘本纵深暗部框影（在 1.22x 视差层流动，极大幅度增强 2.5D 剧场立体感！）
    const edgeCol = isWarm ? 0x281b15 : 0x0e1d24;
    this.fgVignetteBranches.ellipse(-45, STAGE_HEIGHT * 0.92, 165, 115);
    this.fgVignetteBranches.fill({ color: edgeCol, alpha: 0.22 });
    this.fgVignetteBranches.ellipse(STAGE_WIDTH + 45, STAGE_HEIGHT * 0.92, 165, 115);
    this.fgVignetteBranches.fill({ color: edgeCol, alpha: 0.22 });
    this.fgVignetteBranches.ellipse(-30, 40, 140, 90);
    this.fgVignetteBranches.fill({ color: edgeCol, alpha: 0.14 });
    this.fgVignetteBranches.ellipse(STAGE_WIDTH + 30, 40, 140, 90);
    this.fgVignetteBranches.fill({ color: edgeCol, alpha: 0.14 });
  }

  /* ------------------------------------------------------------------------ */
  /* 状态同步与外部命令 API                                                    */
  /* ------------------------------------------------------------------------ */

  public syncState(payload: StageSyncPayload): void {
    this.flags = { ...payload.flags };
    if (payload.solvedPuzzles) this.solvedPuzzles = { ...payload.solvedPuzzles };
    if (payload.inventory) this.inventory = [...payload.inventory];
    if (payload.selectedItemId !== undefined) this.selectedItemId = payload.selectedItemId;
    if (payload.activeDialogue !== undefined) this.activeDialogue = payload.activeDialogue;
    if (payload.hotspotPulseUntil !== undefined) this.hotspotPulseUntil = payload.hotspotPulseUntil;

    if (payload.focusInspectMode !== undefined && payload.focusInspectMode !== this.focusInspectMode) {
      this.focusInspectMode = payload.focusInspectMode;
      this.camera.setZoom(this.focusInspectMode ? 1.2 : 1.0);
    }

    if (payload.reducedMotion !== undefined && payload.reducedMotion !== this.reducedMotion) {
      this.reducedMotion = payload.reducedMotion;
      this.paperFilter?.setReducedMotion(this.reducedMotion);
      this.dynamicLights.setReducedMotion(this.reducedMotion);
      this.godRays.setReducedMotion(this.reducedMotion);
      this.waterRipples.setReducedMotion(this.reducedMotion);
      this.particles.setReducedMotion(this.reducedMotion);
      this.camera.setReducedMotion(this.reducedMotion);
    }

    if (this.currentScene && this.navMesh) {
      this.microLife.syncConditionalActors(this.currentScene, this.navMesh, this.flags);
      this.syncPuppetInstances();
    }
  }

  public walkTo(target: Vec2, onArrive?: () => void): void {
    const hilda = this.microLife.getActor('hilda');
    if (!hilda || !this.navMesh) {
      onArrive?.();
      return;
    }

    const goal = this.navMesh.project(target);
    if (distance(hilda, goal) < 14) {
      this.playerPath = [];
      this.pendingArrivalAction = null;
      onArrive?.();
      return;
    }

    const path = this.navMesh.findPath({ x: hilda.x, y: hilda.y }, goal);
    this.playerPath = path.length > 1 ? path.slice(1) : [goal];
    this.pathIndex = 0;
    this.pendingArrivalAction = onArrive ?? null;
    this.walkMarkers.push({ x: goal.x, y: goal.y, age: 0, maxAge: 0.65 });
  }

  public triggerCharacterReaction(
    characterId: CharacterId,
    expression: ExpressionId,
    microAction: MicroActionId,
    durationSec = 3.0,
    bubbleIcon?: ThoughtBubbleIcon,
  ): void {
    this.microLife.triggerReaction(characterId, expression, microAction, durationSec, bubbleIcon);
  }

  public triggerNoise(kind: AmbientNoiseKind): void {
    this.microLife.emitNoise(kind);
    if (kind === 'thunder' || kind === 'bell') {
      this.camera.shake(6.5, 0.36);
    }
  }

  public shakeCamera(intensity = 6, durationSec = 0.35): void {
    this.camera.shake(intensity, durationSec);
  }

  public emitSparkBurst(x: number, y: number, color = 0xffd573): void {
    this.particles.emitSparkBurst(x, y, color);
  }

  public getPlayerPosition(): Vec2 {
    const hilda = this.microLife.getActor('hilda');
    return hilda ? { x: hilda.x, y: hilda.y } : { x: STAGE_WIDTH * 0.5, y: STAGE_HEIGHT * 0.78 };
  }

  /* ------------------------------------------------------------------------ */
  /* 指针输入与场景热点/出口点击判定                                           */
  /* ------------------------------------------------------------------------ */

  private bindInputListeners(canvas: HTMLCanvasElement): void {
    this.boundPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      this.mouseScreen = { x: sx, y: sy };
      const nx = (sx / Math.max(1, rect.width)) * 2 - 1;
      const ny = (sy / Math.max(1, rect.height)) * 2 - 1;
      this.camera.setMouseNormalized(nx, ny);
      this.mouseWorld = this.camera.screenToWorld(sx, sy);
      this.updateHoverDetection(canvas);
    };

    this.boundPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      soundscapeEngine.unlock();

      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const world = this.camera.screenToWorld(sx, sy);
      this.mouseWorld = world;
      this.updateHoverDetection(canvas);

      // 对话期间点击舞台不打断步行
      if (this.activeDialogue) return;

      if (this.hoveredHotspot) {
        const hs = this.hoveredHotspot;
        const targetCenterX = hs.bounds.x + hs.bounds.width * 0.5;
        this.walkTo(hs.walkTo, () => {
          const hilda = this.microLife.getActor('hilda');
          if (hilda && Math.abs(targetCenterX - hilda.x) > 10) {
            hilda.facing = targetCenterX >= hilda.x ? 'right' : 'left';
          }
          // 依据热点类型自动播放细腻互动微动作
          const action: MicroActionId =
            hs.kind === 'pickup'
              ? 'reach_grasp'
              : hs.kind === 'puzzle' || hs.kind === 'mechanism'
                ? 'turn_crank'
                : hs.kind === 'sketch'
                  ? 'sketch_note'
                  : 'inspect_close';
          this.microLife.triggerReaction('hilda', 'curious', action, 1.4, undefined, 85);
          this.callbacks.onHotspotInteract?.(hs);
        });
        return;
      }

      if (this.hoveredExit) {
        const exit = this.hoveredExit;
        this.walkTo(exit.walkTo, () => {
          this.callbacks.onExitInteract?.(exit);
        });
        return;
      }

      // 普通地面点击：2.5D NavMesh 寻路行走
      this.walkTo(world);
    };

    this.boundPointerLeave = () => {
      this.mouseWorld = null;
      this.hoveredHotspot = null;
      this.hoveredExit = null;
      this.applyCursor(canvas, 'default');
      this.callbacks.onHoverChange?.({
        kind: 'none',
        cursor: 'default',
        worldPos: { x: 0, y: 0 },
        screenPos: this.mouseScreen,
      });
    };

    canvas.addEventListener('pointermove', this.boundPointerMove);
    canvas.addEventListener('pointerdown', this.boundPointerDown);
    canvas.addEventListener('pointerleave', this.boundPointerLeave);
  }

  private isHotspotVisible(hs: HotspotDef): boolean {
    if (hs.visibleWhenFlag && !this.flags[hs.visibleWhenFlag]) return false;
    if (hs.hiddenWhenFlag && this.flags[hs.hiddenWhenFlag]) return false;
    return true;
  }

  private resolveHotspotCursor(hs: HotspotDef): CursorKind {
    if (this.selectedItemId) return 'use_item';
    if (hs.cursor) return hs.cursor;
    switch (hs.kind) {
      case 'pickup':
        return 'pickup';
      case 'puzzle':
      case 'mechanism':
        return 'gear';
      case 'npc':
        return 'talk';
      default:
        return 'inspect';
    }
  }

  private resolveExitCursor(exit: ExitDef): CursorKind {
    switch (exit.direction) {
      case 'left':
        return 'exit_left';
      case 'right':
        return 'exit_right';
      case 'up':
        return 'exit_up';
      case 'down':
        return 'exit_down';
      default:
        return 'exit_right';
    }
  }

  private updateHoverDetection(canvas: HTMLCanvasElement): void {
    if (!this.currentScene || !this.mouseWorld) return;
    const { x, y } = this.mouseWorld;

    // 1. 优先命中可见热点（按面积较小优先，防止大框遮住小道具）
    let hitHotspot: HotspotDef | null = null;
    let bestArea = Infinity;
    for (const hs of this.currentScene.hotspots) {
      if (!this.isHotspotVisible(hs)) continue;
      const b = hs.bounds;
      if (x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height) {
        const area = b.width * b.height;
        if (area < bestArea) {
          bestArea = area;
          hitHotspot = hs;
        }
      }
    }

    if (hitHotspot) {
      this.hoveredHotspot = hitHotspot;
      this.hoveredExit = null;
      const cursor = this.resolveHotspotCursor(hitHotspot);
      this.applyCursor(canvas, cursor);
      this.callbacks.onHoverChange?.({
        kind: 'hotspot',
        id: hitHotspot.id,
        label: hitHotspot.label,
        cursor,
        worldPos: this.mouseWorld,
        screenPos: this.mouseScreen,
      });
      return;
    }

    // 2. 其次命中场景箱庭出口
    let hitExit: ExitDef | null = null;
    for (const exit of this.currentScene.exits) {
      const b = exit.bounds;
      if (x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height) {
        hitExit = exit;
        break;
      }
    }

    if (hitExit) {
      this.hoveredHotspot = null;
      this.hoveredExit = hitExit;
      const cursor = this.resolveExitCursor(hitExit);
      this.applyCursor(canvas, cursor);
      this.callbacks.onHoverChange?.({
        kind: 'exit',
        id: hitExit.id,
        label: hitExit.label,
        cursor,
        worldPos: this.mouseWorld,
        screenPos: this.mouseScreen,
      });
      return;
    }

    // 3. 可行走地面
    this.hoveredHotspot = null;
    this.hoveredExit = null;
    const walkable = this.navMesh ? this.navMesh.isWalkable(this.mouseWorld) : false;
    const cursor: CursorKind = this.selectedItemId ? 'use_item' : walkable ? 'walk' : 'default';
    this.applyCursor(canvas, cursor);
    this.callbacks.onHoverChange?.({
      kind: walkable ? 'walkable' : 'none',
      cursor,
      worldPos: this.mouseWorld,
      screenPos: this.mouseScreen,
    });
  }

  private applyCursor(canvas: HTMLCanvasElement, cursor: CursorKind): void {
    if (this.currentCursor === cursor) return;
    this.currentCursor = cursor;
    canvas.style.cursor = CURSOR_MAP[cursor] ?? 'default';
  }

  /* ------------------------------------------------------------------------ */
  /* 木偶实例同步与动态世界道具重建                                            */
  /* ------------------------------------------------------------------------ */

  private rebuildPuppets(): void {
    for (const p of this.puppets.values()) {
      this.interactiveLayer.removeChild(p);
      p.destroy();
    }
    this.puppets.clear();
    this.syncPuppetInstances();
  }

  private syncPuppetInstances(): void {
    const liveActors = this.microLife.getAllActors();
    const activeIds = new Set(liveActors.map((a) => a.id));

    for (const [id, puppet] of this.puppets.entries()) {
      if (!activeIds.has(id)) {
        this.interactiveLayer.removeChild(puppet);
        puppet.destroy();
        this.puppets.delete(id);
      }
    }

    for (const actor of liveActors) {
      if (!this.puppets.has(actor.id)) {
        const puppet = new PuppetRenderer(actor.id);
        puppet.position.set(actor.x, actor.y);
        puppet.scale.set(actor.scale);
        puppet.zIndex = actor.y;
        this.interactiveLayer.addChild(puppet);
        this.puppets.set(actor.id, puppet);
      }
    }
  }

  private rebuildAmbientProps(scene: SceneDef): void {
    for (const node of this.propNodes) {
      node.gfx.parent?.removeChild(node.gfx);
      node.gfx.destroy();
    }
    this.propNodes = [];

    for (const def of scene.ambientProps) {
      const gfx = new Graphics();
      const targetLayer =
        def.layer === 'far'
          ? this.farLayer
          : def.layer === 'fg'
            ? this.fgLayer
            : def.layer === 'interactive'
              ? this.interactiveLayer
              : this.midLayer;

      if (targetLayer === this.interactiveLayer) {
        gfx.zIndex = def.y + (def.zOffset ?? 0);
      }
      targetLayer.addChild(gfx);

      const initialActive = Boolean(def.activeFlag && this.flags[def.activeFlag]);
      this.propNodes.push({
        def,
        gfx,
        progress: initialActive ? 1 : 0,
        spinAngle: 0,
      });
    }
  }

  /* ------------------------------------------------------------------------ */
  /* 每帧主循环（寻路、木偶微互动、6 层视差、动态机关、热点显露、光影粒子）      */
  /* ------------------------------------------------------------------------ */

  private tick(dt: number): void {
    if (!this.currentScene || !this.navMesh) return;
    this.elapsed += dt;

    // 1. 希尔达 2.5D 寻路步进
    this.updatePlayerMovement(dt);

    // 2. 全角色环境微互动与对话视线联动
    this.microLife.update({
      dt,
      scene: this.currentScene,
      navMesh: this.navMesh,
      flags: this.flags,
      mouseWorld: this.mouseWorld,
      activeDialogue: this.activeDialogue,
      solvedPuzzles: this.solvedPuzzles,
    });

    // 3. 渲染全部木偶骨骼、2-Bone IK、物理飘带与随身提灯光源
    // 明亮/温暖室内外场景（晨光、晴朗、温暖居家）不举刺目提灯，保持角色与手绘背景通透自然
    const wKind = this.currentScene.weather.kind;
    const isBrightScene =
      wKind === 'dawn_breeze' || wKind === 'indoors_cozy' || wKind === 'clear';
    const hasShadedLantern = !isBrightScene && this.inventory.includes('shaded_lantern');
    const hasLantern =
      !isBrightScene && (this.inventory.includes('brass_lantern') || hasShadedLantern);
    const hasRedScarf = this.inventory.includes('mom_scarf');

    let lanternState = { active: false, x: 0, y: 0, shaded: false };

    for (const actor of this.microLife.getAllActors()) {
      const puppet = this.puppets.get(actor.id);
      if (!puppet) continue;

      puppet.position.set(actor.x, actor.y);
      puppet.scale.set(actor.scale);
      puppet.zIndex = actor.y;
      puppet.setState({
        facing: actor.facing,
        expression: actor.expression,
        microAction: actor.microAction,
        isWalking: actor.isWalking,
        isTalking: actor.isTalking,
        isListeningNod: actor.isListeningNod,
      });
      puppet.showBubble(actor.bubbleIcon, Math.max(0.2, actor.bubbleExpiresAt - this.elapsed));

      puppet.update({
        dt,
        windX: this.currentScene.weather.windX,
        worldLookAt: actor.lookAt ?? undefined,
        hasLantern: actor.id === 'hilda' ? hasLantern : false,
        hasShadedLantern: actor.id === 'hilda' ? hasShadedLantern : false,
        hasRedScarf: actor.id === 'hilda' ? hasRedScarf : false,
        reducedMotion: this.reducedMotion,
        onWaterShakeEmit: (wx, wy) => this.particles.emitWaterShake(wx, wy),
      });

      if (actor.id === 'hilda') {
        lanternState = puppet.getLanternLightPosition();
      }
    }

    // 4. 更新镜头跟随与 6 层视差变换
    const hilda = this.microLife.getActor('hilda');
    if (hilda) {
      const focusTarget =
        this.focusInspectMode && this.mouseWorld
          ? { x: this.mouseWorld.x, y: this.mouseWorld.y }
          : { x: hilda.x, y: hilda.y - 68 };
      this.camera.setTarget(focusTarget.x, focusTarget.y);
    }

    const camOffsets = this.camera.update(dt);
    const rootTf = this.camera.computeRootTransform(camOffsets);
    this.stageRoot.position.set(rootTf.x, rootTf.y);
    this.stageRoot.scale.set(rootTf.scale);

    // 6 层视差深度系数：0.15 / 0.35 / 1.0 / 1.0 / 1.22 / 1.0
    this.skyLayer.position.set(camOffsets.x * 0.15, camOffsets.y * 0.15);
    this.farLayer.position.set(camOffsets.x * 0.35, camOffsets.y * 0.35);
    this.midLayer.position.set(camOffsets.x * 0.08, camOffsets.y * 0.06);
    this.interactiveLayer.position.set(camOffsets.x * 0.08, camOffsets.y * 0.06);
    this.fgLayer.position.set(camOffsets.x * 1.22, camOffsets.y * 0.45);
    this.lightingFxLayer.position.set(camOffsets.x * 0.08, camOffsets.y * 0.06);

    // 5. 更新动态世界道具与机关实时可视化
    this.updateAmbientProps(dt);

    // 6. 更新热点粉笔光环、按 H 水彩星光脉动与脚步涟漪标点
    this.renderHotspotVisuals();
    this.renderWalkMarkers(dt);

    // 7. 更新光影、体积光、水面波纹、物理粒子与水彩纸纹滤镜
    this.dynamicLights.setPlayerLantern(
      lanternState.active,
      lanternState.x,
      lanternState.y,
      lanternState.shaded,
    );
    this.dynamicLights.update(dt, this.flags);
    this.godRays.update(dt, this.flags);
    this.waterRipples.update(dt);
    this.particles.update(dt);
    this.paperFilter?.update(dt);
  }

  private updatePlayerMovement(dt: number): void {
    const hilda = this.microLife.getActor('hilda');
    if (!hilda || !this.navMesh) return;

    if (this.playerPath.length === 0 || this.pathIndex >= this.playerPath.length) {
      if (hilda.isWalking) {
        this.microLife.setPlayerTransform(
          { x: hilda.x, y: hilda.y },
          hilda.facing,
          false,
          this.navMesh.getScaleAtY(hilda.y),
        );
      }
      return;
    }

    const nextWp = this.playerPath[this.pathIndex];
    const dx = nextWp.x - hilda.x;
    const dy = nextWp.y - hilda.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 6) {
      this.pathIndex += 1;
      if (this.pathIndex >= this.playerPath.length) {
        const finalPos = this.navMesh.project(nextWp);
        this.microLife.setPlayerTransform(
          finalPos,
          hilda.facing,
          false,
          this.navMesh.getScaleAtY(finalPos.y),
        );
        this.callbacks.onPlayerMove?.(finalPos, hilda.facing);
        const cb = this.pendingArrivalAction;
        this.pendingArrivalAction = null;
        cb?.();
      }
      return;
    }

    const speed = this.navMesh.getWalkSpeedAtY(hilda.y, 265, { x: dx, y: dy });
    const step = Math.min(dist, speed * dt);
    const nx = hilda.x + (dx / dist) * step;
    const ny = hilda.y + (dy / dist) * step;
    const facing: Facing = Math.abs(dx) > 1 ? (dx >= 0 ? 'right' : 'left') : hilda.facing;
    const scale = this.navMesh.getScaleAtY(ny);

    this.microLife.setPlayerTransform({ x: nx, y: ny }, facing, true, scale);

    // 脚步拟音与地面尘土/水花粒子
    this.footstepAccum += step;
    if (this.footstepAccum >= 64 * scale) {
      this.footstepAccum = 0;
      const surface = this.navMesh.getSurfaceAt({ x: nx, y: ny });
      soundscapeEngine.playFootstep(surface, 0.72);
      this.particles.emitFootstep(nx, ny, surface);
      if (surface === 'puddle') {
        this.waterRipples.spawnRipple(nx, ny, 22);
      }
      this.callbacks.onPlayerMove?.({ x: nx, y: ny }, facing);
    }
  }

  /* ------------------------------------------------------------------------ */
  /* 动态世界机关/道具实时可视化绘制（门栅/雨棚/水位/阀门/齿轮/钟摆/路灯等）    */
  /* ------------------------------------------------------------------------ */

  private updateAmbientProps(dt: number): void {
    for (const node of this.propNodes) {
      const { def, gfx } = node;
      gfx.clear();

      const visible =
        (!def.visibleWhenFlag || Boolean(this.flags[def.visibleWhenFlag])) &&
        (!def.hiddenWhenFlag || !this.flags[def.hiddenWhenFlag]);
      gfx.visible = visible;
      if (!visible) continue;

      const isActive = Boolean(def.activeFlag && this.flags[def.activeFlag]);
      const targetProgress = isActive ? 1 : 0;
      node.progress += (targetProgress - node.progress) * Math.min(1, dt * 3.2);

      const w = def.width ?? 110;
      const h = def.height ?? 120;
      const x = def.x;
      const y = def.y;
      const ink = 0x3b261d;

      switch (def.kind) {
        case 'gate': {
          // 铁栅门随激活状态真实抬升！
          const lift = node.progress * h * 0.78;
          const topY = y - h - lift;
          const barCount = Math.max(4, Math.floor(w / 22));
          for (let i = 0; i <= barCount; i += 1) {
            const bx = x - w * 0.5 + (w * i) / barCount;
            gfx.moveTo(bx, topY);
            gfx.lineTo(bx, y - lift);
            gfx.stroke({ width: 5.5, color: 0x3a464e, cap: 'round' });
            gfx.moveTo(bx, topY);
            gfx.lineTo(bx, y - lift);
            gfx.stroke({ width: 2.2, color: 0x62737c, cap: 'round' });
          }
          gfx.roundRect(x - w * 0.52, topY + h * 0.25, w * 1.04, 8, 2);
          gfx.roundRect(x - w * 0.52, topY + h * 0.72, w * 1.04, 8, 2);
          gfx.fill({ color: 0x45535b });
          gfx.stroke({ width: 1.8, color: ink });
          break;
        }
        case 'awning': {
          // 雨棚帆布卷起动画
          const curH = h * (1 - node.progress * 0.72);
          gfx.moveTo(x - w * 0.5, y);
          gfx.lineTo(x + w * 0.5, y);
          gfx.lineTo(x + w * 0.46, y + curH);
          gfx.quadraticCurveTo(x, y + curH + (1 - node.progress) * 18, x - w * 0.46, y + curH);
          gfx.closePath();
          gfx.fill({ color: 0xb95a42, alpha: 0.9 });
          gfx.stroke({ width: 2.2, color: ink });
          break;
        }
        case 'water_level': {
          // 蓄水池水位随泄压开关真实升降
          const levelH = h * (1 - node.progress * 0.68);
          const wave = Math.sin(this.elapsed * 2.4) * 3;
          gfx.roundRect(x - w * 0.5, y - levelH + wave, w, Math.max(8, levelH), 6);
          gfx.fill({ color: 0x3f889e, alpha: 0.48 });
          gfx.moveTo(x - w * 0.48, y - levelH + wave);
          gfx.lineTo(x + w * 0.48, y - levelH + wave);
          gfx.stroke({ width: 2.4, color: 0xb8e8f5, alpha: 0.75 });
          break;
        }
        case 'valve': {
          // 轻盈半透明黄铜流光环与细微旋转反光（绝不画大实心圆遮挡手绘 4×4 青铜管网背景）
          const r = Math.min(34, Math.min(w, h) * 0.22);
          node.spinAngle += (isActive ? 1.8 : 0.25) * dt;
          const ang = node.progress * Math.PI * 1.5 + node.spinAngle;
          const glowCol = isActive ? 0x9ce8f5 : 0xf4cf84;
          const baseAlpha = isActive ? 0.26 : 0.16;

          gfx.arc(x, y, r, ang, ang + Math.PI * 0.65);
          gfx.stroke({ width: 3.0, color: glowCol, alpha: baseAlpha, cap: 'round' });
          gfx.arc(x, y, r, ang + Math.PI, ang + Math.PI * 1.65);
          gfx.stroke({ width: 3.0, color: glowCol, alpha: baseAlpha * 0.85, cap: 'round' });

          // 内圈极轻指示光点
          gfx.circle(x + Math.cos(ang) * r, y + Math.sin(ang) * r, 3.2);
          gfx.fill({ color: 0xfff6db, alpha: baseAlpha * 1.15 });
          break;
        }
        case 'gear': {
          // 轻盈通透的机械流光与旋转高光弧线（让手绘水粉金色飞轮/齿轮 100% 透亮展现，绝不糊住主体！）
          const r = Math.min(68, Math.min(w, h) * 0.34);
          const teeth = Math.min(12, Math.max(6, Number(def.meta?.teeth ?? 8)));
          const dir = Number(def.meta?.dir ?? 1);
          const running = !def.activeFlag || isActive;
          if (running && !this.reducedMotion) {
            node.spinAngle += dt * 0.85 * dir;
          }
          const alpha = running ? 0.24 : 0.12;

          // 外圈旋转金色流光弧（半透明，不填充实心底色）
          gfx.arc(x, y, r, node.spinAngle, node.spinAngle + Math.PI * 0.45);
          gfx.stroke({ width: 3.2, color: 0xffe49c, alpha, cap: 'round' });
          gfx.arc(x, y, r, node.spinAngle + Math.PI, node.spinAngle + Math.PI * 1.45);
          gfx.stroke({ width: 3.2, color: 0xffe49c, alpha: alpha * 0.85, cap: 'round' });

          // 细微旋转齿影刻度点
          for (let t = 0; t < teeth; t += 1) {
            const a = node.spinAngle + (Math.PI * 2 * t) / teeth;
            gfx.moveTo(x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4));
            gfx.lineTo(x + Math.cos(a) * (r + 4), y + Math.sin(a) * (r + 4));
          }
          gfx.stroke({ width: 2.2, color: 0xf4c76b, alpha: alpha * 0.9, cap: 'round' });

          // 内环微光脉冲
          gfx.arc(x, y, r * 0.56, -node.spinAngle * 1.3, -node.spinAngle * 1.3 + Math.PI * 0.55);
          gfx.stroke({ width: 2.0, color: 0xfff5d4, alpha: alpha * 0.8, cap: 'round' });
          break;
        }
        case 'pendulum': {
          // 巨型黄铜钟摆真实摆动
          const running = !def.activeFlag || isActive;
          const swingAmp = running ? 0.34 : 0.03;
          const angle = Math.sin(this.elapsed * 1.9) * swingAmp * (this.reducedMotion ? 0.3 : 1);
          const bobX = x + Math.sin(angle) * h;
          const bobY = y + Math.cos(angle) * h;
          gfx.moveTo(x, y);
          gfx.lineTo(bobX, bobY);
          gfx.stroke({ width: 5.5, color: 0x8f6b36 });
          gfx.circle(bobX, bobY, 24);
          gfx.fill({ color: 0xdda849 });
          gfx.stroke({ width: 2.4, color: ink });
          gfx.circle(bobX - 5, bobY - 5, 7);
          gfx.fill({ color: 0xffebb8, alpha: 0.5 });
          break;
        }
        case 'lamp_post': {
          // 黎明山脊防风路灯（点亮后暖光摇曳）
          gfx.moveTo(x, y);
          gfx.lineTo(x, y - h);
          gfx.stroke({ width: 6, color: 0x363d42, cap: 'round' });
          gfx.roundRect(x - 12, y - h - 18, 24, 24, 4);
          gfx.fill({ color: isActive ? 0xffdf82 : 0x5c6d75, alpha: isActive ? 0.95 : 0.65 });
          gfx.stroke({ width: 2.0, color: ink });
          if (isActive) {
            const pulse = 1 + Math.sin(this.elapsed * 4.5 + x) * 0.12;
            gfx.circle(x, y - h - 6, 30 * pulse);
            gfx.fill({ color: 0xffc65c, alpha: 0.24 });
          }
          break;
        }
        case 'beam_light':
        case 'crystal_beam': {
          // 溶洞水晶折射光束 / 信标光柱
          if (node.progress < 0.05) break;
          const angleDeg = Number(def.meta?.angleDeg ?? -18);
          const rad = (angleDeg * Math.PI) / 180;
          const len = w * 2.2;
          const ex = x + Math.cos(rad) * len;
          const ey = y + Math.sin(rad) * len;
          const col = def.kind === 'crystal_beam' ? 0x9cf7df : 0xffe49c;
          gfx.moveTo(x, y);
          gfx.lineTo(ex, ey);
          gfx.stroke({ width: 16 * node.progress, color: col, alpha: 0.18 * node.progress, cap: 'round' });
          gfx.moveTo(x, y);
          gfx.lineTo(ex, ey);
          gfx.stroke({ width: 4.5 * node.progress, color: 0xffffff, alpha: 0.68 * node.progress, cap: 'round' });
          break;
        }
        case 'rope_bridge': {
          // 断桥随绞盘抬升绷直
          const sag = (1 - node.progress) * 48;
          gfx.moveTo(x - w * 0.5, y);
          gfx.quadraticCurveTo(x, y + sag, x + w * 0.5, y);
          gfx.stroke({ width: 7, color: 0x7d583a, cap: 'round' });
          gfx.moveTo(x - w * 0.5, y - 20);
          gfx.quadraticCurveTo(x, y - 20 + sag * 0.85, x + w * 0.5, y - 20);
          gfx.stroke({ width: 2.5, color: 0xb7905b });
          break;
        }
        case 'gondola': {
          // 雾谷索道缆车轻微摇晃
          const sway = Math.sin(this.elapsed * 1.4) * 5;
          const shiftX = node.progress * 110;
          gfx.moveTo(x + shiftX, y - 48);
          gfx.lineTo(x + shiftX + sway * 0.5, y - 16);
          gfx.stroke({ width: 3, color: 0x454f54 });
          gfx.roundRect(x + shiftX - 34 + sway * 0.5, y - 18, 68, 42, 7);
          gfx.fill({ color: 0xd99b38 });
          gfx.stroke({ width: 2.2, color: ink });
          gfx.roundRect(x + shiftX - 24 + sway * 0.5, y - 10, 48, 16, 3);
          gfx.fill({ color: 0xffebc2, alpha: 0.85 });
          break;
        }
        case 'bell': {
          // 穹顶巨型铜钟与消音羊毛毡绑带
          const swing = isActive ? 0.03 : Math.sin(this.elapsed * 2.2) * 0.08;
          gfx.moveTo(x - 36, y + 36);
          gfx.quadraticCurveTo(x - 28, y - 28, x, y - 34);
          gfx.quadraticCurveTo(x + 28, y - 28, x + 36, y + 36);
          gfx.closePath();
          gfx.fill({ color: 0x9b7945 });
          gfx.stroke({ width: 2.5, color: ink });
          gfx.circle(x + Math.sin(swing) * 14, y + 40, 10);
          gfx.fill({ color: isActive ? 0xe7dcc6 : 0x5c4427 });
          gfx.stroke({ width: 1.8, color: ink });
          break;
        }
        case 'fireplace_flame': {
          // 壁炉跳动水粉火舌
          const f1 = Math.sin(this.elapsed * 8.5) * 4;
          const f2 = Math.cos(this.elapsed * 11.2) * 3;
          gfx.moveTo(x - 22, y + 10);
          gfx.quadraticCurveTo(x - 14, y - 26 + f1, x + f2, y - 36 + f1);
          gfx.quadraticCurveTo(x + 16, y - 22 - f2, x + 22, y + 10);
          gfx.closePath();
          gfx.fill({ color: 0xf48b34, alpha: 0.82 });
          gfx.moveTo(x - 11, y + 10);
          gfx.quadraticCurveTo(x - 5, y - 14 - f1, x - f2 * 0.5, y - 20);
          gfx.quadraticCurveTo(x + 8, y - 12 + f2, x + 11, y + 10);
          gfx.closePath();
          gfx.fill({ color: 0xffe484, alpha: 0.9 });
          break;
        }
        case 'wind_vane': {
          // 风向标箭头
          const dirDeg = Number(def.meta?.windDeg ?? 0);
          const wobble = Math.sin(this.elapsed * 3.4) * 0.08;
          const ang = (dirDeg * Math.PI) / 180 + wobble;
          gfx.moveTo(x, y + 24);
          gfx.lineTo(x, y - 16);
          gfx.stroke({ width: 3.2, color: 0x4b5357 });
          const tx = x + Math.cos(ang) * 26;
          const ty = y - 16 + Math.sin(ang) * 10;
          gfx.moveTo(x - Math.cos(ang) * 20, y - 16 - Math.sin(ang) * 8);
          gfx.lineTo(tx, ty);
          gfx.stroke({ width: 3.6, color: 0xc94f3d, cap: 'round' });
          break;
        }
        case 'steam_vent': {
          gfx.roundRect(x - 14, y - 8, 28, 16, 4);
          gfx.fill({ color: 0x7d6b58 });
          gfx.stroke({ width: 1.8, color: ink });
          if (!isActive) {
            const p = (this.elapsed * 1.4) % 1;
            gfx.circle(x + Math.sin(this.elapsed * 3) * 8, y - 14 - p * 46, 10 + p * 18);
            gfx.fill({ color: 0xeef6f9, alpha: (1 - p) * 0.32 });
          }
          break;
        }
        default: {
          const pulse = 0.55 + Math.sin(this.elapsed * 3) * 0.25;
          gfx.circle(x, y, 10);
          gfx.fill({ color: isActive ? 0xf7cf60 : 0x86a3ad, alpha: pulse * 0.7 });
          gfx.stroke({ width: 1.6, color: ink });
          break;
        }
      }
    }
  }

  /* ------------------------------------------------------------------------ */
  /* 热点悬停粉笔光环 + 按 H 瞬时显露水彩星光脉动                              */
  /* ------------------------------------------------------------------------ */

  private renderHotspotVisuals(): void {
    this.hotspotOverlayGfx.clear();
    if (!this.currentScene) return;

    const now = Date.now();
    const pulsing = now < this.hotspotPulseUntil;

    // 1. 按 H 瞬时显露：所有可见热点与出口绽放绘本水彩星光脉动
    if (pulsing) {
      const remain = Math.max(0, (this.hotspotPulseUntil - now) / 2600);
      const wave = 0.6 + Math.sin(this.elapsed * 6.5) * 0.4;
      const alpha = Math.min(1, remain * 1.8) * wave;

      for (const hs of this.currentScene.hotspots) {
        if (!this.isHotspotVisible(hs)) continue;
        const cx = hs.bounds.x + hs.bounds.width * 0.5;
        const cy = hs.bounds.y + hs.bounds.height * 0.5;
        this.drawStarSparkle(cx, cy, hs.kind === 'puzzle' ? 0xf5bf55 : 0xfff0be, alpha);
      }

      for (const exit of this.currentScene.exits) {
        const cx = exit.bounds.x + exit.bounds.width * 0.5;
        const cy = exit.bounds.y + exit.bounds.height * 0.5;
        this.drawStarSparkle(cx, cy, 0x9ce2e8, alpha * 0.9);
      }
    }

    // 2. 鼠标悬停柔和手绘粉笔光环
    if (this.hoveredHotspot) {
      const b = this.hoveredHotspot.bounds;
      const cx = b.x + b.width * 0.5;
      const cy = b.y + b.height * 0.5;
      const rx = Math.max(24, b.width * 0.54);
      const ry = Math.max(20, b.height * 0.54);
      const breath = 1 + Math.sin(this.elapsed * 4.5) * 0.04;

      this.hotspotOverlayGfx.ellipse(cx, cy, rx * breath, ry * breath);
      this.hotspotOverlayGfx.fill({ color: 0xfff3cf, alpha: 0.1 });
      this.hotspotOverlayGfx.stroke({ width: 2.2, color: 0xfbf0cc, alpha: 0.72 });

      this.hotspotOverlayGfx.ellipse(cx, cy, rx * 0.92 * breath, ry * 0.92 * breath);
      this.hotspotOverlayGfx.stroke({ width: 1.2, color: 0xf4b860, alpha: 0.45 });
    } else if (this.hoveredExit) {
      const b = this.hoveredExit.bounds;
      const cx = b.x + b.width * 0.5;
      const cy = b.y + b.height * 0.5;
      const r = 24 + Math.sin(this.elapsed * 4.2) * 2.5;
      this.hotspotOverlayGfx.circle(cx, cy, r);
      this.hotspotOverlayGfx.fill({ color: 0xdff5fa, alpha: 0.14 });
      this.hotspotOverlayGfx.stroke({ width: 2.2, color: 0xfbf3e0, alpha: 0.8 });
    }
  }

  private drawStarSparkle(cx: number, cy: number, color: number, alpha: number): void {
    const r = 13 + Math.sin(this.elapsed * 5 + cx * 0.02) * 3;
    this.hotspotOverlayGfx.circle(cx, cy, r * 1.45);
    this.hotspotOverlayGfx.fill({ color, alpha: alpha * 0.18 });
    this.hotspotOverlayGfx.circle(cx, cy, r);
    this.hotspotOverlayGfx.stroke({ width: 1.8, color: 0xfff8e2, alpha: alpha * 0.82 });

    // 四角绘本星光
    this.hotspotOverlayGfx.moveTo(cx, cy - r * 0.85);
    this.hotspotOverlayGfx.lineTo(cx, cy + r * 0.85);
    this.hotspotOverlayGfx.moveTo(cx - r * 0.85, cy);
    this.hotspotOverlayGfx.lineTo(cx + r * 0.85, cy);
    this.hotspotOverlayGfx.stroke({ width: 2.2, color: 0xfffdf5, alpha: alpha * 0.9, cap: 'round' });
  }

  private renderWalkMarkers(dt: number): void {
    this.walkMarkerGfx.clear();
    for (let i = this.walkMarkers.length - 1; i >= 0; i -= 1) {
      const m = this.walkMarkers[i];
      m.age += dt;
      if (m.age >= m.maxAge) {
        this.walkMarkers.splice(i, 1);
        continue;
      }
      const p = m.age / m.maxAge;
      const rad = 6 + p * 22;
      const alpha = (1 - p) * 0.65;
      this.walkMarkerGfx.ellipse(m.x, m.y, rad, rad * 0.34);
      this.walkMarkerGfx.stroke({ width: 2.0, color: 0xfff3d4, alpha });
    }
  }

  /* ------------------------------------------------------------------------ */
  /* 安全销毁与资源清理                                                        */
  /* ------------------------------------------------------------------------ */

  public destroy(): void {
    this.destroyed = true;
    this.mounted = false;

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    if (this.app) {
      const canvas = this.app.canvas;
      if (this.boundPointerMove) canvas.removeEventListener('pointermove', this.boundPointerMove);
      if (this.boundPointerDown) canvas.removeEventListener('pointerdown', this.boundPointerDown);
      if (this.boundPointerLeave) canvas.removeEventListener('pointerleave', this.boundPointerLeave);

      this.app.destroy(true, { children: true });
      this.app = null;
    }

    this.puppets.clear();
    this.propNodes = [];
    this.textureCache.clear();
    this.microLife.clear();
  }
}
