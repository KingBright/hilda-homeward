/**
 * 《希尔达：黄昏的回声·归途 V5.0》全 9 名核心角色档案、表情板裁切与环境微反应规则
 * 统一北欧水粉绘本（Luke Pearson Aesthetic）角色色板与表演性格设定
 */

import type {
  CastProfile,
  CharacterId,
  EnvironmentReactionRule,
  ExpressionCropCoord,
  ExpressionId,
} from '../state/types';

export interface PuppetPalette {
  ink: number;
  skin: number;
  skinShadow: number;
  cheek: number;
  hairMain: number;
  hairShadow: number;
  hairHighlight: number;
  outfitPrimary: number;
  outfitSecondary: number;
  accent: number;
  accentShadow: number;
  boots: number;
}

export const CHARACTER_PALETTES: Record<CharacterId, PuppetPalette> = {
  hilda: {
    ink: 0x3b261d,
    skin: 0xf7d6ba,
    skinShadow: 0xe3b896,
    cheek: 0xe89680,
    hairMain: 0x4b93a8,
    hairShadow: 0x346f84,
    hairHighlight: 0x76b8ca,
    outfitPrimary: 0xc94f3d,
    outfitSecondary: 0x3a4a63,
    accent: 0xe5a23c, // 亮黄暖围巾 / 领巾或红围巾切换
    accentShadow: 0xb97a22,
    boots: 0x5c3626,
  },
  twig: {
    ink: 0x432c21,
    skin: 0xfbf7ef,
    skinShadow: 0xe2dacd,
    cheek: 0xf0b5a4,
    hairMain: 0xfbf7ef,
    hairShadow: 0xd8cfc0,
    hairHighlight: 0xffffff,
    outfitPrimary: 0x6b4730, // 鹿角
    outfitSecondary: 0x4b3123, // 蹄子与鼻尖
    accent: 0xd99b84, // 耳内粉暖色
    accentShadow: 0xb87a66,
    boots: 0x4b3123,
  },
  david: {
    ink: 0x3d281f,
    skin: 0xf4cfa9,
    skinShadow: 0xdcb188,
    cheek: 0xe5977d,
    hairMain: 0x995835,
    hairShadow: 0x753f23,
    hairHighlight: 0xb8754f,
    outfitPrimary: 0xc4a474, // 童子军卡其上衣
    outfitSecondary: 0x5c6858, // 短裤/长裤
    accent: 0x5b8e87, // 领巾蓝绿
    accentShadow: 0x3f6b65,
    boots: 0x5e3b28,
  },
  frida: {
    ink: 0x36221b,
    skin: 0x9c6242,
    skinShadow: 0x7d4b30,
    cheek: 0xb86f54,
    hairMain: 0x3f261d,
    hairShadow: 0x2b1812,
    hairHighlight: 0x5e3d31,
    outfitPrimary: 0xc8aa7b, // 童子军卡其
    outfitSecondary: 0x4a5b6a,
    accent: 0x73a69b, // 领巾与金色发夹
    accentShadow: 0xe8b944, // 发夹金
    boots: 0x533322,
  },
  alfur: {
    ink: 0x3d281f,
    skin: 0xf8e5d0,
    skinShadow: 0xe4cbb0,
    cheek: 0xeba190,
    hairMain: 0xf2e4cc,
    hairShadow: 0xd5c4a7,
    hairHighlight: 0xffffff,
    outfitPrimary: 0xc6493a, // 红尖帽与外袍
    outfitSecondary: 0x465848,
    accent: 0xe7c45e, // 眼镜与羽毛笔金饰
    accentShadow: 0xba9436,
    boots: 0x593a29,
  },
  mom: {
    ink: 0x3a251d,
    skin: 0xf6d3b6,
    skinShadow: 0xdfb493,
    cheek: 0xe59684,
    hairMain: 0x6b412e,
    hairShadow: 0x4f2d1e,
    hairHighlight: 0x8e5c45,
    outfitPrimary: 0x7b5670, // 暖紫毛衣
    outfitSecondary: 0x444b5c,
    accent: 0xe6d4b5, // 米色围巾
    accentShadow: 0xc7b18e,
    boots: 0x4f3224,
  },
  babyTroll: {
    ink: 0x313432,
    skin: 0x828e8d, // 青灰圆石身
    skinShadow: 0x626e6d,
    cheek: 0x99a6a1,
    hairMain: 0x668452, // 头顶苔藓
    hairShadow: 0x4a6539,
    hairHighlight: 0x8aab72,
    outfitPrimary: 0x7a8584,
    outfitSecondary: 0x5d6766,
    accent: 0xf2d179, // 温暖好奇大眼高光
    accentShadow: 0xc69e4a,
    boots: 0x576160,
  },
  trollMother: {
    ink: 0x2c302e,
    skin: 0x6d7a79,
    skinShadow: 0x4f5b5a,
    cheek: 0x85938e,
    hairMain: 0x54754a, // 蕨草与古苔
    hairShadow: 0x3b5733,
    hairHighlight: 0x7a9e6d,
    outfitPrimary: 0x637070,
    outfitSecondary: 0x475252,
    accent: 0xe7c16c,
    accentShadow: 0xb99142,
    boots: 0x465050,
  },
  woff: {
    ink: 0x4d3a2c,
    skin: 0xc5a785, // 毛绒暖灰棕云团
    skinShadow: 0xa48564,
    cheek: 0xdfb29b,
    hairMain: 0xd8c1a3,
    hairShadow: 0xb29574,
    hairHighlight: 0xf0e1cc,
    outfitPrimary: 0xc5a785,
    outfitSecondary: 0x9a7b5b,
    accent: 0xf7e7c8,
    accentShadow: 0xd7bfa0,
    boots: 0x8c6d4f,
  },
};

const HILDA_GRID: Partial<Record<ExpressionId, ExpressionCropCoord>> = {
  neutral: { col: 0, row: 0, cols: 2, rows: 2 },
  warm: { col: 0, row: 0, cols: 2, rows: 2 },
  sleepy: { col: 0, row: 0, cols: 2, rows: 2 },
  happy: { col: 1, row: 0, cols: 2, rows: 2 },
  proud: { col: 1, row: 0, cols: 2, rows: 2 },
  surprised: { col: 1, row: 0, cols: 2, rows: 2 },
  curious: { col: 0, row: 1, cols: 2, rows: 2 },
  thinking: { col: 0, row: 1, cols: 2, rows: 2 },
  worried: { col: 1, row: 1, cols: 2, rows: 2 },
  determined: { col: 1, row: 1, cols: 2, rows: 2 },
  scared: { col: 1, row: 1, cols: 2, rows: 2 },
};

const TWIG_GRID: Partial<Record<ExpressionId, ExpressionCropCoord>> = {
  neutral: { col: 0, row: 0, cols: 2, rows: 2 },
  warm: { col: 0, row: 0, cols: 2, rows: 2 },
  proud: { col: 0, row: 0, cols: 2, rows: 2 },
  determined: { col: 0, row: 0, cols: 2, rows: 2 },
  curious: { col: 1, row: 0, cols: 2, rows: 2 },
  thinking: { col: 1, row: 0, cols: 2, rows: 2 },
  happy: { col: 0, row: 1, cols: 2, rows: 2 },
  sleepy: { col: 0, row: 1, cols: 2, rows: 2 },
  scared: { col: 1, row: 1, cols: 2, rows: 2 },
  worried: { col: 1, row: 1, cols: 2, rows: 2 },
  surprised: { col: 1, row: 1, cols: 2, rows: 2 },
};

const DAVID_GRID: Partial<Record<ExpressionId, ExpressionCropCoord>> = {
  worried: { col: 0, row: 0, cols: 2, rows: 2 },
  scared: { col: 0, row: 0, cols: 2, rows: 2 },
  determined: { col: 1, row: 0, cols: 2, rows: 2 },
  thinking: { col: 1, row: 0, cols: 2, rows: 2 },
  happy: { col: 0, row: 1, cols: 2, rows: 2 },
  warm: { col: 0, row: 1, cols: 2, rows: 2 },
  neutral: { col: 0, row: 1, cols: 2, rows: 2 },
  proud: { col: 0, row: 1, cols: 2, rows: 2 },
  sleepy: { col: 0, row: 1, cols: 2, rows: 2 },
  surprised: { col: 1, row: 1, cols: 2, rows: 2 },
  curious: { col: 1, row: 1, cols: 2, rows: 2 },
};

const FRIDA_GRID: Partial<Record<ExpressionId, ExpressionCropCoord>> = {
  thinking: { col: 0, row: 0, cols: 2, rows: 2 },
  curious: { col: 0, row: 0, cols: 2, rows: 2 },
  happy: { col: 1, row: 0, cols: 2, rows: 2 },
  surprised: { col: 1, row: 0, cols: 2, rows: 2 },
  proud: { col: 1, row: 0, cols: 2, rows: 2 },
  warm: { col: 0, row: 1, cols: 2, rows: 2 },
  neutral: { col: 0, row: 1, cols: 2, rows: 2 },
  sleepy: { col: 0, row: 1, cols: 2, rows: 2 },
  determined: { col: 1, row: 1, cols: 2, rows: 2 },
  worried: { col: 1, row: 1, cols: 2, rows: 2 },
  scared: { col: 1, row: 1, cols: 2, rows: 2 },
};

/* -------------------------------------------------------------------------- */
/* 全角色环境微互动规则库                                                      */
/* -------------------------------------------------------------------------- */

const HILDA_REACTIONS: EnvironmentReactionRule[] = [
  {
    id: 'hilda_thunder_flinch',
    characters: ['hilda'],
    trigger: { kind: 'noise', noiseKinds: ['thunder', 'bell'] },
    expression: 'surprised',
    microAction: 'flinch_thunder',
    bubbleIcon: 'exclamation',
    durationSec: 2.2,
    cooldownSec: 7,
    priority: 95,
  },
  {
    id: 'hilda_fireplace_warmth',
    characters: ['hilda'],
    trigger: { kind: 'near_light', lightKinds: ['fireplace', 'candle'], radius: 220 },
    expression: 'warm',
    microAction: 'warm_hands',
    bubbleIcon: 'warmth',
    durationSec: 4.0,
    cooldownSec: 16,
    priority: 72,
    facingTarget: 'light',
  },
  {
    id: 'hilda_rain_scarf',
    characters: ['hilda'],
    trigger: { kind: 'weather', weatherTypes: ['rain', 'heavy_storm'] },
    expression: 'determined',
    microAction: 'adjust_scarf',
    bubbleIcon: 'rain',
    durationSec: 3.2,
    cooldownSec: 22,
    priority: 52,
  },
  {
    id: 'hilda_fog_squint',
    characters: ['hilda'],
    trigger: { kind: 'weather', weatherTypes: ['fog', 'mist_glow'] },
    expression: 'curious',
    microAction: 'squint_fog',
    bubbleIcon: 'question',
    durationSec: 3.4,
    cooldownSec: 20,
    priority: 56,
  },
  {
    id: 'hilda_near_puzzle_gear',
    characters: ['hilda'],
    trigger: { kind: 'near_hotspot', hotspotKinds: ['puzzle', 'mechanism'], unsolvedOnly: true, radius: 170 },
    expression: 'thinking',
    microAction: 'inspect_close',
    bubbleIcon: 'gear',
    durationSec: 3.5,
    cooldownSec: 13,
    priority: 68,
    facingTarget: 'hotspot',
  },
  {
    id: 'hilda_near_sketch_bulb',
    characters: ['hilda'],
    trigger: { kind: 'near_hotspot', hotspotKinds: ['sketch', 'inspect'], unsolvedOnly: true, radius: 150 },
    expression: 'curious',
    microAction: 'sketch_note',
    bubbleIcon: 'bulb',
    durationSec: 3.2,
    cooldownSec: 18,
    priority: 60,
    facingTarget: 'hotspot',
  },
  {
    id: 'hilda_idle_pet_twig',
    characters: ['hilda'],
    trigger: { kind: 'idle', minSeconds: 8 },
    expression: 'happy',
    microAction: 'pet_twig',
    bubbleIcon: 'heart',
    durationSec: 3.0,
    cooldownSec: 26,
    priority: 30,
  },
];

const TWIG_REACTIONS: EnvironmentReactionRule[] = [
  {
    id: 'twig_thunder_cling',
    characters: ['twig'],
    trigger: { kind: 'noise', noiseKinds: ['thunder', 'bell'] },
    expression: 'scared',
    microAction: 'flinch_thunder',
    bubbleIcon: 'exclamation',
    durationSec: 3.2,
    cooldownSec: 6,
    priority: 98,
    facingTarget: 'player',
  },
  {
    id: 'twig_clue_dig_alert',
    characters: ['twig'],
    trigger: { kind: 'near_hotspot', hotspotKinds: ['pickup', 'sketch', 'puzzle'], unsolvedOnly: true, radius: 220 },
    expression: 'curious',
    microAction: 'twig_dig',
    bubbleIcon: 'exclamation',
    durationSec: 3.6,
    cooldownSec: 12,
    priority: 82,
    facingTarget: 'hotspot',
  },
  {
    id: 'twig_rain_shake_water',
    characters: ['twig'],
    trigger: { kind: 'weather', weatherTypes: ['rain', 'heavy_storm'] },
    expression: 'surprised',
    microAction: 'twig_shake_water',
    bubbleIcon: 'rain',
    durationSec: 2.6,
    cooldownSec: 18,
    priority: 64,
  },
  {
    id: 'twig_fireplace_nap',
    characters: ['twig'],
    trigger: { kind: 'near_light', lightKinds: ['fireplace'], radius: 240 },
    expression: 'sleepy',
    microAction: 'warm_hands',
    bubbleIcon: 'zzz',
    durationSec: 5.0,
    cooldownSec: 20,
    priority: 74,
    facingTarget: 'light',
  },
  {
    id: 'twig_idle_sniff',
    characters: ['twig'],
    trigger: { kind: 'idle', minSeconds: 4.5 },
    expression: 'curious',
    microAction: 'twig_sniff',
    bubbleIcon: 'paw',
    durationSec: 3.0,
    cooldownSec: 11,
    priority: 40,
  },
  {
    id: 'twig_happy_wag',
    characters: ['twig'],
    trigger: { kind: 'idle', minSeconds: 10 },
    expression: 'happy',
    microAction: 'twig_wag',
    bubbleIcon: 'heart',
    durationSec: 2.8,
    cooldownSec: 19,
    priority: 32,
    facingTarget: 'player',
  },
];

const DAVID_REACTIONS: EnvironmentReactionRule[] = [
  {
    id: 'david_thunder_jump',
    characters: ['david'],
    trigger: { kind: 'noise', noiseKinds: ['thunder', 'bell', 'steam'] },
    expression: 'scared',
    microAction: 'flinch_thunder',
    bubbleIcon: 'sweat',
    durationSec: 3.0,
    cooldownSec: 7,
    priority: 95,
  },
  {
    id: 'david_rain_shiver',
    characters: ['david'],
    trigger: { kind: 'weather', weatherTypes: ['rain', 'heavy_storm'] },
    expression: 'worried',
    microAction: 'shiver_rain',
    bubbleIcon: 'sweat',
    durationSec: 3.8,
    cooldownSec: 16,
    priority: 70,
  },
  {
    id: 'david_fog_clutch',
    characters: ['david'],
    trigger: { kind: 'weather', weatherTypes: ['fog', 'mist_glow'] },
    expression: 'worried',
    microAction: 'clutch_strap',
    bubbleIcon: 'question',
    durationSec: 3.6,
    cooldownSec: 18,
    priority: 62,
  },
  {
    id: 'david_near_mechanism',
    characters: ['david'],
    trigger: { kind: 'near_hotspot', hotspotKinds: ['puzzle', 'mechanism'], unsolvedOnly: true, radius: 190 },
    expression: 'determined',
    microAction: 'clutch_strap',
    bubbleIcon: 'gear',
    durationSec: 3.4,
    cooldownSec: 16,
    priority: 65,
    facingTarget: 'hotspot',
  },
  {
    id: 'david_idle_look',
    characters: ['david'],
    trigger: { kind: 'idle', minSeconds: 6 },
    expression: 'worried',
    microAction: 'look_around',
    durationSec: 2.8,
    cooldownSec: 14,
    priority: 30,
  },
];

const FRIDA_REACTIONS: EnvironmentReactionRule[] = [
  {
    id: 'frida_near_puzzle_deduce',
    characters: ['frida'],
    trigger: { kind: 'near_hotspot', hotspotKinds: ['puzzle', 'mechanism', 'inspect'], unsolvedOnly: true, radius: 220 },
    expression: 'thinking',
    microAction: 'flip_book',
    bubbleIcon: 'bulb',
    durationSec: 4.0,
    cooldownSec: 14,
    priority: 76,
    facingTarget: 'hotspot',
  },
  {
    id: 'frida_fog_inspect',
    characters: ['frida'],
    trigger: { kind: 'weather', weatherTypes: ['fog', 'mist_glow', 'steam'] },
    expression: 'curious',
    microAction: 'inspect_close',
    bubbleIcon: 'sparkle',
    durationSec: 3.2,
    cooldownSec: 18,
    priority: 58,
  },
  {
    id: 'frida_idle_flip_book',
    characters: ['frida'],
    trigger: { kind: 'idle', minSeconds: 5.5 },
    expression: 'thinking',
    microAction: 'flip_book',
    durationSec: 3.6,
    cooldownSec: 13,
    priority: 35,
  },
];

const ALFUR_REACTIONS: EnvironmentReactionRule[] = [
  {
    id: 'alfur_near_clue',
    characters: ['alfur'],
    trigger: { kind: 'near_hotspot', hotspotKinds: ['inspect', 'puzzle', 'sketch'], unsolvedOnly: true, radius: 210 },
    expression: 'curious',
    microAction: 'adjust_glasses',
    bubbleIcon: 'bulb',
    durationSec: 3.2,
    cooldownSec: 13,
    priority: 75,
    facingTarget: 'hotspot',
  },
  {
    id: 'alfur_idle_note',
    characters: ['alfur'],
    trigger: { kind: 'idle', minSeconds: 4.5 },
    expression: 'thinking',
    microAction: 'sketch_note',
    bubbleIcon: 'sparkle',
    durationSec: 3.0,
    cooldownSec: 12,
    priority: 40,
  },
];

const MOM_REACTIONS: EnvironmentReactionRule[] = [
  {
    id: 'mom_fireplace_warm',
    characters: ['mom'],
    trigger: { kind: 'near_light', lightKinds: ['fireplace', 'sunbeam'], radius: 280 },
    expression: 'warm',
    microAction: 'warm_hands',
    bubbleIcon: 'heart',
    durationSec: 4.2,
    cooldownSec: 18,
    priority: 65,
    facingTarget: 'player',
  },
  {
    id: 'mom_idle_look',
    characters: ['mom'],
    trigger: { kind: 'idle', minSeconds: 6 },
    expression: 'warm',
    microAction: 'look_around',
    durationSec: 3.0,
    cooldownSec: 16,
    priority: 30,
    facingTarget: 'player',
  },
];

const BABY_TROLL_REACTIONS: EnvironmentReactionRule[] = [
  {
    id: 'baby_troll_noise_curl',
    characters: ['babyTroll'],
    trigger: { kind: 'noise', noiseKinds: ['thunder', 'bell', 'mechanism'] },
    expression: 'scared',
    microAction: 'flinch_thunder',
    bubbleIcon: 'exclamation',
    durationSec: 4.2,
    cooldownSec: 8,
    priority: 98,
  },
  {
    id: 'baby_troll_calm_hum',
    characters: ['babyTroll'],
    trigger: { kind: 'flag', flag: 'ch04_troll_calmed', expected: true },
    expression: 'happy',
    microAction: 'troll_hum',
    bubbleIcon: 'music',
    durationSec: 4.8,
    cooldownSec: 12,
    priority: 80,
    facingTarget: 'player',
  },
  {
    id: 'baby_troll_shy_peek',
    characters: ['babyTroll'],
    trigger: { kind: 'idle', minSeconds: 4 },
    expression: 'curious',
    microAction: 'troll_peek',
    bubbleIcon: 'question',
    durationSec: 3.4,
    cooldownSec: 10,
    priority: 45,
    facingTarget: 'player',
  },
];

const TROLL_MOTHER_REACTIONS: EnvironmentReactionRule[] = [
  {
    id: 'troll_mother_reunion_hum',
    characters: ['trollMother'],
    trigger: { kind: 'idle', minSeconds: 4.5 },
    expression: 'warm',
    microAction: 'troll_hum',
    bubbleIcon: 'music',
    durationSec: 4.5,
    cooldownSec: 14,
    priority: 60,
    facingTarget: 'player',
  },
];

const WOFF_REACTIONS: EnvironmentReactionRule[] = [
  {
    id: 'woff_cloud_float',
    characters: ['woff'],
    trigger: { kind: 'idle', minSeconds: 4 },
    expression: 'happy',
    microAction: 'idle_breathe',
    bubbleIcon: 'music',
    durationSec: 3.8,
    cooldownSec: 11,
    priority: 50,
  },
];

export const CAST_PROFILES: Record<CharacterId, CastProfile> = {
  hilda: {
    id: 'hilda',
    name: '希尔达',
    title: '蓝发荒野探险家',
    role: '主角',
    accentColor: '#4B93A8',
    voicePitch: 1.15,
    portraitAsset: 'assets/cast/hilda-portrait.webp',
    expressionSheetAsset: 'assets/cast/hilda-expressions.webp',
    expressionGrid: HILDA_GRID,
    defaultExpression: 'neutral',
    idleMicroActions: ['idle_breathe', 'look_around', 'adjust_scarf', 'sketch_note'],
    reactionRules: HILDA_REACTIONS,
    bio: '戴着深蓝贝雷帽、系着妈妈织的暖围巾的勇敢女孩。对一切古老生灵与精密机械都怀有温柔而坚定的好奇心。',
  },
  twig: {
    id: 'twig',
    name: '枝枝',
    title: '白毛鹿狐伙伴',
    role: '随行灵兽',
    accentColor: '#D99B84',
    voicePitch: 1.55,
    portraitAsset: 'assets/cast/twig-portrait.webp',
    expressionSheetAsset: 'assets/cast/twig-expressions.webp',
    expressionGrid: TWIG_GRID,
    defaultExpression: 'neutral',
    idleMicroActions: ['twig_sniff', 'twig_wag', 'twig_alert', 'idle_breathe'],
    reactionRules: TWIG_REACTIONS,
    bio: '希尔达最忠实的鹿狐伙伴，嗅觉敏锐，总能第一个察觉隐藏线索、风向异动与黑暗中的微弱声响。',
  },
  david: {
    id: 'david',
    name: '大卫',
    title: '热心胆小的麻雀童子军',
    role: '挚友同伴',
    accentColor: '#C4A474',
    voicePitch: 0.96,
    portraitAsset: 'assets/cast/david-portrait.webp',
    expressionSheetAsset: 'assets/cast/david-expressions.webp',
    expressionGrid: DAVID_GRID,
    defaultExpression: 'neutral',
    idleMicroActions: ['idle_breathe', 'clutch_strap', 'look_around'],
    reactionRules: DAVID_REACTIONS,
    bio: '虽然遇到雷暴、虫子和高空总忍不住发抖，但关键时刻总会咬牙稳住绞盘、托住绳索，从不丢下朋友。',
  },
  frida: {
    id: 'frida',
    name: '芙丽达',
    title: '冷静敏锐的解谜军师',
    role: '挚友同伴',
    accentColor: '#73A69B',
    voicePitch: 1.08,
    portraitAsset: 'assets/cast/frida-portrait.webp',
    expressionSheetAsset: 'assets/cast/frida-expressions.webp',
    expressionGrid: FRIDA_GRID,
    defaultExpression: 'warm',
    idleMicroActions: ['idle_breathe', 'flip_book', 'inspect_close'],
    reactionRules: FRIDA_REACTIONS,
    bio: '手不释卷的麻雀童子军优等生，擅长梳理水力蓝图、星象符号与齿轮传动规律。',
  },
  alfur: {
    id: 'alfur',
    name: '阿尔弗',
    title: '热衷文书的微型精灵',
    role: '微型向导',
    accentColor: '#C6493A',
    voicePitch: 1.72,
    portraitAsset: 'assets/cast/alfur.webp',
    defaultExpression: 'curious',
    idleMicroActions: ['adjust_glasses', 'sketch_note', 'look_around'],
    reactionRules: ALFUR_REACTIONS,
    bio: '戴着红尖帽与小圆眼镜的精灵书记官，能看懂树根邮管与古老公文，总在希尔达肩头用羽毛笔飞速批注。',
  },
  mom: {
    id: 'mom',
    name: '乔安娜（妈妈）',
    title: '温柔的插画师母亲',
    role: '家人',
    accentColor: '#7B5670',
    voicePitch: 0.88,
    portraitAsset: 'assets/cast/mom.webp',
    defaultExpression: 'warm',
    idleMicroActions: ['idle_breathe', 'warm_hands', 'look_around'],
    reactionRules: MOM_REACTIONS,
    bio: '永远在温暖灯火与热茶旁守候希尔达归来的妈妈，她亲手织的红围巾也是旅途中最重要的柔光灯罩。',
  },
  babyTroll: {
    id: 'babyTroll',
    name: '小石巨魔',
    title: '迷路的圆石幼崽',
    role: '古老生灵',
    accentColor: '#668452',
    voicePitch: 0.72,
    portraitAsset: 'assets/cast/babyTroll.webp',
    defaultExpression: 'worried',
    idleMicroActions: ['troll_peek', 'idle_breathe', 'troll_hum'],
    reactionRules: BABY_TROLL_REACTIONS,
    bio: '额角生着青苔、眼神清澈的小巨魔。惧怕刺目强光与巨响，却会被温暖柔和的提灯与五音石琴安抚。',
  },
  trollMother: {
    id: 'trollMother',
    name: '巨魔妈妈',
    title: '守望山谷的古老巨魔',
    role: '古老生灵',
    accentColor: '#54754A',
    voicePitch: 0.52,
    portraitAsset: 'assets/cast/trollMother.webp',
    defaultExpression: 'warm',
    idleMicroActions: ['idle_breathe', 'troll_hum'],
    reactionRules: TROLL_MOTHER_REACTIONS,
    bio: '顶着蕨草与晨露的慈爱巨魔母亲，循着逆风灯阵的琥珀光廊穿越山脊，只为接回心爱的孩子。',
  },
  woff: {
    id: 'woff',
    name: '沃夫',
    title: '云端御风毛球',
    role: '天空伙伴',
    accentColor: '#C5A785',
    voicePitch: 1.32,
    portraitAsset: 'assets/cast/woff.webp',
    defaultExpression: 'happy',
    idleMicroActions: ['idle_breathe'],
    reactionRules: WOFF_REACTIONS,
    bio: '如暖云般漂浮在北山风口之上的温顺飞行生灵，听见摩斯光栅信标便会结群俯冲相助。',
  },
};

export function getCastProfile(id: CharacterId): CastProfile {
  return CAST_PROFILES[id];
}

export function resolveExpressionCrop(
  id: CharacterId,
  expression: ExpressionId,
): { asset: string; crop?: ExpressionCropCoord } {
  const profile = CAST_PROFILES[id];
  if (profile.expressionSheetAsset && profile.expressionGrid) {
    const crop = profile.expressionGrid[expression] ?? profile.expressionGrid[profile.defaultExpression];
    if (crop) {
      return { asset: profile.expressionSheetAsset, crop };
    }
  }
  return { asset: profile.portraitAsset };
}
