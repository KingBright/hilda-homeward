import type {
  AudioMood,
  ChapterId,
  MechanismSfxId,
  SurfaceMaterial,
} from '../../state/types';

interface ChapterScoreProfile {
  /** 章节主音阶（Hz） */
  scale: number[];
  /** 低音和弦进行（Hz） */
  padRoots: number[];
  /** 节拍间隔（秒） */
  stepSec: number;
  /** 主旋律音色波形 */
  leadWave: OscillatorType;
  /** 环境底噪类型 */
  ambientBed: 'rain' | 'forest' | 'cavern' | 'wind' | 'clockwork' | 'storm';
}

const CHAPTER_SCORES: Record<ChapterId, ChapterScoreProfile> = {
  // 第 1 章：雨夜特洛尔堡 — D Dorian 温暖北欧钢琴与细雨
  ch01: {
    scale: [293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25, 587.33],
    padRoots: [146.83, 130.81, 110.0, 130.81],
    stepSec: 0.62,
    leadWave: 'triangle',
    ambientBed: 'rain',
  },
  // 第 2 章：幽林断桥与精灵树根库 — G Mixolydian 轻灵竖琴与林风
  ch02: {
    scale: [392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 698.46, 783.99],
    padRoots: [196.0, 174.61, 146.83, 164.81],
    stepSec: 0.54,
    leadWave: 'sine',
    ambientBed: 'forest',
  },
  // 第 3 章：地下回流水泵与旧水道 — A Minor 铜管共鸣与水滴回声
  ch03: {
    scale: [220.0, 246.94, 261.63, 293.66, 329.63, 349.23, 392.0, 440.0],
    padRoots: [110.0, 130.81, 98.0, 110.0],
    stepSec: 0.58,
    leadWave: 'triangle',
    ambientBed: 'cavern',
  },
  // 第 4 章：雾谷索道与石魔庇护所 — E Aeolian 玻璃泛音与石琴
  ch04: {
    scale: [329.63, 369.99, 392.0, 440.0, 493.88, 523.25, 587.33, 659.25],
    padRoots: [164.81, 146.83, 130.81, 123.47],
    stepSec: 0.68,
    leadWave: 'sine',
    ambientBed: 'wind',
  },
  // 第 5 章：北山巨型水钟塔 — C Dorian 钟摆律动与青铜共鸣
  ch05: {
    scale: [261.63, 293.66, 311.13, 349.23, 392.0, 440.0, 466.16, 523.25],
    padRoots: [130.81, 116.54, 146.83, 130.81],
    stepSec: 0.5,
    leadWave: 'triangle',
    ambientBed: 'clockwork',
  },
  // 第 6 章：风暴屋顶与破晓归途 — F Lydian 宏大晨光与清风
  ch06: {
    scale: [349.23, 392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 698.46],
    padRoots: [174.61, 196.0, 164.81, 174.61],
    stepSec: 0.56,
    leadWave: 'sine',
    ambientBed: 'storm',
  },
};

/** MK-16 五音阶共鸣石琴频率（五声音阶：D4 E4 G4 A4 B4） */
export const LITHOPHONE_FREQS = [293.66, 329.63, 392.0, 440.0, 493.88] as const;

export class SoundscapeEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private moodGains: Record<AudioMood, GainNode | null> = {
    explore: null,
    puzzle: null,
    tension: null,
    warmth: null,
  };

  private noiseBuffer: AudioBuffer | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private schedulerTimer: ReturnType<typeof setInterval> | null = null;

  private chapter: ChapterId = 'ch01';
  private mood: AudioMood = 'explore';
  private stepCount = 0;

  private muted = false;
  private masterVolume = 0.78;
  private musicVolume = 0.65;
  private sfxVolume = 0.85;
  private started = false;

  /**
   * 需在用户首次交互后调用，以安全解锁浏览器 Web Audio 上下文。
   */
  unlock(): boolean {
    if (typeof window === 'undefined') return false;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.setupGraph(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.started) {
      this.started = true;
      this.startAmbientBed();
      this.startMusicScheduler();
    }
    return true;
  }

  private setupGraph(ctx: AudioContext): void {
    this.masterGain = ctx.createGain();
    this.musicGain = ctx.createGain();
    this.sfxGain = ctx.createGain();
    this.ambientGain = ctx.createGain();

    this.masterGain.connect(ctx.destination);
    this.musicGain.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);
    this.ambientGain.connect(this.musicGain);

    for (const m of ['explore', 'puzzle', 'tension', 'warmth'] as const) {
      const g = ctx.createGain();
      g.gain.value = m === this.mood ? 1 : 0.0001;
      g.connect(this.musicGain);
      this.moodGains[m] = g;
    }

    // 预生成 2 秒白噪声缓冲供雨声、蒸汽、脚步、风声复用
    const sampleRate = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, sampleRate * 2, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    this.applyVolumes();
  }

  setVolumes(opts: {
    muted?: boolean;
    masterVolume?: number;
    musicVolume?: number;
    sfxVolume?: number;
  }): void {
    if (typeof opts.muted === 'boolean') this.muted = opts.muted;
    if (typeof opts.masterVolume === 'number') {
      this.masterVolume = Math.max(0, Math.min(1, opts.masterVolume));
    }
    if (typeof opts.musicVolume === 'number') {
      this.musicVolume = Math.max(0, Math.min(1, opts.musicVolume));
    }
    if (typeof opts.sfxVolume === 'number') {
      this.sfxVolume = Math.max(0, Math.min(1, opts.sfxVolume));
    }
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain || !this.ambientGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const effectiveMaster = this.muted ? 0.0001 : Math.max(0.0001, this.masterVolume);
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.linearRampToValueAtTime(effectiveMaster, now + 0.08);
    this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.45, now, 0.12);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.72, now, 0.05);
    this.ambientGain.gain.setTargetAtTime(0.24, now, 0.2);
  }

  setChapter(chapter: ChapterId): void {
    if (this.chapter === chapter) return;
    this.chapter = chapter;
    this.updateAmbientFilter();
  }

  setMood(mood: AudioMood, fadeSec = 1.2): void {
    if (this.mood === mood) return;
    this.mood = mood;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const m of ['explore', 'puzzle', 'tension', 'warmth'] as const) {
      const g = this.moodGains[m];
      if (!g) continue;
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
      g.gain.linearRampToValueAtTime(m === mood ? 1 : 0.0001, now + fadeSec);
    }
  }

  private startAmbientBed(): void {
    if (!this.ctx || !this.noiseBuffer || !this.ambientGain) return;
    this.stopAmbientBed();

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 650;
    filter.Q.value = 0.7;

    src.connect(filter);
    filter.connect(this.ambientGain);
    src.start();

    this.ambientSource = src;
    this.ambientFilter = filter;
    this.updateAmbientFilter();
  }

  private updateAmbientFilter(): void {
    if (!this.ctx || !this.ambientFilter) return;
    const bed = CHAPTER_SCORES[this.chapter].ambientBed;
    const now = this.ctx.currentTime;
    const map: Record<ChapterScoreProfile['ambientBed'], { type: BiquadFilterType; freq: number; q: number }> = {
      rain: { type: 'bandpass', freq: 1100, q: 0.6 },
      forest: { type: 'lowpass', freq: 520, q: 0.8 },
      cavern: { type: 'bandpass', freq: 340, q: 1.4 },
      wind: { type: 'bandpass', freq: 620, q: 1.8 },
      clockwork: { type: 'lowpass', freq: 420, q: 1.1 },
      storm: { type: 'bandpass', freq: 880, q: 0.5 },
    };
    const cfg = map[bed];
    this.ambientFilter.type = cfg.type;
    this.ambientFilter.frequency.setTargetAtTime(cfg.freq, now, 0.5);
    this.ambientFilter.Q.setTargetAtTime(cfg.q, now, 0.5);
  }

  private stopAmbientBed(): void {
    if (this.ambientSource) {
      try {
        this.ambientSource.stop();
        this.ambientSource.disconnect();
      } catch {
        // already stopped
      }
      this.ambientSource = null;
    }
  }

  private startMusicScheduler(): void {
    if (this.schedulerTimer) clearInterval(this.schedulerTimer);
    this.schedulerTimer = setInterval(() => {
      this.scheduleBeat();
    }, 560);
  }

  private scheduleBeat(): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const profile = CHAPTER_SCORES[this.chapter];
    const now = this.ctx.currentTime;
    const step = this.stepCount++;

    // 1. Explore 层：北欧温暖主旋律琶音
    const exploreGain = this.moodGains.explore;
    if (exploreGain && step % 2 === 0) {
      const pattern = [0, 2, 4, 3, 5, 4, 2, 1];
      const noteIdx = pattern[(step / 2) % pattern.length];
      const freq = profile.scale[noteIdx % profile.scale.length];
      this.triggerSoftTone(freq, now, 0.85, profile.leadWave, 0.14, exploreGain);
    }

    // 2. Explore & Warmth 共享低音长音和弦
    if (step % 8 === 0) {
      const root = profile.padRoots[Math.floor(step / 8) % profile.padRoots.length];
      if (exploreGain) {
        this.triggerSoftTone(root, now, 3.8, 'sine', 0.11, exploreGain);
      }
      if (this.moodGains.warmth) {
        this.triggerSoftTone(root, now, 4.2, 'sine', 0.14, this.moodGains.warmth);
        this.triggerSoftTone(root * 1.5, now + 0.05, 3.6, 'triangle', 0.09, this.moodGains.warmth);
      }
    }

    // 3. Puzzle 层：轻盈八音盒/拨弦思考节拍
    const puzzleGain = this.moodGains.puzzle;
    if (puzzleGain) {
      const pIdx = [4, 2, 5, 3, 6, 4, 2, 0][step % 8];
      const freq = profile.scale[pIdx % profile.scale.length] * 1.5;
      this.triggerSoftTone(freq, now, 0.28, 'sine', 0.11, puzzleGain);
    }

    // 4. Tension 层：低沉心跳与风暴脉动
    const tensionGain = this.moodGains.tension;
    if (tensionGain && step % 2 === 0) {
      const root = profile.padRoots[0] * 0.5;
      this.triggerSoftTone(root, now, 0.45, 'sawtooth', 0.08, tensionGain, 280);
    }

    // 5. Warmth 层：柔和星铃高音
    const warmthGain = this.moodGains.warmth;
    if (warmthGain && step % 4 === 1) {
      const note = profile.scale[(step * 3) % profile.scale.length] * 2;
      this.triggerSoftTone(note, now, 1.1, 'sine', 0.08, warmthGain);
    }
  }

  private triggerSoftTone(
    freq: number,
    startTime: number,
    duration: number,
    wave: OscillatorType,
    peakGain: number,
    dest: AudioNode,
    lowpassHz = 2200,
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(lowpassHz, startTime);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.06, duration * 0.2));
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(dest);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.04);
  }

  /**
   * 按地面材质播放拟真脚步声（wood / stone / grass / metal / puddle）。
   */
  playFootstep(material: SurfaceMaterial, volumeScale = 1): void {
    if (this.muted || !this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;
    const vol = Math.max(0.05, Math.min(1, volumeScale));

    switch (material) {
      case 'wood': {
        this.triggerSoftTone(115 * jitter, now, 0.09, 'triangle', 0.24 * vol, this.sfxGain, 450);
        this.triggerNoiseBurst(now, 0.045, 680 * jitter, 1.2, 0.12 * vol);
        break;
      }
      case 'stone': {
        this.triggerNoiseBurst(now, 0.035, 1900 * jitter, 2.2, 0.16 * vol);
        this.triggerSoftTone(170 * jitter, now, 0.05, 'sine', 0.14 * vol, this.sfxGain, 800);
        break;
      }
      case 'grass': {
        this.triggerNoiseBurst(now, 0.08, 1250 * jitter, 0.8, 0.13 * vol);
        break;
      }
      case 'metal': {
        this.triggerSoftTone(420 * jitter, now, 0.12, 'square', 0.09 * vol, this.sfxGain, 1600);
        this.triggerSoftTone(890 * jitter, now, 0.09, 'sine', 0.11 * vol, this.sfxGain, 2600);
        break;
      }
      case 'puddle': {
        this.triggerNoiseBurst(now, 0.12, 1600 * jitter, 1.4, 0.18 * vol);
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520 * jitter, now);
        osc.frequency.exponentialRampToValueAtTime(1120 * jitter, now + 0.08);
        env.gain.setValueAtTime(0.001, now);
        env.gain.linearRampToValueAtTime(0.11 * vol, now + 0.015);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.12);
        break;
      }
    }
  }

  /**
   * 播放微缩机关与交互拟音。
   */
  playMechanismSfx(sfx: MechanismSfxId, pitchRatio = 1): void {
    if (this.muted || !this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const p = Math.max(0.5, Math.min(2, pitchRatio));

    switch (sfx) {
      case 'click':
        this.triggerSoftTone(680 * p, now, 0.045, 'triangle', 0.22, this.sfxGain, 2400);
        this.triggerNoiseBurst(now, 0.02, 2400 * p, 2.5, 0.16);
        break;
      case 'ratchet':
        this.triggerSoftTone(260 * p, now, 0.05, 'sawtooth', 0.16, this.sfxGain, 1100);
        this.triggerSoftTone(520 * p, now + 0.03, 0.045, 'triangle', 0.15, this.sfxGain, 1800);
        break;
      case 'water':
        this.triggerNoiseBurst(now, 0.28, 950 * p, 1.1, 0.19);
        this.triggerSoftTone(380 * p, now + 0.04, 0.16, 'sine', 0.12, this.sfxGain, 1400);
        break;
      case 'steam':
        this.triggerNoiseBurst(now, 0.36, 2600 * p, 0.7, 0.22);
        break;
      case 'chime':
        this.triggerSoftTone(587.33 * p, now, 0.9, 'sine', 0.2, this.sfxGain, 4000);
        this.triggerSoftTone(880 * p, now + 0.03, 0.7, 'sine', 0.11, this.sfxGain, 4200);
        break;
      case 'paper':
        this.triggerNoiseBurst(now, 0.11, 2200 * p, 1.3, 0.14);
        break;
      case 'spark':
        this.triggerNoiseBurst(now, 0.09, 3600 * p, 2.0, 0.2);
        this.triggerSoftTone(1480 * p, now, 0.08, 'sawtooth', 0.12, this.sfxGain, 3200);
        break;
      case 'troll_hum':
        this.triggerSoftTone(110 * p, now, 0.95, 'sine', 0.22, this.sfxGain, 420);
        this.triggerSoftTone(165 * p, now + 0.08, 0.85, 'triangle', 0.12, this.sfxGain, 520);
        break;
      case 'wood_creak':
        this.triggerSoftTone(140 * p, now, 0.24, 'sawtooth', 0.12, this.sfxGain, 550);
        break;
      case 'bell_soft':
        this.triggerSoftTone(220 * p, now, 1.4, 'sine', 0.22, this.sfxGain, 1200);
        this.triggerSoftTone(440 * p, now, 0.8, 'triangle', 0.08, this.sfxGain, 1600);
        break;
      case 'success':
        this.triggerSoftTone(523.25, now, 0.35, 'triangle', 0.18, this.sfxGain, 3000);
        this.triggerSoftTone(659.25, now + 0.11, 0.4, 'triangle', 0.19, this.sfxGain, 3200);
        this.triggerSoftTone(783.99, now + 0.22, 0.75, 'sine', 0.22, this.sfxGain, 3600);
        break;
      case 'error':
        this.triggerSoftTone(196, now, 0.14, 'triangle', 0.16, this.sfxGain, 800);
        this.triggerSoftTone(164.81, now + 0.1, 0.22, 'triangle', 0.16, this.sfxGain, 700);
        break;
    }
  }

  /**
   * MK-16 五音阶共鸣石琴专属演奏音。
   */
  playLithophoneNote(noteIndex: number): void {
    if (this.muted || !this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const freq = LITHOPHONE_FREQS[Math.abs(noteIndex) % LITHOPHONE_FREQS.length];
    const now = this.ctx.currentTime;
    this.triggerSoftTone(freq, now, 1.15, 'sine', 0.26, this.sfxGain, 3000);
    this.triggerSoftTone(freq * 2.01, now, 0.45, 'triangle', 0.09, this.sfxGain, 3600);
  }

  /**
   * 对话逐字演出柔和音节滴答。
   */
  playDialogueBlip(voicePitch = 1): void {
    if (this.muted || !this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const freq = 340 * voicePitch * (0.95 + Math.random() * 0.1);
    this.triggerSoftTone(freq, now, 0.04, 'sine', 0.06, this.sfxGain, 1500);
  }

  private triggerNoiseBurst(
    startTime: number,
    duration: number,
    centerFreq: number,
    q: number,
    peakGain: number,
  ): void {
    if (!this.ctx || !this.noiseBuffer || !this.sfxGain) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerFreq, startTime);
    filter.Q.setValueAtTime(q, startTime);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.015, duration * 0.25));
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);

    src.start(startTime, Math.random() * 0.8, duration + 0.02);
  }

  dispose(): void {
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.stopAmbientBed();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.started = false;
  }
}

export const soundscapeEngine = new SoundscapeEngine();
