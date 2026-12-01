/**
 * 《希尔达：黄昏的回声·归途 V5.0》权威强类型契约
 * 统一规范 6 大章、47 个箱庭场景、27 个微缩机关、40+ 道具与全角色环境微互动系统。
 */

export const STAGE_WIDTH = 1600;
export const STAGE_HEIGHT = 900;

export const CHAPTER_IDS = ['ch01', 'ch02', 'ch03', 'ch04', 'ch05', 'ch06'] as const;
export type ChapterId = (typeof CHAPTER_IDS)[number];

export const SCENE_IDS = [
  // 第 1 章：雨夜特洛尔堡与北门街区（6）
  '1-1', '1-2', '1-3', '1-4', '1-5', '1-6',
  // 第 2 章：幽林断桥与精灵树根库（7）
  '2-1', '2-2', '2-3', '2-4', '2-5', '2-6', '2-7',
  // 第 3 章：地下回流水泵与旧水道迷宫（7）
  '3-1', '3-2', '3-3', '3-4', '3-5', '3-6', '3-7',
  // 第 4 章：雾谷索道与石魔回声庇护所（8）
  '4-1', '4-2', '4-3', '4-4', '4-5', '4-6', '4-7', '4-8',
  // 第 5 章：北山巨型水钟塔（9）
  '5-1', '5-2', '5-3', '5-4', '5-5', '5-6', '5-7', '5-8', '5-9',
  // 第 6 章：风暴屋顶营救与破晓归途（10）
  '6-1', '6-2', '6-3', '6-4', '6-5', '6-6', '6-7', '6-8', '6-9', '6-10',
] as const;
export type SceneId = (typeof SCENE_IDS)[number];

export const PUZZLE_IDS = [
  'mk01', 'mk02', 'mk03', 'mk04',
  'mk05', 'mk06', 'mk07', 'mk08',
  'mk09', 'mk10', 'mk11', 'mk12',
  'mk13', 'mk14', 'mk15', 'mk16', 'mk17',
  'mk18', 'mk19', 'mk20', 'mk21', 'mk22',
  'mk23', 'mk24', 'mk25', 'mk26', 'mk27',
] as const;
export type PuzzleId = (typeof PUZZLE_IDS)[number];

export const CHARACTER_IDS = [
  'hilda',
  'twig',
  'david',
  'frida',
  'alfur',
  'mom',
  'babyTroll',
  'trollMother',
  'woff',
] as const;
export type CharacterId = (typeof CHARACTER_IDS)[number];

export const EXPRESSION_IDS = [
  'neutral',
  'curious',
  'happy',
  'warm',
  'surprised',
  'worried',
  'thinking',
  'determined',
  'scared',
  'sleepy',
  'proud',
] as const;
export type ExpressionId = (typeof EXPRESSION_IDS)[number];

export const MICRO_ACTION_IDS = [
  'idle_breathe',
  'shiver_rain',
  'warm_hands',
  'squint_fog',
  'flinch_thunder',
  'look_around',
  'sketch_note',
  'pet_twig',
  'adjust_scarf',
  'clutch_strap',
  'flip_book',
  'adjust_glasses',
  'twig_sniff',
  'twig_dig',
  'twig_shake_water',
  'twig_wag',
  'twig_alert',
  'troll_peek',
  'troll_hum',
  'reach_grasp',
  'turn_crank',
  'inspect_close',
] as const;
export type MicroActionId = (typeof MICRO_ACTION_IDS)[number];

export const ITEM_IDS = [
  // 核心 18 件高精特写道具（对应 public/assets/items/*.webp）
  'paper_bird',
  'brass_lantern',
  'mom_scarf',
  'shaded_lantern',
  'brass_crank',
  'hemp_rope',
  'iron_hook',
  'grapple_hook',
  'waterclock_blueprint',
  'long_pole',
  'copper_valve',
  'cast_weights',
  'crystal_prism',
  'echo_fork',
  'brass_gears',
  'wool_felt',
  'rescue_line',
  'storm_beacon_lens',
  // 全 6 章深度探索与组合扩展道具（24 件，总计 42 件）
  'wood_wedge',
  'copper_shed_key',
  'star_chart_note',
  'gate_clutch_pin',
  'knot_manual',
  'elf_magnifier',
  'elf_dispatch_letter',
  'archive_copper_key',
  'blueprint_half_a',
  'blueprint_half_b',
  'water_survey_map',
  'valve_wheel_key',
  'sluice_safety_pin',
  'brass_oil_can',
  'rune_rubbing_set',
  'glow_moss_jar',
  'leather_straps',
  'bell_muffler_kit',
  'bell_score_sheet',
  'oak_fulcrum_block',
  'lever_jack_rig',
  'copper_conductor_wire',
  'storm_anchor_line',
  'ridge_wind_vane_notes',
  'homeward_tea_album',
] as const;
export type ItemId = (typeof ITEM_IDS)[number];

/* -------------------------------------------------------------------------- */
/* 基础几何与物理材质类型                                                       */
/* -------------------------------------------------------------------------- */

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type Facing = 'left' | 'right';

export type SurfaceMaterial = 'wood' | 'stone' | 'grass' | 'metal' | 'puddle';

export type AudioMood = 'explore' | 'puzzle' | 'tension' | 'warmth';

export type MechanismSfxId =
  | 'click'
  | 'ratchet'
  | 'water'
  | 'steam'
  | 'chime'
  | 'paper'
  | 'spark'
  | 'troll_hum'
  | 'wood_creak'
  | 'bell_soft'
  | 'success'
  | 'error';

/* -------------------------------------------------------------------------- */
/* 2.5D 箱庭场景、导航多边形、光影、天气与动态道具                              */
/* -------------------------------------------------------------------------- */

export interface SurfaceZone {
  polygon: Vec2[];
  surface: SurfaceMaterial;
}

export interface NavPolygon {
  /** 外轮廓可行走多边形（基于 1600x900 逻辑舞台坐标系，顺时针或逆时针均可） */
  points: Vec2[];
  /** 可选障碍物镂空区域 */
  obstacles?: Vec2[][];
  /** 景深纵向范围（用于 2.5D 透视缩放与行走速度校正） */
  yMin: number;
  yMax: number;
  /** 远景 (yMin) 与近景 (yMax) 的角色缩放比例 */
  scaleMin: number;
  scaleMax: number;
  /** 默认脚步声材质 */
  surface: SurfaceMaterial;
  /** 局部特殊地面材质（如雨洼、木桥、石板） */
  surfaceZones?: SurfaceZone[];
}

export type WeatherKind =
  | 'clear'
  | 'rain'
  | 'heavy_storm'
  | 'fog'
  | 'mist_glow'
  | 'steam'
  | 'dawn_breeze'
  | 'indoors_cozy';

export interface WeatherProfile {
  kind: WeatherKind;
  /** 0 ~ 1 强度 */
  intensity: number;
  /** -1 ~ 1 水平风力（负数向左吹，正数向右吹） */
  windX: number;
  /** 氛围色调（十六进制色值） */
  ambientTint: string;
  /** 环境暗度/着色叠加强度 0 ~ 1 */
  ambientAlpha: number;
  fogDensity?: number;
  hasLightning?: boolean;
  hasFireflies?: boolean;
  hasDustMotes?: boolean;
  hasSteam?: boolean;
  hasRainRipples?: boolean;
  /** 水面涟漪基准线 Y（1600x900 坐标系） */
  waterBandY?: number;
}

export type LightSourceKind =
  | 'fireplace'
  | 'lantern'
  | 'window_ray'
  | 'lamp'
  | 'glow_moss'
  | 'beacon'
  | 'crystal'
  | 'sunbeam'
  | 'candle';

export interface LightSourceDef {
  id: string;
  kind: LightSourceKind;
  x: number;
  y: number;
  radius: number;
  color: string;
  intensity: number;
  flickerSpeed?: number;
  flickerAmount?: number;
  /** 体积光/聚光方向角（度） */
  angleDeg?: number;
  activeWhenFlag?: string;
  inactiveWhenFlag?: string;
}

export type AmbientPropKind =
  | 'gate'
  | 'awning'
  | 'water_level'
  | 'valve'
  | 'gear'
  | 'pendulum'
  | 'lamp_post'
  | 'beam_light'
  | 'rope_bridge'
  | 'gondola'
  | 'bell'
  | 'fireplace_flame'
  | 'wind_vane'
  | 'steam_vent'
  | 'crystal_beam'
  | 'custom';

export interface AmbientPropDef {
  id: string;
  kind: AmbientPropKind;
  x: number;
  y: number;
  width?: number;
  height?: number;
  layer?: 'far' | 'mid' | 'interactive' | 'fg';
  zOffset?: number;
  visibleWhenFlag?: string;
  hiddenWhenFlag?: string;
  /** 绑定机关或状态标记，为 true 时切换激活/打开动态表现 */
  activeFlag?: string;
  meta?: Record<string, string | number | boolean>;
}

export type CursorKind =
  | 'default'
  | 'walk'
  | 'inspect'
  | 'pickup'
  | 'gear'
  | 'talk'
  | 'exit_left'
  | 'exit_right'
  | 'exit_up'
  | 'exit_down'
  | 'use_item';

export type ExitDirection = 'left' | 'right' | 'up' | 'down' | 'portal';

export interface ExitDef {
  id: string;
  label: string;
  targetScene: SceneId;
  targetSpawn: Vec2;
  direction: ExitDirection;
  bounds: Rect;
  walkTo: Vec2;
  requiredFlag?: string;
  lockedDialogue?: DialogueLine[];
  transitionType?: 'walk' | 'fade' | 'gondola' | 'woff_flight' | 'stairs';
  isOneWay?: boolean;
}

export type HotspotKind =
  | 'inspect'
  | 'pickup'
  | 'puzzle'
  | 'npc'
  | 'sketch'
  | 'mechanism'
  | 'portal';

export interface HotspotItemUseEffect {
  itemId: ItemId;
  consume?: boolean;
  requiredFlag?: string;
  setFlags?: string[];
  grantItems?: ItemId[];
  grantClues?: string[];
  triggerPuzzle?: PuzzleId;
  dialogue?: DialogueLine[];
  sfx?: MechanismSfxId;
  reaction?: {
    character: CharacterId;
    expression: ExpressionId;
    microAction: MicroActionId;
  };
}

export interface HotspotDef {
  id: string;
  label: string;
  kind: HotspotKind;
  bounds: Rect;
  walkTo: Vec2;
  cursor?: CursorKind;
  visibleWhenFlag?: string;
  hiddenWhenFlag?: string;
  requiredFlag?: string;
  itemId?: ItemId;
  puzzleId?: PuzzleId;
  characterId?: CharacterId;
  sketchId?: string;
  clueId?: string;
  inspectDialogue?: DialogueLine[];
  solvedDialogue?: DialogueLine[];
  lockedDialogue?: DialogueLine[];
  onUseItem?: HotspotItemUseEffect[];
  setFlagsOnInteract?: string[];
  grantCluesOnInteract?: string[];
  sfx?: MechanismSfxId;
  hintText?: string;
}

export interface SceneCharacterPlacement {
  characterId: CharacterId;
  x: number;
  y: number;
  facing: Facing;
  defaultExpression?: ExpressionId;
  defaultMicroAction?: MicroActionId;
  visibleWhenFlag?: string;
  hiddenWhenFlag?: string;
  followPlayer?: boolean;
  dialogue?: DialogueLine[];
  postFlagDialogue?: Array<{
    flag: string;
    dialogue: DialogueLine[];
  }>;
}

export interface SceneDef {
  id: SceneId;
  chapterId: ChapterId;
  title: string;
  subtitle?: string;
  /** 相对于 public/ 的背景图路径，如 assets/chapters/ch01/1-1.webp */
  backgroundAsset: string;
  foregroundAsset?: string;
  audioMood: AudioMood;
  weather: WeatherProfile;
  navMesh: NavPolygon;
  defaultSpawn: Vec2;
  cameraBounds?: { width: number; height: number };
  /** 在箱庭拓扑地图上的归一化坐标（0~100） */
  mapPos: Vec2;
  exits: ExitDef[];
  hotspots: HotspotDef[];
  lights: LightSourceDef[];
  ambientProps: AmbientPropDef[];
  characters: SceneCharacterPlacement[];
  onEnterDialogue?: DialogueLine[];
  onEnterFlag?: string;
  isIndoors?: boolean;
}

/* -------------------------------------------------------------------------- */
/* 极致人物表现、微动作与环境反应系统                                            */
/* -------------------------------------------------------------------------- */

export type ThoughtBubbleIcon =
  | 'question'
  | 'exclamation'
  | 'gear'
  | 'music'
  | 'bulb'
  | 'heart'
  | 'rain'
  | 'warmth'
  | 'paw'
  | 'sparkle'
  | 'sweat'
  | 'zzz';

export type EnvironmentReactionTrigger =
  | { kind: 'weather'; weatherTypes: WeatherKind[] }
  | { kind: 'near_light'; lightKinds: LightSourceKind[]; radius: number }
  | { kind: 'near_hotspot'; hotspotKinds?: HotspotKind[]; unsolvedOnly?: boolean; radius: number }
  | { kind: 'noise'; noiseKinds: Array<'thunder' | 'bell' | 'steam' | 'water' | 'mechanism'> }
  | { kind: 'flag'; flag: string; expected?: boolean }
  | { kind: 'idle'; minSeconds: number }
  | { kind: 'dialogue_listen' };

export interface EnvironmentReactionRule {
  id: string;
  characters: CharacterId[];
  trigger: EnvironmentReactionTrigger;
  expression: ExpressionId;
  microAction: MicroActionId;
  bubbleIcon?: ThoughtBubbleIcon;
  bubbleText?: string;
  durationSec: number;
  cooldownSec: number;
  priority: number;
  facingTarget?: 'player' | 'hotspot' | 'light' | 'speaker';
}

export interface CharacterActorState {
  characterId: CharacterId;
  x: number;
  y: number;
  facing: Facing;
  expression: ExpressionId;
  microAction: MicroActionId;
  actionStartedAt: number;
  actionDurationSec: number;
  lookAt?: Vec2;
  bubbleIcon?: ThoughtBubbleIcon;
  bubbleText?: string;
  bubbleUntil?: number;
  isWalking: boolean;
  isTalking: boolean;
  scale: number;
}

export interface ExpressionCropCoord {
  col: number;
  row: number;
  cols: number;
  rows: number;
}

export interface CastProfile {
  id: CharacterId;
  name: string;
  title: string;
  role: string;
  accentColor: string;
  voicePitch: number;
  portraitAsset: string;
  expressionSheetAsset?: string;
  expressionGrid?: Partial<Record<ExpressionId, ExpressionCropCoord>>;
  defaultExpression: ExpressionId;
  idleMicroActions: MicroActionId[];
  reactionRules: EnvironmentReactionRule[];
  bio: string;
}

/* -------------------------------------------------------------------------- */
/* 道具、组合配方、线索板、观察图鉴、3级提示与对话                                */
/* -------------------------------------------------------------------------- */

export type ItemMaterial =
  | 'paper'
  | 'brass'
  | 'fabric'
  | 'rope'
  | 'iron'
  | 'wood'
  | 'crystal'
  | 'stone'
  | 'copper'
  | 'leather';

export interface ItemDef {
  id: ItemId;
  name: string;
  shortName: string;
  chapterId: ChapterId;
  material: ItemMaterial;
  materialLabel: string;
  /** 相对于 public/ 的高清插画路径 */
  iconAsset: string;
  /** 简短摘要 */
  summary: string;
  /** 360° 物品检视卡细节描述 */
  inspectDetail: string;
  /** 检视卡底部温和用途暗示 */
  usageHint: string;
  /** 道具类别标签 */
  tags: string[];
  /** 是否为合成产物 */
  isCrafted?: boolean;
}

export interface RecipeDef {
  id: string;
  ingredients: [ItemId, ItemId];
  result: ItemId;
  consumeIngredients: boolean;
  title: string;
  description: string;
  sfx: MechanismSfxId;
  setFlags?: string[];
  requiredFlag?: string;
  dialogue?: DialogueLine[];
}

export interface ClueEntry {
  id: string;
  chapterId: ChapterId;
  sceneId: SceneId;
  title: string;
  summary: string;
  detail: string;
  /** 可视化简码（如天文符号、水压配比、音阶顺序），便于机关工作台直接对照 */
  symbolCode?: string;
  relatedPuzzles?: PuzzleId[];
  icon?: string;
}

export type HintTier = 1 | 2 | 3;

export interface ChapterHintEntry {
  id: string;
  chapterId: ChapterId;
  sceneId?: SceneId;
  puzzleId?: PuzzleId;
  /** 当此标记为 false 时，该条提示处于当前活跃候选 */
  targetFlag: string;
  /** 前置已满足标记（可选） */
  prereqFlag?: string;
  /** 1 级：极简方向涂鸦暗示 */
  tier1Doodle: string;
  /** 2 级：逻辑因果指引 */
  tier2Logic: string;
  /** 3 级：精确操作步骤 */
  tier3Steps: string;
}

export interface ObservationSketchEntry {
  id: string;
  chapterId: ChapterId;
  sceneId: SceneId;
  title: string;
  caption: string;
  flavorNote: string;
  icon?: string;
}

export interface DialogueChoice {
  id: string;
  label: string;
  nextLines?: DialogueLine[];
  setFlags?: string[];
  grantClues?: string[];
  grantItems?: ItemId[];
  triggerPuzzle?: PuzzleId;
  expression?: ExpressionId;
  microAction?: MicroActionId;
}

export interface DialogueLine {
  id?: string;
  speaker: CharacterId | 'narrator';
  speakerName?: string;
  expression?: ExpressionId;
  microAction?: MicroActionId;
  targetLookAt?: CharacterId | Vec2;
  text: string;
  choices?: DialogueChoice[];
  sfx?: MechanismSfxId;
  setFlags?: string[];
  grantItems?: ItemId[];
  grantClues?: string[];
}

/* -------------------------------------------------------------------------- */
/* 27 个微缩机关契约                                                           */
/* -------------------------------------------------------------------------- */

export type PuzzleStatus = 'locked' | 'available' | 'in_progress' | 'solved';

export type PuzzleMechanismKind =
  | 'origami_fold'
  | 'pulley_rig'
  | 'brass_dial'
  | 'ratchet_winch'
  | 'knot_grapple'
  | 'pneumatic_sorter'
  | 'vernier_ladder'
  | 'hydraulic_pipes'
  | 'pressure_balance'
  | 'steelyard_balance'
  | 'prism_optics'
  | 'lantern_dimmer'
  | 'lithophone'
  | 'rune_mosaic'
  | 'epicyclic_gear'
  | 'pendulum_escapement'
  | 'valve_interlock'
  | 'resonance_wave'
  | 'storm_anchor';

export interface PuzzleDef {
  id: PuzzleId;
  code: string; // e.g. 'MK-01'
  chapterId: ChapterId;
  sceneId: SceneId;
  title: string;
  subtitle: string;
  mechanismKind: PuzzleMechanismKind;
  requiredItems?: ItemId[];
  requiredFlags?: string[];
  rewardFlags: string[];
  rewardItems?: ItemId[];
  rewardClues?: string[];
  clueRefs?: string[];
  solveDialogue?: DialogueLine[];
}

export interface PuzzleStateRecord {
  status: PuzzleStatus;
  attempts: number;
  progressData?: Record<string, unknown>;
  solvedAt?: number;
}

export interface PuzzleSolvePayload {
  rewardFlags?: string[];
  rewardItems?: ItemId[];
  rewardClues?: string[];
  progressData?: Record<string, unknown>;
  dialogue?: DialogueLine[];
}

export interface PuzzleWorkbenchCallbacks {
  onSolve: (puzzleId: PuzzleId, payload?: PuzzleSolvePayload) => void;
  onClose: () => void;
  onPlaySfx: (sfx: MechanismSfxId) => void;
  onSaveProgress?: (puzzleId: PuzzleId, progressData: Record<string, unknown>) => void;
}

/* -------------------------------------------------------------------------- */
/* 章节定义与世界注册表                                                         */
/* -------------------------------------------------------------------------- */

export interface ChapterDef {
  id: ChapterId;
  index: number;
  title: string;
  subtitle: string;
  themeColor: string;
  accentColor: string;
  entryScene: SceneId;
  exitScene: SceneId;
  sceneIds: SceneId[];
  puzzleIds: PuzzleId[];
  nextChapterId?: ChapterId;
  completionFlag: string;
  summary: string;
  hints: ChapterHintEntry[];
}

/* -------------------------------------------------------------------------- */
/* 设置与存档协议（hilda-homeward-v5）                                          */
/* -------------------------------------------------------------------------- */

export interface GameSettings {
  muted: boolean;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  reducedMotion: boolean;
  textSpeed: 'normal' | 'fast' | 'instant';
  showHotspotHint: boolean;
}

export type ScreenMode = 'title' | 'playing' | 'chapter_clear' | 'ending';

export type ActivePanel =
  | 'none'
  | 'map'
  | 'journal'
  | 'inventory_inspect'
  | 'pause'
  | 'chapter_select';

export interface SaveGameDataV5 {
  version: 5;
  schema: 'hilda-homeward-v5';
  savedAt: number;
  playTimeSec: number;
  currentChapter: ChapterId;
  currentScene: SceneId;
  playerPos: Vec2;
  playerFacing: Facing;
  unlockedChapters: ChapterId[];
  visitedScenes: SceneId[];
  flags: Record<string, boolean>;
  inventory: ItemId[];
  usedItems: ItemId[];
  clues: string[];
  sketches: string[];
  puzzles: Partial<Record<PuzzleId, PuzzleStateRecord>>;
  settings: GameSettings;
}

export interface LegacySaveInfo {
  detected: boolean;
  sourceKey?: string;
  savedAt?: number;
  summary?: string;
}

/* -------------------------------------------------------------------------- */
/* 辅助工具函数：根据 SceneId 推断 ChapterId                                    */
/* -------------------------------------------------------------------------- */

export function getChapterForScene(sceneId: SceneId): ChapterId {
  const prefix = sceneId.split('-')[0];
  switch (prefix) {
    case '1':
      return 'ch01';
    case '2':
      return 'ch02';
    case '3':
      return 'ch03';
    case '4':
      return 'ch04';
    case '5':
      return 'ch05';
    case '6':
      return 'ch06';
    default:
      return 'ch01';
  }
}

export function isSceneId(value: unknown): value is SceneId {
  return typeof value === 'string' && (SCENE_IDS as readonly string[]).includes(value);
}

export function isChapterId(value: unknown): value is ChapterId {
  return typeof value === 'string' && (CHAPTER_IDS as readonly string[]).includes(value);
}

export function isPuzzleId(value: unknown): value is PuzzleId {
  return typeof value === 'string' && (PUZZLE_IDS as readonly string[]).includes(value);
}

export function isItemId(value: unknown): value is ItemId {
  return typeof value === 'string' && (ITEM_IDS as readonly string[]).includes(value);
}
