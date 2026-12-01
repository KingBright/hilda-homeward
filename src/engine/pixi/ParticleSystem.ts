/**
 * 《希尔达：黄昏的回声·归途 V5.0》物理氛围粒子系统
 * 依据场景 WeatherProfile 驱动：
 * - 雨丝 + 落地飞溅小水花 + 联动 WaterRippleLayer 产生圆涟漪
 * - 山雾飘带（多层次低对比流动冷雾）
 * - 萤火虫与荧光孢子（柔和呼吸轨迹）
 * - 蒸汽白烟与壁炉跃动火星
 * - 雷暴随机闪电（触发全屏照亮 + 镜头微震 + 角色惊吓微互动回调）
 * - 晨光浮尘、角色脚步尘土 / 雨洼水花
 */

import { Container, Graphics } from 'pixi.js';
import {
  STAGE_HEIGHT,
  STAGE_WIDTH,
  type LightSourceDef,
  type SurfaceMaterial,
  type WeatherProfile,
} from '../../state/types';

interface RainDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  alpha: number;
  splashY: number;
}

interface FloatingParticle {
  kind: 'firefly' | 'dust' | 'steam' | 'spark' | 'fog' | 'footstep' | 'splash';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  maxAlpha: number;
  age: number;
  maxAge: number;
  phase: number;
  color: number;
}

export interface ParticleSystemCallbacks {
  onRainImpact?: (x: number, y: number) => void;
  onLightning?: (intensity: number) => void;
}

export class ParticleSystem extends Container {
  private weatherGfx: Graphics;
  private glowGfx: Graphics;
  private rainDrops: RainDrop[] = [];
  private particles: FloatingParticle[] = [];
  private weather: WeatherProfile | null = null;
  private fireplacePoints: Array<{ x: number; y: number }> = [];
  private reducedMotion = false;
  private elapsed = 0;
  private lightningCooldown = 5.5;
  private callbacks: ParticleSystemCallbacks;

  constructor(callbacks: ParticleSystemCallbacks = {}) {
    super();
    this.label = 'ParticleSystem';
    this.callbacks = callbacks;

    this.weatherGfx = new Graphics();
    this.glowGfx = new Graphics();
    this.glowGfx.blendMode = 'add';
    this.addChild(this.weatherGfx, this.glowGfx);
  }

  public setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
  }

  public configure(weather: WeatherProfile, lights: LightSourceDef[]): void {
    this.weather = weather;
    this.rainDrops = [];
    this.particles = [];
    this.weatherGfx.clear();
    this.glowGfx.clear();
    this.lightningCooldown = 4.2 + Math.random() * 5.0;

    this.fireplacePoints = lights
      .filter((l) => l.kind === 'fireplace')
      .map((l) => ({ x: l.x, y: l.y }));

    // 1. 初始化雨滴
    if (weather.kind === 'rain' || weather.kind === 'heavy_storm') {
      const count = Math.round((weather.kind === 'heavy_storm' ? 150 : 78) * Math.max(0.35, weather.intensity));
      for (let i = 0; i < count; i += 1) {
        this.rainDrops.push(this.createRainDrop(true));
      }
    }

    // 2. 初始化山雾飘带
    const fogDensity =
      weather.fogDensity ??
      (weather.kind === 'fog' || weather.kind === 'mist_glow' ? 0.65 : weather.kind === 'heavy_storm' ? 0.25 : 0);
    if (fogDensity > 0.05) {
      const fogCount = Math.round(6 + fogDensity * 8);
      for (let i = 0; i < fogCount; i += 1) {
        this.particles.push({
          kind: 'fog',
          x: Math.random() * (STAGE_WIDTH + 400) - 200,
          y: STAGE_HEIGHT * (0.45 + Math.random() * 0.42),
          vx: (18 + Math.random() * 24) * (weather.windX >= 0 ? 1 : -1) * Math.max(0.4, Math.abs(weather.windX)),
          vy: 0,
          size: 160 + Math.random() * 180,
          alpha: 0,
          maxAlpha: Math.min(0.18, fogDensity * 0.2),
          age: Math.random() * 10,
          maxAge: 20 + Math.random() * 14,
          phase: Math.random() * Math.PI * 2,
          color: weather.kind === 'mist_glow' ? 0xc2ebe2 : 0xd5e4ea,
        });
      }
    }

    // 3. 初始化萤火虫 / 溶洞荧光孢子
    if (weather.hasFireflies || weather.kind === 'mist_glow') {
      const count = weather.kind === 'mist_glow' ? 32 : 22;
      for (let i = 0; i < count; i += 1) {
        this.particles.push({
          kind: 'firefly',
          x: 80 + Math.random() * (STAGE_WIDTH - 160),
          y: 120 + Math.random() * (STAGE_HEIGHT - 220),
          vx: (Math.random() - 0.5) * 16,
          vy: (Math.random() - 0.5) * 12,
          size: 2.2 + Math.random() * 2.4,
          alpha: 0.4,
          maxAlpha: 0.85,
          age: Math.random() * 6,
          maxAge: 9 + Math.random() * 7,
          phase: Math.random() * Math.PI * 2,
          color: weather.kind === 'mist_glow' ? 0x8ef5d4 : 0xffe48a,
        });
      }
    }

    // 4. 初始化室内/晨光浮尘
    if (weather.hasDustMotes || weather.kind === 'indoors_cozy' || weather.kind === 'dawn_breeze') {
      const count = 26;
      for (let i = 0; i < count; i += 1) {
        this.particles.push({
          kind: 'dust',
          x: Math.random() * STAGE_WIDTH,
          y: 80 + Math.random() * (STAGE_HEIGHT - 160),
          vx: (weather.windX * 14) + (Math.random() - 0.5) * 8,
          vy: -4 - Math.random() * 6,
          size: 1.5 + Math.random() * 1.8,
          alpha: 0.25,
          maxAlpha: 0.48,
          age: Math.random() * 8,
          maxAge: 10 + Math.random() * 8,
          phase: Math.random() * Math.PI * 2,
          color: weather.kind === 'dawn_breeze' ? 0xffe9ba : 0xf9e7c5,
        });
      }
    }
  }

  private createRainDrop(randomY: boolean): RainDrop {
    const w = this.weather;
    const isStorm = w?.kind === 'heavy_storm';
    const wind = (w?.windX ?? -0.25) * (isStorm ? 420 : 210);
    const vy = isStorm ? 960 + Math.random() * 260 : 660 + Math.random() * 200;
    return {
      x: Math.random() * (STAGE_WIDTH + 320) - 160,
      y: randomY ? Math.random() * STAGE_HEIGHT : -30 - Math.random() * 120,
      vx: wind,
      vy,
      len: isStorm ? 26 + Math.random() * 18 : 16 + Math.random() * 12,
      alpha: isStorm ? 0.34 + Math.random() * 0.2 : 0.22 + Math.random() * 0.18,
      splashY: (w?.waterBandY ?? 760) - 35 + Math.random() * 140,
    };
  }

  /** 角色行走脚步尘土或雨洼水花 */
  public emitFootstep(x: number, y: number, material: SurfaceMaterial): void {
    const count = material === 'puddle' ? 6 : 4;
    const color =
      material === 'puddle'
        ? 0xcbe9f7
        : material === 'grass'
          ? 0x99ab7c
          : material === 'wood'
            ? 0xd6b489
            : 0xc9c2b8;

    for (let i = 0; i < count; i += 1) {
      this.particles.push({
        kind: material === 'puddle' ? 'splash' : 'footstep',
        x: x + (Math.random() - 0.5) * 14,
        y: y - 2,
        vx: (Math.random() - 0.5) * (material === 'puddle' ? 75 : 34),
        vy: -(material === 'puddle' ? 42 + Math.random() * 48 : 16 + Math.random() * 22),
        size: material === 'puddle' ? 2.1 + Math.random() * 1.4 : 2.6 + Math.random() * 2.2,
        alpha: 0.65,
        maxAlpha: 0.65,
        age: 0,
        maxAge: material === 'puddle' ? 0.36 + Math.random() * 0.16 : 0.45 + Math.random() * 0.22,
        phase: Math.random() * Math.PI * 2,
        color,
      });
    }
  }

  /** 枝枝甩毛抖出水珠或机关触发火花 */
  public emitWaterShake(x: number, y: number): void {
    for (let i = 0; i < 10; i += 1) {
      const ang = -Math.PI * 0.85 + Math.random() * Math.PI * 0.7;
      const spd = 55 + Math.random() * 65;
      this.particles.push({
        kind: 'splash',
        x: x + (Math.random() - 0.5) * 16,
        y: y - 26 + (Math.random() - 0.5) * 10,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 1.8 + Math.random() * 1.4,
        alpha: 0.72,
        maxAlpha: 0.72,
        age: 0,
        maxAge: 0.42 + Math.random() * 0.18,
        phase: 0,
        color: 0xd4eefc,
      });
    }
  }

  public emitSparkBurst(x: number, y: number, color = 0xffd573, count = 12): void {
    for (let i = 0; i < count; i += 1) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.35;
      const spd = 40 + Math.random() * 75;
      this.particles.push({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 24,
        size: 2.2 + Math.random() * 1.8,
        alpha: 0.9,
        maxAlpha: 0.9,
        age: 0,
        maxAge: 0.55 + Math.random() * 0.35,
        phase: Math.random() * Math.PI * 2,
        color,
      });
    }
  }

  public update(dt: number): void {
    this.elapsed += dt;
    this.weatherGfx.clear();
    this.glowGfx.clear();

    const w = this.weather;
    if (!w) return;

    const motionFactor = this.reducedMotion ? 0.25 : 1;

    // 壁炉跃动火星持续生成
    if (!this.reducedMotion && this.fireplacePoints.length > 0 && Math.random() < dt * 7.5) {
      const fp = this.fireplacePoints[Math.floor(Math.random() * this.fireplacePoints.length)];
      this.particles.push({
        kind: 'spark',
        x: fp.x + (Math.random() - 0.5) * 44,
        y: fp.y + 12,
        vx: (Math.random() - 0.5) * 20,
        vy: -36 - Math.random() * 44,
        size: 1.6 + Math.random() * 1.8,
        alpha: 0.85,
        maxAlpha: 0.88,
        age: 0,
        maxAge: 0.9 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
        color: Math.random() > 0.35 ? 0xffbe55 : 0xff7e3b,
      });
    }

    // 蒸汽白烟持续生成
    if ((w.hasSteam || w.kind === 'steam') && Math.random() < dt * (this.reducedMotion ? 1.2 : 4.2)) {
      this.particles.push({
        kind: 'steam',
        x: 120 + Math.random() * (STAGE_WIDTH - 240),
        y: STAGE_HEIGHT * (0.55 + Math.random() * 0.32),
        vx: w.windX * 26 + (Math.random() - 0.5) * 14,
        vy: -22 - Math.random() * 24,
        size: 26 + Math.random() * 34,
        alpha: 0,
        maxAlpha: 0.16,
        age: 0,
        maxAge: 2.6 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
        color: 0xeaf2f5,
      });
    }

    // 雷暴闪电定时器
    if (w.hasLightning && !this.reducedMotion) {
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0) {
        this.lightningCooldown = 6.5 + Math.random() * 9.5;
        this.callbacks.onLightning?.(0.62 + Math.random() * 0.34);
      }
    }

    // 更新并绘制雨丝
    const rainColor = w.kind === 'heavy_storm' ? 0xcbe2f0 : 0xa9cce0;
    for (let i = 0; i < this.rainDrops.length; i += 1) {
      const drop = this.rainDrops[i];
      drop.x += drop.vx * dt * motionFactor;
      drop.y += drop.vy * dt * motionFactor;

      const dx = (drop.vx / drop.vy) * drop.len;
      this.weatherGfx.moveTo(drop.x, drop.y);
      this.weatherGfx.lineTo(drop.x - dx, drop.y - drop.len);
      this.weatherGfx.stroke({
        width: w.kind === 'heavy_storm' ? 1.55 : 1.15,
        color: rainColor,
        alpha: drop.alpha,
      });

      if (drop.y >= drop.splashY) {
        if (w.hasRainRipples && Math.random() < 0.22 && !this.reducedMotion) {
          this.callbacks.onRainImpact?.(drop.x, Math.min(STAGE_HEIGHT - 12, drop.splashY));
        }
        this.rainDrops[i] = this.createRainDrop(false);
      }
    }

    // 更新并绘制所有漂浮与交互粒子
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.age += dt;

      const isLooping = p.kind === 'firefly' || p.kind === 'dust' || p.kind === 'fog';
      if (!isLooping && p.age >= p.maxAge) {
        this.particles.splice(i, 1);
        continue;
      }

      if (p.kind === 'fog') {
        p.x += p.vx * dt * motionFactor;
        if (p.x > STAGE_WIDTH + 260) p.x = -260;
        if (p.x < -260) p.x = STAGE_WIDTH + 260;
        const driftY = Math.sin(this.elapsed * 0.4 + p.phase) * 14 * motionFactor;
        const a = p.maxAlpha * (0.75 + Math.sin(this.elapsed * 0.35 + p.phase) * 0.25);
        this.weatherGfx.ellipse(p.x, p.y + driftY, p.size, p.size * 0.28);
        this.weatherGfx.fill({ color: p.color, alpha: a });
        continue;
      }

      if (p.kind === 'firefly') {
        const t = this.elapsed * 1.1 + p.phase;
        p.x += (p.vx + Math.sin(t) * 18) * dt * motionFactor;
        p.y += (p.vy + Math.cos(t * 0.8) * 14) * dt * motionFactor;
        if (p.x < 40) p.x = STAGE_WIDTH - 40;
        if (p.x > STAGE_WIDTH - 40) p.x = 40;
        if (p.y < 80) p.y = STAGE_HEIGHT - 120;
        if (p.y > STAGE_HEIGHT - 100) p.y = 100;

        const pulse = this.reducedMotion ? 0.65 : 0.3 + (Math.sin(this.elapsed * 2.8 + p.phase) * 0.5 + 0.5) * 0.7;
        this.glowGfx.circle(p.x, p.y, p.size * 3.2);
        this.glowGfx.fill({ color: p.color, alpha: pulse * 0.24 });
        this.glowGfx.circle(p.x, p.y, p.size);
        this.glowGfx.fill({ color: 0xffffff, alpha: pulse * 0.82 });
        continue;
      }

      if (p.kind === 'dust') {
        p.x += (p.vx + Math.sin(this.elapsed * 0.7 + p.phase) * 6) * dt * motionFactor;
        p.y += p.vy * dt * motionFactor;
        if (p.y < 40) p.y = STAGE_HEIGHT - 80;
        if (p.x < -20) p.x = STAGE_WIDTH + 20;
        if (p.x > STAGE_WIDTH + 20) p.x = -20;

        const a = p.maxAlpha * (0.55 + Math.sin(this.elapsed * 1.3 + p.phase) * 0.45);
        this.glowGfx.circle(p.x, p.y, p.size);
        this.glowGfx.fill({ color: p.color, alpha: a });
        continue;
      }

      if (p.kind === 'steam') {
        const life = p.age / p.maxAge;
        p.x += (p.vx + Math.sin(this.elapsed * 1.5 + p.phase) * 10) * dt;
        p.y += p.vy * dt;
        const radius = p.size * (0.7 + life * 0.9);
        const alpha = p.maxAlpha * Math.sin(life * Math.PI);
        this.weatherGfx.circle(p.x, p.y, radius);
        this.weatherGfx.fill({ color: p.color, alpha });
        continue;
      }

      if (p.kind === 'spark') {
        const life = p.age / p.maxAge;
        p.x += (p.vx + Math.sin(this.elapsed * 6 + p.phase) * 14) * dt;
        p.y += p.vy * dt;
        p.vy += 12 * dt;
        const alpha = (1 - life) * p.maxAlpha;
        this.glowGfx.circle(p.x, p.y, p.size * 2.2);
        this.glowGfx.fill({ color: p.color, alpha: alpha * 0.35 });
        this.glowGfx.circle(p.x, p.y, p.size);
        this.glowGfx.fill({ color: 0xfff3cc, alpha });
        continue;
      }

      if (p.kind === 'splash' || p.kind === 'footstep') {
        const life = p.age / p.maxAge;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += (p.kind === 'splash' ? 210 : 52) * dt;
        const alpha = (1 - life) * p.maxAlpha;
        this.weatherGfx.circle(p.x, p.y, p.size * (1 - life * 0.35));
        this.weatherGfx.fill({ color: p.color, alpha });
      }
    }
  }
}
