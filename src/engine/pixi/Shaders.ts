/**
 * 《希尔达：黄昏的回声·归途 V5.0》PixiJS 8 光影着色器与氛围渲染层
 * 全面支持 WebGPU (WGSL) 与 WebGL2 (GLSL) 双后端无缝运行：
 * 1. StorybookPaperFilter — 冷压水彩纸纤维肌理 + 柔和胶片暗角 + 暖纸微润色
 * 2. DynamicLightLayer   — 环境暮色色调 + 多点动态暖光/提灯呼吸光晕/壁炉火光/苔藓荧光
 * 3. GodRayLayer         — 斜射丁达尔窗光/林间体积光柱 + 光柱悬浮微尘
 * 4. WaterRippleLayer    — 水洼与溪流实时倒影波纹带 + 扩散雨滴/脚步涟漪
 */

import {
  Container,
  Filter,
  GlProgram,
  GpuProgram,
  Graphics,
  Sprite,
  Texture,
  UniformGroup,
  defaultFilterVert,
} from 'pixi.js';
import {
  STAGE_HEIGHT,
  STAGE_WIDTH,
  type LightSourceDef,
  type WeatherProfile,
} from '../../state/types';

/* -------------------------------------------------------------------------- */
/* 工具函数：色彩解析与径向光晕纹理缓存                                          */
/* -------------------------------------------------------------------------- */

export function parseHexColor(color: string | number, fallback = 0xf4b860): number {
  if (typeof color === 'number' && Number.isFinite(color)) return color;
  if (typeof color !== 'string') return fallback;
  const cleaned = color.trim().replace(/^#/, '');
  const parsed = Number.parseInt(cleaned, 16);
  return Number.isFinite(parsed) ? parsed : fallback;
}

let cachedGlowTexture: Texture | null = null;
let cachedRayTexture: Texture | null = null;

function getSoftGlowTexture(): Texture {
  if (cachedGlowTexture) return cachedGlowTexture;
  if (typeof document === 'undefined') return Texture.WHITE;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.22, 'rgba(255, 250, 240, 0.72)');
    grad.addColorStop(0.52, 'rgba(255, 240, 220, 0.28)');
    grad.addColorStop(0.82, 'rgba(255, 235, 210, 0.06)');
    grad.addColorStop(1.0, 'rgba(255, 235, 210, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  cachedGlowTexture = Texture.from(canvas);
  return cachedGlowTexture;
}

function getGodRayTexture(): Texture {
  if (cachedRayTexture) return cachedRayTexture;
  if (typeof document === 'undefined') return Texture.WHITE;

  const w = 160;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const horiz = ctx.createLinearGradient(0, 0, w, 0);
    horiz.addColorStop(0.0, 'rgba(255,255,255,0)');
    horiz.addColorStop(0.28, 'rgba(255,252,240,0.55)');
    horiz.addColorStop(0.5, 'rgba(255,255,248,0.92)');
    horiz.addColorStop(0.72, 'rgba(255,252,240,0.55)');
    horiz.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = horiz;
    ctx.fillRect(0, 0, w, h);

    // 纵向衰减，顶部亮底部渐散
    ctx.globalCompositeOperation = 'destination-in';
    const vert = ctx.createLinearGradient(0, 0, 0, h);
    vert.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    vert.addColorStop(0.14, 'rgba(255,255,255,0.95)');
    vert.addColorStop(0.65, 'rgba(255,255,255,0.45)');
    vert.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = vert;
    ctx.fillRect(0, 0, w, h);
  }
  cachedRayTexture = Texture.from(canvas);
  return cachedRayTexture;
}

/* -------------------------------------------------------------------------- */
/* 1. StorybookPaperFilter (WebGPU WGSL + WebGL2 GLSL 双端滤镜)                 */
/* -------------------------------------------------------------------------- */

const PAPER_WGSL = /* wgsl */ `
struct GlobalFilterUniforms {
  uInputSize: vec4<f32>,
  uInputPixel: vec4<f32>,
  uInputClamp: vec4<f32>,
  uOutputFrame: vec4<f32>,
  uGlobalFrame: vec4<f32>,
  uOutputTexture: vec4<f32>,
};

struct PaperUniforms {
  uTime: f32,
  uGrain: f32,
  uVignette: f32,
  uWarmth: f32,
};

@group(0) @binding(0) var<uniform> gfu: GlobalFilterUniforms;
@group(0) @binding(1) var uTexture: texture_2d<f32>;
@group(0) @binding(2) var uSampler: sampler;
@group(1) @binding(0) var<uniform> paperUniforms: PaperUniforms;

struct VSOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

fn filterVertexPosition(aPosition: vec2<f32>) -> vec4<f32> {
  var position = aPosition * gfu.uOutputFrame.zw + gfu.uOutputFrame.xy;
  position.x = position.x * (2.0 / gfu.uOutputTexture.x) - 1.0;
  position.y = position.y * (2.0 * gfu.uOutputTexture.z / gfu.uOutputTexture.y) - gfu.uOutputTexture.z;
  return vec4<f32>(position, 0.0, 1.0);
}

fn filterTextureCoord(aPosition: vec2<f32>) -> vec2<f32> {
  return aPosition * (gfu.uOutputFrame.zw * gfu.uInputSize.zw);
}

@vertex
fn mainVertex(@location(0) aPosition: vec2<f32>) -> VSOutput {
  return VSOutput(
    filterVertexPosition(aPosition),
    filterTextureCoord(aPosition),
  );
}

fn hash21(p: vec2<f32>) -> f32 {
  var p3 = fract(vec3<f32>(p.x, p.y, p.x) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

fn coldPressPaper(px: vec2<f32>) -> f32 {
  let fine = hash21(floor(px * 0.85));
  let fiberX = sin(px.y * 0.24 + hash21(floor(px * 0.12)) * 6.283) * 0.5 + 0.5;
  let fiberY = cos(px.x * 0.19 + hash21(floor(px * 0.09)) * 6.283) * 0.5 + 0.5;
  return (fine * 0.52 + fiberX * 0.26 + fiberY * 0.22) - 0.5;
}

@fragment
fn mainFragment(
  @location(0) uv: vec2<f32>,
  @builtin(position) position: vec4<f32>,
) -> @location(0) vec4<f32> {
  var sample = textureSample(uTexture, uSampler, uv);
  if (sample.a <= 0.0001) {
    return sample;
  }

  var rgb = sample.rgb / sample.a;

  // 冷压水彩纸颗粒（轻柔不刺眼，随极慢时间微呼吸）
  let paperVal = coldPressPaper(position.xy + vec2<f32>(paperUniforms.uTime * 0.35, 0.0));
  rgb += vec3<f32>(paperVal * paperUniforms.uGrain);

  // 温暖北欧绘本纸基微调色
  let warmTint = vec3<f32>(1.0 + paperUniforms.uWarmth * 0.45, 1.0 + paperUniforms.uWarmth * 0.18, 1.0 - paperUniforms.uWarmth * 0.32);
  rgb *= warmTint;

  // 柔和胶片暗角（边缘呈深松茶褐，绝非脏黑）
  let normPos = (position.xy - gfu.uOutputFrame.xy) / max(gfu.uOutputFrame.zw, vec2<f32>(1.0, 1.0));
  let centered = (normPos - vec2<f32>(0.5, 0.5)) * vec2<f32>(1.15, 1.0);
  let dist = dot(centered, centered);
  let vig = clamp(1.0 - dist * paperUniforms.uVignette * 1.45, 0.55, 1.0);
  let edgeColor = vec3<f32>(0.09, 0.12, 0.15);
  rgb = mix(edgeColor, rgb, vig);

  return vec4<f32>(clamp(rgb, vec3<f32>(0.0), vec3<f32>(1.0)) * sample.a, sample.a);
}
`;

const PAPER_FRAG_GLSL = /* glsl */ `
in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform float uTime;
uniform float uGrain;
uniform float uVignette;
uniform float uWarmth;

float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float coldPressPaper(vec2 px) {
  float fine = hash21(floor(px * 0.85));
  float fiberX = sin(px.y * 0.24 + hash21(floor(px * 0.12)) * 6.283) * 0.5 + 0.5;
  float fiberY = cos(px.x * 0.19 + hash21(floor(px * 0.09)) * 6.283) * 0.5 + 0.5;
  return (fine * 0.52 + fiberX * 0.26 + fiberY * 0.22) - 0.5;
}

void main() {
  vec4 sampleColor = texture(uTexture, vTextureCoord);
  if (sampleColor.a <= 0.0001) {
    finalColor = sampleColor;
    return;
  }

  vec3 rgb = sampleColor.rgb / sampleColor.a;

  float paperVal = coldPressPaper(gl_FragCoord.xy + vec2(uTime * 0.35, 0.0));
  rgb += vec3(paperVal * uGrain);

  vec3 warmTint = vec3(1.0 + uWarmth * 0.45, 1.0 + uWarmth * 0.18, 1.0 - uWarmth * 0.32);
  rgb *= warmTint;

  vec2 centered = (vTextureCoord - vec2(0.5, 0.5)) * vec2(1.15, 1.0);
  float dist = dot(centered, centered);
  float vig = clamp(1.0 - dist * uVignette * 1.45, 0.55, 1.0);
  vec3 edgeColor = vec3(0.09, 0.12, 0.15);
  rgb = mix(edgeColor, rgb, vig);

  finalColor = vec4(clamp(rgb, 0.0, 1.0) * sampleColor.a, sampleColor.a);
}
`;

export interface StorybookPaperFilterOptions {
  grain?: number;
  vignette?: number;
  warmth?: number;
}

export class StorybookPaperFilter extends Filter {
  private reducedMotion = false;
  private baseGrain: number;
  private baseVignette: number;

  constructor(options: StorybookPaperFilterOptions = {}) {
    const grain = options.grain ?? 0.042;
    const vignette = options.vignette ?? 0.3;
    const warmth = options.warmth ?? 0.045;

    const gpuProgram = GpuProgram.from({
      vertex: { source: PAPER_WGSL, entryPoint: 'mainVertex' },
      fragment: { source: PAPER_WGSL, entryPoint: 'mainFragment' },
    });

    const glProgram = GlProgram.from({
      vertex: defaultFilterVert,
      fragment: PAPER_FRAG_GLSL,
      name: 'storybook-paper-filter',
    });

    super({
      gpuProgram,
      glProgram,
      resources: {
        paperUniforms: new UniformGroup({
          uTime: { value: 0, type: 'f32' },
          uGrain: { value: grain, type: 'f32' },
          uVignette: { value: vignette, type: 'f32' },
          uWarmth: { value: warmth, type: 'f32' },
        }),
      },
    });

    this.baseGrain = grain;
    this.baseVignette = vignette;
  }

  public setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
    const u = this.resources.paperUniforms.uniforms;
    u.uGrain = enabled ? this.baseGrain * 0.5 : this.baseGrain;
    u.uVignette = enabled ? this.baseVignette * 0.85 : this.baseVignette;
  }

  public setWarmth(warmth: number): void {
    this.resources.paperUniforms.uniforms.uWarmth = warmth;
  }

  public update(dt: number): void {
    if (this.reducedMotion) return;
    const u = this.resources.paperUniforms.uniforms;
    u.uTime = (u.uTime + dt) % 1000;
  }
}

/* -------------------------------------------------------------------------- */
/* 2. DynamicLightLayer — 多点动态暖光、壁炉火光、随身提灯与环境暮色             */
/* -------------------------------------------------------------------------- */

interface LightNode {
  def: LightSourceDef;
  coreSprite: Sprite;
  haloSprite: Sprite;
  phase: number;
}

export class DynamicLightLayer extends Container {
  private ambientWash: Graphics;
  private lightsContainer: Container;
  private lightNodes: LightNode[] = [];
  private lanternCore: Sprite;
  private lanternHalo: Sprite;
  private lanternVisible = false;
  private lanternShaded = false;
  private lanternPos = { x: STAGE_WIDTH * 0.5, y: STAGE_HEIGHT * 0.72 };
  private elapsed = 0;
  private reducedMotion = false;
  private lightningFlash = 0;
  private flashOverlay: Graphics;

  constructor() {
    super();
    this.label = 'DynamicLightLayer';

    this.ambientWash = new Graphics();
    this.addChild(this.ambientWash);

    this.lightsContainer = new Container();
    this.addChild(this.lightsContainer);

    const glowTex = getSoftGlowTexture();
    this.lanternHalo = new Sprite(glowTex);
    this.lanternHalo.anchor.set(0.5);
    this.lanternHalo.blendMode = 'add';
    this.lanternHalo.tint = 0xf6b95c;
    this.lanternHalo.alpha = 0;

    this.lanternCore = new Sprite(glowTex);
    this.lanternCore.anchor.set(0.5);
    this.lanternCore.blendMode = 'add';
    this.lanternCore.tint = 0xffe6b3;
    this.lanternCore.alpha = 0;

    this.lightsContainer.addChild(this.lanternHalo, this.lanternCore);

    this.flashOverlay = new Graphics();
    this.flashOverlay.rect(-120, -120, STAGE_WIDTH + 240, STAGE_HEIGHT + 240);
    this.flashOverlay.fill({ color: 0xeaf4ff, alpha: 1 });
    this.flashOverlay.alpha = 0;
    this.addChild(this.flashOverlay);
  }

  public setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
  }

  public configure(weather: WeatherProfile, lights: LightSourceDef[]): void {
    // 清理旧光源
    for (const node of this.lightNodes) {
      this.lightsContainer.removeChild(node.haloSprite);
      this.lightsContainer.removeChild(node.coreSprite);
      node.haloSprite.destroy();
      node.coreSprite.destroy();
    }
    this.lightNodes = [];

    // 重绘柔和环境色罩
    this.ambientWash.clear();
    const tint = parseHexColor(weather.ambientTint, 0x162b38);
    const alpha = Math.max(0, Math.min(0.45, weather.ambientAlpha * 0.62));
    if (alpha > 0.005) {
      this.ambientWash.rect(-140, -140, STAGE_WIDTH + 280, STAGE_HEIGHT + 280);
      this.ambientWash.fill({ color: tint, alpha });
    }

    const glowTex = getSoftGlowTexture();
    for (let i = 0; i < lights.length; i += 1) {
      const def = lights[i];
      if (def.kind === 'window_ray' || def.kind === 'sunbeam') {
        // 体积光柱由 GodRayLayer 专属负责，这里只加一点柔和落地漫反射
        const bounce = new Sprite(glowTex);
        bounce.anchor.set(0.5);
        bounce.position.set(def.x, Math.min(STAGE_HEIGHT - 80, def.y + def.radius * 0.72));
        bounce.width = def.radius * 1.45;
        bounce.height = def.radius * 0.55;
        bounce.tint = parseHexColor(def.color, 0xffdfb0);
        bounce.blendMode = 'add';
        bounce.alpha = Math.min(0.32, def.intensity * 0.28);

        const core = new Sprite(glowTex);
        core.anchor.set(0.5);
        core.position.set(def.x, def.y);
        core.width = def.radius * 0.55;
        core.height = def.radius * 0.55;
        core.tint = parseHexColor(def.color, 0xfff0cc);
        core.blendMode = 'add';
        core.alpha = Math.min(0.24, def.intensity * 0.22);

        this.lightsContainer.addChild(bounce, core);
        this.lightNodes.push({ def, haloSprite: bounce, coreSprite: core, phase: i * 1.73 });
        continue;
      }

      const colorNum = parseHexColor(def.color, 0xf6b95c);
      const halo = new Sprite(glowTex);
      halo.anchor.set(0.5);
      halo.position.set(def.x, def.y);
      halo.width = def.radius * 2.25;
      halo.height = def.radius * 2.25;
      halo.tint = colorNum;
      halo.blendMode = 'add';

      const core = new Sprite(glowTex);
      core.anchor.set(0.5);
      core.position.set(def.x, def.y);
      core.width = def.radius * 0.85;
      core.height = def.radius * 0.85;
      core.tint = def.kind === 'glow_moss' || def.kind === 'crystal' ? 0xd9fff2 : 0xfff2d2;
      core.blendMode = 'add';

      this.lightsContainer.addChild(halo, core);
      this.lightNodes.push({ def, haloSprite: halo, coreSprite: core, phase: i * 1.91 });
    }
  }

  public setPlayerLantern(
    visible: boolean,
    x: number,
    y: number,
    shaded = false,
  ): void {
    this.lanternVisible = visible;
    this.lanternShaded = shaded;
    this.lanternPos.x = x;
    this.lanternPos.y = y;
  }

  public triggerLightning(intensity = 0.72): void {
    if (this.reducedMotion) return;
    this.lightningFlash = Math.max(this.lightningFlash, intensity);
  }

  public update(dt: number, flags: Record<string, boolean>): void {
    this.elapsed += dt;

    for (const node of this.lightNodes) {
      const { def, haloSprite, coreSprite, phase } = node;
      const flagActive =
        (!def.activeWhenFlag || Boolean(flags[def.activeWhenFlag])) &&
        (!def.inactiveWhenFlag || !flags[def.inactiveWhenFlag]);

      haloSprite.visible = flagActive;
      coreSprite.visible = flagActive;
      if (!flagActive) continue;

      const flickerSpeed = def.flickerSpeed ?? (def.kind === 'fireplace' ? 6.5 : 2.1);
      const flickerAmp = this.reducedMotion
        ? 0.015
        : (def.flickerAmount ?? (def.kind === 'fireplace' ? 0.16 : 0.06));

      const wave =
        Math.sin(this.elapsed * flickerSpeed + phase) * 0.65 +
        Math.sin(this.elapsed * (flickerSpeed * 2.17) + phase * 1.7) * 0.35;
      const factor = 1 + wave * flickerAmp;

      const baseAlpha = Math.max(0.05, Math.min(0.85, def.intensity * 0.48));
      haloSprite.alpha = baseAlpha * factor;
      coreSprite.alpha = Math.min(0.75, baseAlpha * 0.72 * factor);

      if (def.kind === 'fireplace' && !this.reducedMotion) {
        const s = 1 + wave * 0.06;
        haloSprite.width = def.radius * 2.25 * s;
        haloSprite.height = def.radius * 2.15 * s;
      }
    }

    // 玩家随身黄铜提灯 / 红围巾柔光灯（克制柔和暖晕，温暖照亮周边而不洗白角色五官与墨线）
    if (this.lanternVisible) {
      const breath = this.reducedMotion ? 1 : 1 + Math.sin(this.elapsed * 2.8) * 0.035;
      const radius = this.lanternShaded ? 175 : 215;
      this.lanternHalo.visible = true;
      this.lanternCore.visible = true;
      this.lanternHalo.position.set(this.lanternPos.x, this.lanternPos.y);
      this.lanternCore.position.set(this.lanternPos.x, this.lanternPos.y);
      this.lanternHalo.width = radius * 2.0 * breath;
      this.lanternHalo.height = radius * 1.9 * breath;
      this.lanternCore.width = radius * 0.62 * breath;
      this.lanternCore.height = radius * 0.62 * breath;
      this.lanternHalo.tint = this.lanternShaded ? 0xe8895a : 0xf4b659;
      this.lanternCore.tint = this.lanternShaded ? 0xffcfa8 : 0xffe8b5;
      this.lanternHalo.alpha = (this.lanternShaded ? 0.14 : 0.18) * breath;
      this.lanternCore.alpha = (this.lanternShaded ? 0.09 : 0.11) * breath;
    } else {
      this.lanternHalo.visible = false;
      this.lanternCore.visible = false;
    }

    // 雷暴全屏照亮衰减
    if (this.lightningFlash > 0.005) {
      this.flashOverlay.alpha = this.lightningFlash * 0.65;
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.2);
    } else {
      this.flashOverlay.alpha = 0;
    }
  }
}

/* -------------------------------------------------------------------------- */
/* 3. GodRayLayer — 斜射丁达尔窗光、林间光柱与漂浮尘埃                          */
/* -------------------------------------------------------------------------- */

interface RayBeam {
  def: LightSourceDef;
  sprite: Sprite;
  baseAlpha: number;
  baseAngle: number;
  phase: number;
}

interface RayMote {
  graphic: Graphics;
  originX: number;
  originY: number;
  driftX: number;
  driftY: number;
  phase: number;
  speed: number;
}

export class GodRayLayer extends Container {
  private beams: RayBeam[] = [];
  private motes: RayMote[] = [];
  private elapsed = 0;
  private reducedMotion = false;

  constructor() {
    super();
    this.label = 'GodRayLayer';
  }

  public setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
  }

  public configure(lights: LightSourceDef[]): void {
    for (const b of this.beams) {
      this.removeChild(b.sprite);
      b.sprite.destroy();
    }
    for (const m of this.motes) {
      this.removeChild(m.graphic);
      m.graphic.destroy();
    }
    this.beams = [];
    this.motes = [];

    const rayTex = getGodRayTexture();
    const rayLights = lights.filter(
      (l) => l.kind === 'window_ray' || l.kind === 'sunbeam' || l.kind === 'beacon',
    );

    for (let i = 0; i < rayLights.length; i += 1) {
      const def = rayLights[i];
      const angleDeg = def.angleDeg ?? (def.kind === 'beacon' ? 18 : 26);
      const baseAngle = (angleDeg * Math.PI) / 180;
      const colorNum = parseHexColor(def.color, 0xffe4b0);

      // 每道光柱叠加主光带 + 柔和次光带，层次更接近水粉绘本
      for (let sub = 0; sub < 2; sub += 1) {
        const sp = new Sprite(rayTex);
        sp.anchor.set(0.5, 0.02);
        sp.position.set(def.x + (sub === 0 ? 0 : 34), def.y - 16);
        sp.width = def.radius * (sub === 0 ? 0.72 : 1.05);
        sp.height = Math.max(420, def.radius * 2.4);
        sp.rotation = baseAngle + (sub === 0 ? 0 : 0.045);
        sp.tint = colorNum;
        sp.blendMode = 'add';
        const baseAlpha = Math.min(0.28, def.intensity * (sub === 0 ? 0.24 : 0.13));
        sp.alpha = baseAlpha;
        this.addChild(sp);

        this.beams.push({
          def,
          sprite: sp,
          baseAlpha,
          baseAngle: sp.rotation,
          phase: i * 1.4 + sub * 2.1,
        });
      }

      // 丁达尔光束中的柔和微尘
      const moteCount = 10;
      for (let k = 0; k < moteCount; k += 1) {
        const g = new Graphics();
        const r = 1.4 + (k % 3) * 0.8;
        g.circle(0, 0, r);
        g.fill({ color: 0xfff5dc, alpha: 0.75 });
        const spreadX = (Math.random() - 0.5) * def.radius * 0.75;
        const spreadY = Math.random() * def.radius * 1.4;
        g.position.set(def.x + spreadX, def.y + spreadY);
        g.blendMode = 'add';
        this.addChild(g);

        this.motes.push({
          graphic: g,
          originX: def.x + spreadX,
          originY: def.y + spreadY,
          driftX: 14 + Math.random() * 18,
          driftY: 18 + Math.random() * 24,
          phase: Math.random() * Math.PI * 2,
          speed: 0.45 + Math.random() * 0.55,
        });
      }
    }
  }

  public update(dt: number, flags: Record<string, boolean>): void {
    this.elapsed += dt;
    const motionScale = this.reducedMotion ? 0.15 : 1;

    for (const beam of this.beams) {
      const visible =
        (!beam.def.activeWhenFlag || Boolean(flags[beam.def.activeWhenFlag])) &&
        (!beam.def.inactiveWhenFlag || !flags[beam.def.inactiveWhenFlag]);
      beam.sprite.visible = visible;
      if (!visible) continue;

      const sway = Math.sin(this.elapsed * 0.55 + beam.phase) * 0.022 * motionScale;
      const pulse = 0.88 + Math.sin(this.elapsed * 0.85 + beam.phase) * 0.12 * motionScale;
      beam.sprite.rotation = beam.baseAngle + sway;
      beam.sprite.alpha = beam.baseAlpha * pulse;
    }

    for (const mote of this.motes) {
      if (this.reducedMotion) {
        mote.graphic.alpha = 0.28;
        continue;
      }
      const t = this.elapsed * mote.speed + mote.phase;
      mote.graphic.position.set(
        mote.originX + Math.sin(t) * mote.driftX,
        mote.originY + Math.cos(t * 0.75) * mote.driftY,
      );
      mote.graphic.alpha = 0.22 + (Math.sin(t * 1.6) * 0.5 + 0.5) * 0.45;
    }
  }
}

/* -------------------------------------------------------------------------- */
/* 4. WaterRippleLayer — 水洼/溪流实时倒影微光与雨滴/脚步扩散涟漪               */
/* -------------------------------------------------------------------------- */

interface ExpandingRipple {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  maxRadius: number;
  color: number;
}

export class WaterRippleLayer extends Container {
  private shimmerGfx: Graphics;
  private rippleGfx: Graphics;
  private ripples: ExpandingRipple[] = [];
  private active = false;
  private waterBandY = 760;
  private rippleColor = 0xb9dff0;
  private spawnTimer = 0;
  private rainRate = 0;
  private elapsed = 0;
  private reducedMotion = false;

  constructor() {
    super();
    this.label = 'WaterRippleLayer';
    this.shimmerGfx = new Graphics();
    this.rippleGfx = new Graphics();
    this.addChild(this.shimmerGfx, this.rippleGfx);
  }

  public setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
  }

  public configure(weather: WeatherProfile): void {
    this.ripples = [];
    this.shimmerGfx.clear();
    this.rippleGfx.clear();

    this.active = Boolean(weather.hasRainRipples || weather.waterBandY !== undefined);
    this.waterBandY = weather.waterBandY ?? 770;
    this.rainRate = weather.hasRainRipples
      ? weather.kind === 'heavy_storm'
        ? 14
        : 6.5
      : 1.4;
    this.rippleColor =
      weather.kind === 'mist_glow'
        ? 0x9ef0dc
        : weather.kind === 'dawn_breeze'
          ? 0xfadca6
          : 0xb7d9eb;
  }

  public spawnRipple(x: number, y: number, maxRadius = 28, color?: number): void {
    if (this.ripples.length > 48) {
      this.ripples.shift();
    }
    this.ripples.push({
      x,
      y,
      age: 0,
      maxAge: 0.72 + Math.random() * 0.35,
      maxRadius,
      color: color ?? this.rippleColor,
    });
  }

  public update(dt: number): void {
    this.elapsed += dt;
    this.shimmerGfx.clear();
    this.rippleGfx.clear();

    if (!this.active && this.ripples.length === 0) return;

    // 柔和水平倒影微光带
    if (this.active) {
      const bands = 14;
      for (let i = 0; i < bands; i += 1) {
        const seed = i * 113.7;
        const bx = ((seed * 13.3 + (this.reducedMotion ? 0 : Math.sin(this.elapsed * 0.9 + i) * 16)) % (STAGE_WIDTH - 140)) + 70;
        const by = this.waterBandY + ((i * 29) % 105) - 18;
        const bw = 34 + (i % 4) * 20;
        const alpha =
          (0.08 + (this.reducedMotion ? 0.04 : (Math.sin(this.elapsed * 2.1 + i * 1.3) * 0.5 + 0.5) * 0.12));
        this.shimmerGfx.roundRect(bx - bw / 2, by, bw, 2.2, 1.5);
        this.shimmerGfx.fill({ color: this.rippleColor, alpha });
      }

      if (!this.reducedMotion && this.rainRate > 0) {
        this.spawnTimer += dt * this.rainRate;
        while (this.spawnTimer >= 1) {
          this.spawnTimer -= 1;
          const rx = 60 + Math.random() * (STAGE_WIDTH - 120);
          const ry = this.waterBandY - 24 + Math.random() * 120;
          this.spawnRipple(rx, Math.min(STAGE_HEIGHT - 16, ry), 14 + Math.random() * 16);
        }
      }
    }

    // 扩散椭圆涟漪（透视扁平 2.5D）
    for (let i = this.ripples.length - 1; i >= 0; i -= 1) {
      const r = this.ripples[i];
      r.age += dt;
      if (r.age >= r.maxAge) {
        this.ripples.splice(i, 1);
        continue;
      }
      const p = r.age / r.maxAge;
      const rad = 3 + r.maxRadius * (1 - (1 - p) * (1 - p));
      const alpha = (1 - p) * 0.42;

      this.rippleGfx.ellipse(r.x, r.y, rad, rad * 0.31);
      this.rippleGfx.stroke({ width: 1.4, color: r.color, alpha });

      if (p > 0.25 && p < 0.85) {
        const innerRad = rad * 0.58;
        this.rippleGfx.ellipse(r.x, r.y, innerRad, innerRad * 0.31);
        this.rippleGfx.stroke({ width: 1.0, color: r.color, alpha: alpha * 0.55 });
      }
    }
  }
}
