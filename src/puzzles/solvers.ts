import type { PuzzleDef, PuzzleId } from '../state/types';

/**
 * 《希尔达：黄昏的回声·归途 V5.0》全部 27 个微缩机关纯逻辑引擎与验证器
 * 纯函数、零 DOM 依赖，供 React 机关工作台与 Vitest 自动化拓扑/可解性测试共用。
 */

/* -------------------------------------------------------------------------- */
/* MK-01 ~ MK-27 权威机关元数据                                                 */
/* -------------------------------------------------------------------------- */

export const PUZZLE_DEFS: Record<PuzzleId, PuzzleDef> = {
  mk01: {
    id: 'mk01',
    code: 'MK-01',
    chapterId: 'ch01',
    sceneId: '1-2',
    title: '折纸千纸鹤透光解码台',
    subtitle: '按折痕叠合阿尔弗的纸鹤并对齐窗花光格，读出秘密钟表符号',
    mechanismKind: 'origami_fold',
    requiredItems: ['paper_bird'],
    rewardFlags: ['mk01_solved', 'paper_bird_decoded'],
    rewardClues: ['clue_ch01_bird_cipher'],
    clueRefs: ['clue_ch01_star_chart'],
  },
  mk02: {
    id: 'mk02',
    code: 'MK-02',
    chapterId: 'ch01',
    sceneId: '1-3',
    title: '后院排水与双滑轮配重架',
    subtitle: '先清通堵塞落水管，再调节左右双绳配重卷起积水雨棚',
    mechanismKind: 'pulley_rig',
    requiredItems: ['wood_wedge'],
    rewardFlags: ['mk02_solved', 'backyard_awning_raised'],
    rewardItems: ['copper_shed_key'],
  },
  mk03: {
    id: 'mk03',
    code: 'MK-03',
    chapterId: 'ch01',
    sceneId: '1-4',
    title: '钟表巷三环黄铜密码信箱',
    subtitle: '整合阁楼星象与纸鸟密文，将外、中、内三环刻度旋至北·月·松',
    mechanismKind: 'brass_dial',
    rewardFlags: ['mk03_solved', 'clock_mailbox_opened'],
    rewardItems: ['brass_crank'],
    clueRefs: ['clue_ch01_bird_cipher', 'clue_ch01_star_chart'],
  },
  mk04: {
    id: 'mk04',
    code: 'MK-04',
    chapterId: 'ch01',
    sceneId: '1-6',
    title: '北门棘轮蓄力绞盘',
    subtitle: '装入方榫黄铜曲柄，按三段蓄力节奏卡紧棘爪抬升北门铁闸',
    mechanismKind: 'ratchet_winch',
    requiredItems: ['brass_crank'],
    requiredFlags: ['north_gate_clutch_released'],
    rewardFlags: ['mk04_solved', 'north_gate_opened', 'ch01_completed'],
  },
  mk05: {
    id: 'mk05',
    code: 'MK-05',
    chapterId: 'ch02',
    sceneId: '2-2',
    title: '双八字绳结与峡谷抛钩瞄准台',
    subtitle: '按顺序绕线打结固定锻铁钩，再依据风速调整仰角抛挂对岸铁环',
    mechanismKind: 'knot_grapple',
    requiredItems: ['grapple_hook'],
    rewardFlags: ['mk05_solved', 'bridge_grapple_hooked'],
    clueRefs: ['clue_ch02_knot_guide'],
  },
  mk06: {
    id: 'mk06',
    code: 'MK-06',
    chapterId: 'ch02',
    sceneId: '2-5',
    title: '精灵微缩气动邮管分流台',
    subtitle: '在微缩视角下拨动 4 组铜质分流阀，将三封公文送抵对应总管信筒',
    mechanismKind: 'pneumatic_sorter',
    requiredItems: ['elf_magnifier'],
    rewardFlags: ['mk06_solved', 'elf_mail_sorted'],
    rewardItems: ['archive_copper_key'],
  },
  mk07: {
    id: 'mk07',
    code: 'MK-07',
    chapterId: 'ch02',
    sceneId: '2-6',
    title: '树根档案室游标轨道梯',
    subtitle: '对照水滴索引碑推动滑轨梯停靠 3 处游标坐标并锁紧偏心凸轮刹',
    mechanismKind: 'vernier_ladder',
    requiredItems: ['archive_copper_key'],
    rewardFlags: ['mk07_solved', 'archive_ladder_aligned'],
    rewardItems: ['blueprint_half_b'],
    clueRefs: ['clue_ch02_droplet_index'],
  },
  mk08: {
    id: 'mk08',
    code: 'MK-08',
    chapterId: 'ch02',
    sceneId: '2-2',
    title: '双人协同步调断桥绞盘',
    subtitle: '与大卫协同节拍：他稳住制动棘爪，你分段蓄力摇起沉水断桥',
    mechanismKind: 'ratchet_winch',
    requiredFlags: ['mk05_solved'],
    rewardFlags: ['mk08_solved', 'forest_bridge_raised', 'ch02_completed'],
  },
  mk09: {
    id: 'mk09',
    code: 'MK-09',
    chapterId: 'ch03',
    sceneId: '3-2',
    title: '跨室泄压与沉砂滤网清理舱',
    subtitle: '确认暗渠泄压后释放安全锁扣，清理滤网取出卡住的铜阀芯与长杆',
    mechanismKind: 'hydraulic_pipes',
    requiredFlags: ['culvert_main_valve_closed'],
    rewardFlags: ['mk09_solved', 'filter_screen_cleared'],
    rewardItems: ['long_pole', 'copper_valve'],
  },
  mk10: {
    id: 'mk10',
    code: 'MK-10',
    chapterId: 'ch03',
    sceneId: '3-3',
    title: '4×4 中央水力拓扑管网墙',
    subtitle: '补入铜阀芯并旋转弯管与三通，让发光水流零漏点连通水闸与锅炉双出口',
    mechanismKind: 'hydraulic_pipes',
    requiredItems: ['copper_valve'],
    rewardFlags: ['mk10_solved', 'central_pipes_connected'],
    clueRefs: ['clue_ch03_pipe_survey'],
  },
  mk11: {
    id: 'mk11',
    code: 'MK-11',
    chapterId: 'ch03',
    sceneId: '3-5',
    title: '三联联动蒸汽稳压水银柱',
    subtitle: '调节三个彼此耦合的配重蒸汽阀，使三根水银柱同时稳定在绿色共振区',
    mechanismKind: 'pressure_balance',
    requiredFlags: ['mk10_solved'],
    rewardFlags: ['mk11_solved', 'steam_pressure_balanced'],
    clueRefs: ['clue_ch03_pressure_curve'],
  },
  mk12: {
    id: 'mk12',
    code: 'MK-12',
    chapterId: 'ch03',
    sceneId: '3-7',
    title: '升降水闸三保险销液压试压台',
    subtitle: '按 1-2-3 顺序拨开三道铜保险销并平稳推下液压试压柄开启雾谷巨闸',
    mechanismKind: 'hydraulic_pipes',
    requiredFlags: ['mk10_solved', 'mk11_solved'],
    rewardFlags: ['mk12_solved', 'mist_sluice_opened', 'ch03_completed'],
  },
  mk13: {
    id: 'mk13',
    code: 'MK-13',
    chapterId: 'ch04',
    sceneId: '4-2',
    title: '雾谷索道复合力臂游码天平',
    subtitle: '将 1/2/3/5kg 铸铁砝码挂入合适力臂刻度，令左右力矩完全配平解锁缆车',
    mechanismKind: 'steelyard_balance',
    requiredItems: ['cast_weights'],
    rewardFlags: ['mk13_solved', 'gondola_unlocked', 'ch04_cablecar_unlocked'],
  },
  mk14: {
    id: 'mk14',
    code: 'MK-14',
    chapterId: 'ch04',
    sceneId: '4-5',
    title: '荧光溶洞水晶折射镜阵',
    subtitle: '旋转 4 枚天然水晶棱镜，将提灯暖光穿过雾障精准射向古代岩画',
    mechanismKind: 'prism_optics',
    requiredItems: ['crystal_prism', 'brass_lantern'],
    rewardFlags: ['mk14_solved', 'petroglyph_illuminated', 'ch04_murals_illuminated'],
    rewardClues: ['clue_ch04_lithophone_notes'],
  },
  mk15: {
    id: 'mk15',
    code: 'MK-15',
    chapterId: 'ch04',
    sceneId: '4-7',
    title: '羊毛柔光提灯遮光微调台',
    subtitle: '用妈妈的红围巾包覆提灯，调节缝隙宽度与色温使光强进入柔和安抚区',
    mechanismKind: 'lantern_dimmer',
    requiredItems: ['shaded_lantern'],
    rewardFlags: ['mk15_solved', 'baby_troll_calmed', 'ch04_troll_calmed'],
  },
  mk16: {
    id: 'mk16',
    code: 'MK-16',
    chapterId: 'ch04',
    sceneId: '4-8',
    title: '回声石林五音阶共鸣石琴',
    subtitle: '对照岩画星月乐谱敲击五块共鸣巨石，奏出安抚山谷的双段和鸣',
    mechanismKind: 'lithophone',
    requiredFlags: ['mk14_solved'],
    rewardFlags: ['mk16_solved', 'lithophone_resonated', 'ch04_lithophone_played'],
    clueRefs: ['clue_ch04_lithophone_notes'],
  },
  mk17: {
    id: 'mk17',
    code: 'MK-17',
    chapterId: 'ch04',
    sceneId: '4-8',
    title: '远古月相铭文契约拼盘',
    subtitle: '旋转 4 块石板拓片扇区还原远古和平契约，赢得小巨魔的完全信任',
    mechanismKind: 'rune_mosaic',
    requiredItems: ['rune_rubbing_set'],
    requiredFlags: ['mk15_solved', 'mk16_solved'],
    rewardFlags: ['mk17_solved', 'troll_pact_restored', 'ch04_completed', 'ch04_complete'],
    rewardItems: ['echo_fork'],
  },
  mk18: {
    id: 'mk18',
    code: 'MK-18',
    chapterId: 'ch05',
    sceneId: '5-2',
    title: '钟楼大门五轮啮合校时墙',
    subtitle: '将黄铜齿轮按轴距装配至三轴槽，转动中轮使三道金线同步对准顶缺口',
    mechanismKind: 'epicyclic_gear',
    requiredItems: ['brass_gears'],
    rewardFlags: ['mk18_solved', 'clocktower_door_opened', 'ch05_gate_opened'],
  },
  mk19: {
    id: 'mk19',
    code: 'MK-19',
    chapterId: 'ch05',
    sceneId: '5-3',
    title: '巨型钟摆擒纵等时调谐器',
    subtitle: '调节摆锤游标高度与擒纵棘齿阻尼，恢复 60 BPM 稳定机械节拍',
    mechanismKind: 'pendulum_escapement',
    rewardFlags: ['mk19_solved', 'tower_power_restored', 'ch05_pendulum_running'],
  },
  mk20: {
    id: 'mk20',
    code: 'MK-20',
    chapterId: 'ch05',
    sceneId: '5-5',
    title: '三楼四联锁泄压旁路阀组',
    subtitle: '依口诀按「先导泄压 → 副闸分流 → 锁定止回 → 主道全开」顺序疏洪',
    mechanismKind: 'valve_interlock',
    requiredItems: ['brass_crank'],
    requiredFlags: ['mk19_solved'],
    rewardFlags: ['mk20_solved', 'flood_bypass_opened', 'ch05_bypass_opened'],
    clueRefs: ['clue_ch05_valve_order'],
  },
  mk21: {
    id: 'mk21',
    code: 'MK-21',
    chapterId: 'ch05',
    sceneId: '5-9',
    title: '回音穹顶吊台与钟舌消音绑带',
    subtitle: '操作滑轮吊台升至巨钟高度，系紧双侧牛皮扣带与加厚羊毛毡垫',
    mechanismKind: 'pulley_rig',
    requiredItems: ['bell_muffler_kit'],
    rewardFlags: ['mk21_solved', 'great_bell_muffled', 'ch05_bell_muffled'],
  },
  mk22: {
    id: 'mk22',
    code: 'MK-22',
    chapterId: 'ch05',
    sceneId: '5-8',
    title: '水钟心脏音叉共振飞轮',
    subtitle: '确认伙伴稳住双闸，插入回声音叉并调谐频率与相位波形完全叠合',
    mechanismKind: 'resonance_wave',
    requiredItems: ['echo_fork'],
    requiredFlags: ['mk20_solved', 'mk21_solved'],
    rewardFlags: ['mk22_solved', 'waterclock_heart_restarted', 'ch05_completed', 'ch05_complete'],
  },
  mk23: {
    id: 'mk23',
    code: 'MK-23',
    chapterId: 'ch06',
    sceneId: '6-2',
    title: '风暴屋脊双锚点三角救援索',
    subtitle: '检视三处铁环承重状态，避开锈蚀断裂环构建双锚三角救回大卫',
    mechanismKind: 'storm_anchor',
    requiredItems: ['storm_anchor_line'],
    rewardFlags: ['mk23_solved', 'david_rescued', 'ch06_david_rescued'],
  },
  mk24: {
    id: 'mk24',
    code: 'MK-24',
    chapterId: 'ch06',
    sceneId: '6-2',
    title: '复合杠杆断梁顶升台',
    subtitle: '贴近重物摆稳防滑橡木垫木，配合大卫下压长杆形成足够顶升力矩',
    mechanismKind: 'steelyard_balance',
    requiredItems: ['lever_jack_rig'],
    requiredFlags: ['mk23_solved'],
    rewardFlags: ['mk24_solved', 'frida_rescued', 'ch06_frida_rescued'],
  },
  mk25: {
    id: 'mk25',
    code: 'MK-25',
    chapterId: 'ch06',
    sceneId: '6-3',
    title: '避雷信标光学仰角与摩斯快门',
    subtitle: '校准菲涅尔聚光镜仰角与方位，敲击摩斯光栅「三短一长」召唤沃夫群',
    mechanismKind: 'brass_dial',
    requiredItems: ['storm_beacon_lens'],
    requiredFlags: ['lightning_wire_repaired'],
    rewardFlags: ['mk25_solved', 'woff_flock_summoned', 'ch06_woff_summoned'],
  },
  mk26: {
    id: 'mk26',
    code: 'MK-26',
    chapterId: 'ch06',
    sceneId: '6-8',
    title: '破晓山脊四灯逆风防风罩校准',
    subtitle: '对照三段山脊风向标将 4 盏路灯防风罩旋至迎风背护面并依次引燃',
    mechanismKind: 'lantern_dimmer',
    requiredItems: ['brass_lantern'],
    rewardFlags: ['mk26_solved', 'ridge_lanterns_lit', 'ch06_ridge_lamps_lit'],
    clueRefs: ['clue_ch06_wind_vanes'],
  },
  mk27: {
    id: 'mk27',
    code: 'MK-27',
    chapterId: 'ch06',
    sceneId: '6-10',
    title: '归途六章冒险手账纪念拼图',
    subtitle: '在妈妈的晨光茶桌上将今夜六段冒险记忆归位装帧，开启温暖结局',
    mechanismKind: 'rune_mosaic',
    rewardFlags: ['mk27_solved', 'ch06_completed', 'ch06_complete', 'true_ending_unlocked'],
  },
};

/* -------------------------------------------------------------------------- */
/* 1. MK-01 折纸千纸鹤透光解码                                                  */
/* -------------------------------------------------------------------------- */

export interface OrigamiFoldState {
  /** 4 步折痕是否已按序翻折 */
  folds: [boolean, boolean, boolean, boolean];
  /** 窗格光轴对齐偏移 (-3 .. +3，0 为完美透光叠合) */
  lightOffset: number;
}

export function createMk01State(): OrigamiFoldState {
  return { folds: [false, false, false, false], lightOffset: -2 };
}

export function toggleOrigamiFold(state: OrigamiFoldState, index: 0 | 1 | 2 | 3): OrigamiFoldState {
  // 需按顺序 0 -> 1 -> 2 -> 3 翻折；若回撤则同时展开后续折痕，确保无死锁
  const next: [boolean, boolean, boolean, boolean] = [...state.folds];
  if (!next[index]) {
    if (index > 0 && !next[index - 1]) {
      return state;
    }
    next[index] = true;
  } else {
    for (let i = index; i < 4; i++) next[i] = false;
  }
  return { ...state, folds: next };
}

export function verifyMk01(state: OrigamiFoldState): boolean {
  return state.folds.every(Boolean) && state.lightOffset === 0;
}

/* -------------------------------------------------------------------------- */
/* 2. MK-02 & MK-21 滑轮配重 / 吊台消音绑带                                     */
/* -------------------------------------------------------------------------- */

export interface PulleyRigState {
  /** 前置清理/定位步骤（MK-02 排水管清堵 / MK-21 吊台定位锁） */
  prepDone: boolean;
  /** 左绳拉力档位 0..5 */
  leftTension: number;
  /** 右绳拉力档位 0..5 */
  rightTension: number;
  /** 安全扣/锁销已扣紧 */
  latchLocked: boolean;
}

export function createMk02State(): PulleyRigState {
  return { prepDone: false, leftTension: 1, rightTension: 0, latchLocked: false };
}

export function verifyMk02(state: PulleyRigState): boolean {
  // 排水管清通，左右绳平衡在 4 档卷起积水雨棚，并扣上固定栓
  return state.prepDone && state.leftTension === 4 && state.rightTension === 4 && state.latchLocked;
}

export function createMk21State(): PulleyRigState {
  return { prepDone: false, leftTension: 0, rightTension: 0, latchLocked: false };
}

export function verifyMk21(state: PulleyRigState): boolean {
  // 吊台升至钟舌高度(prepDone)，左右牛皮绑带收紧至 5/5 档并扣紧双扣
  return state.prepDone && state.leftTension === 5 && state.rightTension === 5 && state.latchLocked;
}

/* -------------------------------------------------------------------------- */
/* 3. MK-03 三环黄铜密码盘 & MK-25 避雷信标光学仰角+摩斯快门                      */
/* -------------------------------------------------------------------------- */

export interface BrassDialState {
  /** 外、中、内三环当前刻度索引 (0..7) */
  rings: [number, number, number];
}

export const MK03_TARGET_RINGS: readonly [number, number, number] = [0, 3, 5]; // 0=北辰星, 3=新月, 5=松塔

export function createMk03State(): BrassDialState {
  return { rings: [4, 7, 2] };
}

export function rotateBrassRing(
  state: BrassDialState,
  ringIndex: 0 | 1 | 2,
  delta: number,
): BrassDialState {
  const next: [number, number, number] = [...state.rings];
  next[ringIndex] = (((next[ringIndex] + delta) % 8) + 8) % 8;
  return { rings: next };
}

export function verifyMk03(state: BrassDialState): boolean {
  return (
    state.rings[0] === MK03_TARGET_RINGS[0] &&
    state.rings[1] === MK03_TARGET_RINGS[1] &&
    state.rings[2] === MK03_TARGET_RINGS[2]
  );
}

export interface BeaconOpticsState {
  /** 聚光镜仰角 (15..75 度，目标 45 度) */
  elevationDeg: number;
  /** 方位盘刻度 (0..7，目标 2 = 东北云隙) */
  azimuthIndex: number;
  /** 摩斯光栅快门输入序列（目标 ['dot', 'dot', 'dot', 'dash'] 三短一长） */
  morseSeq: Array<'dot' | 'dash'>;
}

export const MK25_TARGET_MORSE: readonly ('dot' | 'dash')[] = ['dot', 'dot', 'dot', 'dash'];

export function createMk25State(): BeaconOpticsState {
  return { elevationDeg: 20, azimuthIndex: 6, morseSeq: [] };
}

export function verifyMk25(state: BeaconOpticsState): boolean {
  if (Math.abs(state.elevationDeg - 45) > 2) return false;
  if (state.azimuthIndex !== 2) return false;
  if (state.morseSeq.length !== MK25_TARGET_MORSE.length) return false;
  return MK25_TARGET_MORSE.every((sig, idx) => state.morseSeq[idx] === sig);
}

/* -------------------------------------------------------------------------- */
/* 4. MK-04 北门棘轮绞盘 & MK-08 双人协同步调断桥绞盘                             */
/* -------------------------------------------------------------------------- */

export interface RatchetWinchState {
  /** 曲柄/联动已就位 */
  engaged: boolean;
  /** 当前已锁定的蓄力格数 (0..3 或 0..4) */
  lockedNotches: number;
  /** 当前单段蓄力条进度 (0..100)，需在 70..95 绿区卡死棘爪 */
  charge: number;
  /** MK-08 专用：大卫制动棘爪是否处于稳住就绪态 */
  partnerReady: boolean;
}

export function createMk04State(): RatchetWinchState {
  return { engaged: false, lockedNotches: 0, charge: 0, partnerReady: true };
}

export function lockRatchetNotch(
  state: RatchetWinchState,
  targetNotches: number,
  requirePartner: boolean,
): { next: RatchetWinchState; hit: boolean } {
  if (!state.engaged) return { next: state, hit: false };
  if (requirePartner && !state.partnerReady) return { next: { ...state, charge: 0 }, hit: false };
  if (state.charge >= 68 && state.charge <= 96) {
    const nextLocked = Math.min(targetNotches, state.lockedNotches + 1);
    return {
      next: { ...state, lockedNotches: nextLocked, charge: 0, partnerReady: !requirePartner },
      hit: true,
    };
  }
  return { next: { ...state, charge: Math.max(0, state.charge - 35) }, hit: false };
}

export function verifyMk04(state: RatchetWinchState): boolean {
  return state.engaged && state.lockedNotches >= 3;
}

export function createMk08State(): RatchetWinchState {
  return { engaged: true, lockedNotches: 0, charge: 0, partnerReady: false };
}

export function verifyMk08(state: RatchetWinchState): boolean {
  return state.engaged && state.lockedNotches >= 4;
}

/* -------------------------------------------------------------------------- */
/* 5. MK-05 双八字绳结编织 + 仰角风力抛钩                                        */
/* -------------------------------------------------------------------------- */

export interface KnotGrappleState {
  /** 编织经过的锚点顺序，目标 [1, 2, 3, 2, 4, 5]（构成双八字穿环锁紧） */
  knotPath: number[];
  /** 抛投仰角 20..75 度 */
  angleDeg: number;
  /** 抛投力度 20..100 */
  power: number;
  /** 场景实时侧风 (-2..+2，MK-05 默认 -1 逆风) */
  wind: number;
  /** 是否成功挂住对岸悬崖铁环 */
  hooked: boolean;
}

export const MK05_KNOT_TARGET: readonly number[] = [1, 2, 3, 2, 4, 5];

export function createMk05State(): KnotGrappleState {
  return { knotPath: [], angleDeg: 30, power: 50, wind: -1, hooked: false };
}

export function isMk05KnotComplete(knotPath: number[]): boolean {
  return (
    knotPath.length === MK05_KNOT_TARGET.length &&
    MK05_KNOT_TARGET.every((v, i) => knotPath[i] === v)
  );
}

/** 根据仰角、力度与风阻计算抛钩落点距离（目标铁环区间 72..86） */
export function computeGrappleLanding(angleDeg: number, power: number, wind: number): number {
  const rad = (angleDeg * Math.PI) / 180;
  const range = Math.sin(2 * rad) * power * 1.05 + wind * 6;
  return Math.round(range * 10) / 10;
}

export function verifyMk05(state: KnotGrappleState): boolean {
  const landing = computeGrappleLanding(state.angleDeg, state.power, state.wind);
  return isMk05KnotComplete(state.knotPath) && state.hooked && landing >= 72 && landing <= 86;
}

/* -------------------------------------------------------------------------- */
/* 6. MK-06 精灵微缩气动邮管分流阀                                              */
/* -------------------------------------------------------------------------- */

export type ValveDir = 'L' | 'R';

export interface PneumaticSorterState {
  /** 4 个分流阀方向（顶阀 v0、左中 v1、右中 v2、底合流 v3） */
  valves: [ValveDir, ValveDir, ValveDir, ValveDir];
  /** 3 封公文胶囊送达记录：蓝松(A -> 槽1)、水滴(B -> 槽2)、橡果(C -> 槽3) */
  delivered: [boolean, boolean, boolean];
}

export function createMk06State(): PneumaticSorterState {
  return { valves: ['L', 'L', 'L', 'L'], delivered: [false, false, false] };
}

/** 计算当前阀位下胶囊落入哪个总管出口槽 (1 | 2 | 3) */
export function tracePneumaticSlot(valves: [ValveDir, ValveDir, ValveDir, ValveDir]): 1 | 2 | 3 {
  const [v0, v1, v2, v3] = valves;
  if (v0 === 'L') {
    return v1 === 'L' ? 1 : v3 === 'L' ? 2 : 3;
  }
  return v2 === 'R' ? 3 : v3 === 'R' ? 2 : 1;
}

export function verifyMk06(state: PneumaticSorterState): boolean {
  return state.delivered[0] && state.delivered[1] && state.delivered[2];
}

/* -------------------------------------------------------------------------- */
/* 7. MK-07 游标卡尺轨道梯 3 坐标定位与凸轮刹                                    */
/* -------------------------------------------------------------------------- */

export interface VernierLadderState {
  /** 主尺刻度 (0..10) */
  mainScale: number;
  /** 游标微调 (0..9，对应 .0 ~ .9) */
  vernierScale: number;
  /** 3 处索引坐标收集进度：目标 2.4、5.7、8.3 */
  collectedStops: [boolean, boolean, boolean];
}

export const MK07_TARGETS: readonly [number, number, number] = [24, 57, 83]; // ×10 精确整数

export function createMk07State(): VernierLadderState {
  return { mainScale: 0, vernierScale: 0, collectedStops: [false, false, false] };
}

export function getVernierReadingX10(state: VernierLadderState): number {
  return state.mainScale * 10 + state.vernierScale;
}

export function lockVernierBrake(state: VernierLadderState): {
  next: VernierLadderState;
  matchedIndex: number;
} {
  const reading = getVernierReadingX10(state);
  const idx = MK07_TARGETS.indexOf(reading);
  if (idx === -1) return { next: state, matchedIndex: -1 };
  const nextStops: [boolean, boolean, boolean] = [...state.collectedStops];
  nextStops[idx] = true;
  return { next: { ...state, collectedStops: nextStops }, matchedIndex: idx };
}

export function verifyMk07(state: VernierLadderState): boolean {
  return state.collectedStops.every(Boolean);
}

/* -------------------------------------------------------------------------- */
/* 8. MK-09 泄压滤网舱、MK-10 4×4 流体拓扑管网、MK-12 三保险销液压试压台          */
/* -------------------------------------------------------------------------- */

export interface FilterChamberState {
  /** 暗渠泄压确认 */
  depressurized: boolean;
  /** 滤网两侧螺栓已松开 */
  boltsReleased: [boolean, boolean];
  /** 堵塞缠绕水草/木枝已清除 (3 处) */
  debrisCleared: [boolean, boolean, boolean];
}

export function createMk09State(): FilterChamberState {
  return {
    depressurized: false,
    boltsReleased: [false, false],
    debrisCleared: [false, false, false],
  };
}

export function verifyMk09(state: FilterChamberState): boolean {
  return (
    state.depressurized &&
    state.boltsReleased.every(Boolean) &&
    state.debrisCleared.every(Boolean)
  );
}

export type PipeKind = 'straight' | 'elbow' | 'tee' | 'cross' | 'empty';

export interface PipeCell {
  kind: PipeKind;
  /** 顺时针旋转步数 0..3 (每步 90°) */
  rot: 0 | 1 | 2 | 3;
  fixed?: boolean;
}

export interface PipeGridState {
  /** 4×4 = 16 格管网（行优先 r*4+c），入口为 (0,0) 左侧，双出口为 (1,3) 右侧 & (3,3) 右侧 */
  cells: PipeCell[];
  /** 是否已将缺失的铜阀芯补入 (2,1) 即索引 9 */
  valveInserted: boolean;
}

type DirBit = 1 | 2 | 4 | 8; // N=1, E=2, S=4, W=8

const BASE_OPENINGS: Record<PipeKind, number> = {
  empty: 0,
  straight: 2 | 8, // E-W
  elbow: 1 | 2, // N-E
  tee: 1 | 2 | 4, // N-E-S
  cross: 1 | 2 | 4 | 8, // N-E-S-W
};

export function getPipeOpenings(cell: PipeCell): number {
  let mask = BASE_OPENINGS[cell.kind];
  for (let i = 0; i < cell.rot; i++) {
    let rotated = 0;
    if (mask & 1) rotated |= 2;
    if (mask & 2) rotated |= 4;
    if (mask & 4) rotated |= 8;
    if (mask & 8) rotated |= 1;
    mask = rotated;
  }
  return mask;
}

/** 4×4 管网拓扑模板：保证存在干净无漏点解，且初始态被打乱 */
export function createMk10State(): PipeGridState {
  // 目标通路示意：
  // Row 0: (0,0) W-E straight -> (0,1) W-S elbow -> (0,2) empty -> (0,3) empty
  // Row 1: (1,0) empty -> (1,1) N-E-S tee -> (1,2) W-E straight -> (1,3) W-E straight (出口A: 锅炉)
  // Row 2: (2,0) empty -> (2,1) N-S straight [缺失铜阀芯位置!] -> (2,2) empty -> (2,3) empty
  // Row 3: (3,0) empty -> (3,1) N-E elbow -> (3,2) W-E straight -> (3,3) W-E straight (出口B: 升降水闸)
  // 同时添加若干干扰可旋弯管不连入主干以免死锁，确保唯一干净无漏解！
  const cells: PipeCell[] = [
    { kind: 'straight', rot: 1 }, // (0,0) 目标 rot 0 (W-E)
    { kind: 'elbow', rot: 0 }, // (0,1) 目标 rot 2 (S-W)
    { kind: 'empty', rot: 0, fixed: true },
    { kind: 'empty', rot: 0, fixed: true },

    { kind: 'empty', rot: 0, fixed: true },
    { kind: 'tee', rot: 2 }, // (1,1) 目标 rot 0 (N-E-S)
    { kind: 'straight', rot: 1 }, // (1,2) 目标 rot 0 (W-E)
    { kind: 'straight', rot: 1 }, // (1,3) 目标 rot 0 (W-E) -> 出右口

    { kind: 'empty', rot: 0, fixed: true },
    { kind: 'empty', rot: 0 }, // (2,1) 补入铜阀芯后变为 straight (目标 rot 1 = N-S)
    { kind: 'empty', rot: 0, fixed: true },
    { kind: 'empty', rot: 0, fixed: true },

    { kind: 'empty', rot: 0, fixed: true },
    { kind: 'elbow', rot: 2 }, // (3,1) 目标 rot 0 (N-E)
    { kind: 'straight', rot: 1 }, // (3,2) 目标 rot 0 (W-E)
    { kind: 'straight', rot: 1 }, // (3,3) 目标 rot 0 (W-E) -> 出右口
  ];
  return { cells, valveInserted: false };
}

export function insertCopperValveMk10(state: PipeGridState): PipeGridState {
  if (state.valveInserted) return state;
  const cells = state.cells.map((c, idx) =>
    idx === 9 ? { kind: 'straight' as PipeKind, rot: 0 as 0 | 1 | 2 | 3 } : { ...c },
  );
  return { cells, valveInserted: true };
}

export function rotatePipeCell(state: PipeGridState, idx: number): PipeGridState {
  const target = state.cells[idx];
  if (!target || target.fixed || target.kind === 'empty') return state;
  const cells = state.cells.map((c, i) =>
    i === idx ? { ...c, rot: ((c.rot + 1) % 4) as 0 | 1 | 2 | 3 } : c,
  );
  return { ...state, cells };
}

export interface PipeFlowAnalysis {
  wetCells: Set<number>;
  reachedOutletA: boolean; // (1,3) 东口
  reachedOutletB: boolean; // (3,3) 东口
  leakCells: Set<number>;
  solved: boolean;
}

export function analyzeMk10Flow(state: PipeGridState): PipeFlowAnalysis {
  const wetCells = new Set<number>();
  const leakCells = new Set<number>();
  const startCell = state.cells[0];
  if (!startCell || !(getPipeOpenings(startCell) & 8)) {
    return { wetCells, reachedOutletA: false, reachedOutletB: false, leakCells, solved: false };
  }

  const queue: number[] = [0];
  wetCells.add(0);

  const dirs: Array<{ dr: number; dc: number; bit: DirBit; opp: DirBit }> = [
    { dr: -1, dc: 0, bit: 1, opp: 4 },
    { dr: 0, dc: 1, bit: 2, opp: 8 },
    { dr: 1, dc: 0, bit: 4, opp: 1 },
    { dr: 0, dc: -1, bit: 8, opp: 2 },
  ];

  let reachedOutletA = false;
  let reachedOutletB = false;

  while (queue.length > 0) {
    const idx = queue.shift()!;
    const r = Math.floor(idx / 4);
    const c = idx % 4;
    const mask = getPipeOpenings(state.cells[idx]);

    for (const d of dirs) {
      if (!(mask & d.bit)) continue;
      // 合法外接口：入口 (0,0) 西口、出口A (1,3) 东口、出口B (3,3) 东口
      if (r === 0 && c === 0 && d.bit === 8) continue;
      if (r === 1 && c === 3 && d.bit === 2) {
        reachedOutletA = true;
        continue;
      }
      if (r === 3 && c === 3 && d.bit === 2) {
        reachedOutletB = true;
        continue;
      }

      const nr = r + d.dr;
      const nc = c + d.dc;
      if (nr < 0 || nr >= 4 || nc < 0 || nc >= 4) {
        leakCells.add(idx);
        continue;
      }
      const nIdx = nr * 4 + nc;
      const nMask = getPipeOpenings(state.cells[nIdx]);
      if (!(nMask & d.opp)) {
        leakCells.add(idx);
        continue;
      }
      if (!wetCells.has(nIdx)) {
        wetCells.add(nIdx);
        queue.push(nIdx);
      }
    }
  }

  const solved =
    state.valveInserted && reachedOutletA && reachedOutletB && leakCells.size === 0;
  return { wetCells, reachedOutletA, reachedOutletB, leakCells, solved };
}

export function verifyMk10(state: PipeGridState): boolean {
  return analyzeMk10Flow(state).solved;
}

export interface SluiceInterlockState {
  /** 3 道保险销按顺序 [0, 1, 2] 拔出 */
  pinsPulled: [boolean, boolean, boolean];
  /** 液压试压柄行程 0..100（需全部拔出保险销后拉至 >= 95） */
  leverProgress: number;
}

export function createMk12State(): SluiceInterlockState {
  return { pinsPulled: [false, false, false], leverProgress: 0 };
}

export function pullSluicePin(state: SluiceInterlockState, idx: 0 | 1 | 2): SluiceInterlockState {
  if (idx > 0 && !state.pinsPulled[idx - 1]) return state;
  const next: [boolean, boolean, boolean] = [...state.pinsPulled];
  next[idx] = true;
  return { ...state, pinsPulled: next };
}

export function verifyMk12(state: SluiceInterlockState): boolean {
  return state.pinsPulled.every(Boolean) && state.leverProgress >= 95;
}

/* -------------------------------------------------------------------------- */
/* 9. MK-11 三联联动蒸汽水银柱平衡                                              */
/* -------------------------------------------------------------------------- */

export interface PressureBalanceState {
  /** 3 个联动配重阀档位 (0..6)，通过耦合矩阵计算三根水银柱读数 */
  valves: [number, number, number];
}

export function createMk11State(): PressureBalanceState {
  return { valves: [1, 1, 1] };
}

/** 耦合压力计算：目标区间每柱均为 [65, 75]，唯一整解 valves = [4, 3, 5] -> [70, 70, 70] */
export function computeMercuryPressures(valves: [number, number, number]): [number, number, number] {
  const [a, b, c] = valves;
  const p1 = 22 + a * 10 + b * 4 - c * 1 + 1; // a=4,b=3,c=5 -> 22+40+12-5+1 = 70
  const p2 = 20 + a * 3 + b * 11 + c * 1; // 20+12+33+5 = 70
  const p3 = 18 - a * 2 + b * 5 + c * 9; // 18-8+15+45 = 70
  return [
    Math.max(0, Math.min(100, p1)),
    Math.max(0, Math.min(100, p2)),
    Math.max(0, Math.min(100, p3)),
  ];
}

export function verifyMk11(state: PressureBalanceState): boolean {
  const [p1, p2, p3] = computeMercuryPressures(state.valves);
  return p1 >= 65 && p1 <= 75 && p2 >= 65 && p2 <= 75 && p3 >= 65 && p3 <= 75;
}

/* -------------------------------------------------------------------------- */
/* 10. MK-13 复合力臂游码天平 & MK-24 复合杠杆断梁顶升                           */
/* -------------------------------------------------------------------------- */

export interface SteelyardState {
  /** 4 枚砝码 (1, 2, 3, 5kg) 挂载槽位：null 未挂，负数在左臂(-4..-1)，正数在右臂(1..4) */
  placements: Record<1 | 2 | 3 | 5, number | null>;
  /** 左侧缆车固定负荷力矩 = 18 (相当于 6kg 在 -3 格)，目标净力矩 = 0 */
  fixedLeftTorque: number;
}

export function createMk13State(): SteelyardState {
  return {
    placements: { 1: null, 2: null, 3: null, 5: null },
    fixedLeftTorque: 18,
  };
}

export function computeSteelyardTorque(state: SteelyardState): {
  leftTorque: number;
  rightTorque: number;
  netTorque: number;
} {
  let leftTorque = state.fixedLeftTorque;
  let rightTorque = 0;
  for (const w of [1, 2, 3, 5] as const) {
    const slot = state.placements[w];
    if (slot === null) continue;
    if (slot < 0) leftTorque += w * Math.abs(slot);
    else if (slot > 0) rightTorque += w * slot;
  }
  return { leftTorque, rightTorque, netTorque: rightTorque - leftTorque };
}

export function verifyMk13(state: SteelyardState): boolean {
  // 需至少挂上 2 枚砝码，且左右总力矩精确配平 (netTorque === 0)
  // 例解：5kg@+3 (15) + 3kg@+1 (3) = 18；或 5kg@+4(20) + 2kg@-1(left +2 -> 20)
  const placedCount = Object.values(state.placements).filter((s) => s !== null).length;
  const { netTorque } = computeSteelyardTorque(state);
  return placedCount >= 2 && netTorque === 0;
}

export interface LeverJackState {
  /** 支点距离重物端位置 1..5（越小力臂比越大，1 或 2 足够撬起横梁） */
  fulcrumSlot: number;
  /** 大卫是否协同下压 */
  davidAssisting: boolean;
  /** 施加下压力度 0..100 */
  pushForce: number;
}

export function createMk24State(): LeverJackState {
  return { fulcrumSlot: 4, davidAssisting: false, pushForce: 0 };
}

/** 计算有效顶升力矩（目标 >= 260 N·m，支点在 1 或 2 且大卫协力下压即可轻松达成） */
export function computeLeverLiftTorque(state: LeverJackState): number {
  const effortArm = 6 - state.fulcrumSlot; // 1..5
  const loadArm = state.fulcrumSlot; // 1..5
  const advantage = effortArm / loadArm;
  const totalForce = state.pushForce * (state.davidAssisting ? 1.65 : 1.0);
  return Math.round(totalForce * advantage);
}

export function verifyMk24(state: LeverJackState): boolean {
  return state.fulcrumSlot <= 2 && state.davidAssisting && computeLeverLiftTorque(state) >= 260;
}

/* -------------------------------------------------------------------------- */
/* 11. MK-14 溶洞 4 枚水晶镜激光折射                                            */
/* -------------------------------------------------------------------------- */

export type MirrorSlash = '/' | '\\';

export interface PrismOpticsState {
  /** 4 枚水晶镜朝向：位于 (0,2), (2,2), (2,0), (3,0)，光源自 (0,0) 向右射入，岩画目标在 (3,3) */
  mirrors: [MirrorSlash, MirrorSlash, MirrorSlash, MirrorSlash];
}

export function createMk14State(): PrismOpticsState {
  return { mirrors: ['/', '\\', '\\', '/'] };
}

export interface OpticsTraceResult {
  points: Array<{ r: number; c: number }>;
  hitTarget: boolean;
}

/** 4×4 溶洞折射网格实时光线追踪：
 * 光源 (0,0) 向东 -> (0,2) 若 '\\' 则向南 -> (2,2) 若 '/' 则向西 -> (2,0) 若 '\\' 则向南 -> (3,0) 若 '\\' 则向东 -> (3,3) 命中岩画！
 */
export function traceMk14Beam(state: PrismOpticsState): OpticsTraceResult {
  const mirrorMap = new Map<string, MirrorSlash>([
    ['0,2', state.mirrors[0]],
    ['2,2', state.mirrors[1]],
    ['2,0', state.mirrors[2]],
    ['3,0', state.mirrors[3]],
  ]);
  const points: Array<{ r: number; c: number }> = [{ r: 0, c: 0 }];
  let r = 0;
  let c = 0;
  let dr = 0;
  let dc = 1; // 向东发射
  let hitTarget = false;

  for (let step = 0; step < 24; step++) {
    r += dr;
    c += dc;
    if (r < 0 || r > 3 || c < 0 || c > 3) break;
    points.push({ r, c });
    if (r === 3 && c === 3) {
      hitTarget = true;
      break;
    }
    const m = mirrorMap.get(`${r},${c}`);
    if (m === '/') {
      const nextDr = -dc;
      const nextDc = -dr;
      dr = nextDr;
      dc = nextDc;
    } else if (m === '\\') {
      const nextDr = dc;
      const nextDc = dr;
      dr = nextDr;
      dc = nextDc;
    }
  }
  return { points, hitTarget };
}

export function verifyMk14(state: PrismOpticsState): boolean {
  return traceMk14Beam(state).hitTarget;
}

/* -------------------------------------------------------------------------- */
/* 12. MK-15 围巾柔光提灯调光 & MK-26 山脊四灯逆风防风罩校准                      */
/* -------------------------------------------------------------------------- */

export interface LanternDimmerState {
  /** 围巾已缠绕灯罩 */
  scarfWrapped: boolean;
  /** 遮光缝隙宽度 0..100（目标 28..42） */
  slitWidth: number;
  /** 暖度滤光层数 1..3（目标 2） */
  warmLayers: number;
}

export function createMk15State(): LanternDimmerState {
  return { scarfWrapped: false, slitWidth: 85, warmLayers: 1 };
}

export function computeLanternLux(state: LanternDimmerState): number {
  if (!state.scarfWrapped) return 100;
  const base = state.slitWidth * (1.2 - state.warmLayers * 0.22);
  return Math.round(Math.max(5, Math.min(100, base)));
}

export function verifyMk15(state: LanternDimmerState): boolean {
  const lux = computeLanternLux(state);
  return state.scarfWrapped && state.warmLayers === 2 && lux >= 22 && lux <= 36;
}

export type CardinalDir = 'N' | 'E' | 'S' | 'W';

export interface RidgeLanternsState {
  /** 4 盏路灯防风金属罩当前迎风保护朝向 */
  shields: [CardinalDir, CardinalDir, CardinalDir, CardinalDir];
  /** 4 盏路灯是否已点亮 */
  lit: [boolean, boolean, boolean, boolean];
}

/** 对应 6-6/6-7/6-8 山脊实时来风方向：1号西风(W)、2号北风(N)、3号东风(E)、4号北风(N) */
export const MK26_WIND_FROM: readonly [CardinalDir, CardinalDir, CardinalDir, CardinalDir] = [
  'W',
  'N',
  'E',
  'N',
];

export function createMk26State(): RidgeLanternsState {
  return { shields: ['E', 'S', 'W', 'S'], lit: [false, false, false, false] };
}

export function verifyMk26(state: RidgeLanternsState): boolean {
  return MK26_WIND_FROM.every((w, i) => state.shields[i] === w && state.lit[i]);
}

/* -------------------------------------------------------------------------- */
/* 13. MK-16 五音阶共鸣石琴                                                     */
/* -------------------------------------------------------------------------- */

export interface LithophoneState {
  /** 已敲击的石琴音序（0..4 对应宫商角徵羽：C4 D4 E4 G4 A4） */
  playedNotes: number[];
}

/** 双段安抚和鸣：0(宫)-2(角)-3(徵)-4(羽)-3(徵)-2(角) */
export const MK16_TARGET_MELODY: readonly number[] = [0, 2, 3, 4, 3, 2];

export function createMk16State(): LithophoneState {
  return { playedNotes: [] };
}

export function appendLithophoneNote(state: LithophoneState, noteIdx: number): LithophoneState {
  const next = [...state.playedNotes, noteIdx].slice(-MK16_TARGET_MELODY.length);
  return { playedNotes: next };
}

export function verifyMk16(state: LithophoneState): boolean {
  if (state.playedNotes.length !== MK16_TARGET_MELODY.length) return false;
  return MK16_TARGET_MELODY.every((n, i) => state.playedNotes[i] === n);
}

/* -------------------------------------------------------------------------- */
/* 14. MK-17 远古月相拓片旋转拼盘 & MK-27 归途手账六章纪念拼图                    */
/* -------------------------------------------------------------------------- */

export interface RuneMosaicState {
  /** 4 扇区旋转角度步数 0..3（全部归 0 对齐中心月相纹路） */
  rotations: [number, number, number, number];
}

export function createMk17State(): RuneMosaicState {
  return { rotations: [1, 2, 3, 1] };
}

export function verifyMk17(state: RuneMosaicState): boolean {
  return state.rotations.every((r) => r % 4 === 0);
}

export interface TeaAlbumState {
  /** 6 个章节插画卡槽当前放入的章节索引 0..5（null 为空），目标 [0,1,2,3,4,5] */
  slots: Array<number | null>;
}

export function createMk27State(): TeaAlbumState {
  return { slots: [2, 0, null, 5, 1, null] };
}

export function verifyMk27(state: TeaAlbumState): boolean {
  return state.slots.length === 6 && state.slots.every((v, idx) => v === idx);
}

/* -------------------------------------------------------------------------- */
/* 15. MK-18 五轮啮合与金线相位校时                                             */
/* -------------------------------------------------------------------------- */

export interface EpicyclicGearState {
  /** 左/中/右三轴装配的齿轮齿数（从 [8, 12, 16, 20, 24] 选入，要求完美匹配轴距：12-24-16 或 16-24-12） */
  installedTeeth: [number | null, number | null, number | null];
  /** 驱动中轮转过的齿步数（按反比带动左右轮，金线每转 1 整圈归零对齐） */
  driveSteps: number;
}

export function createMk18State(): EpicyclicGearState {
  return { installedTeeth: [null, null, null], driveSteps: 12 };
}

export function isMk18MeshValid(teeth: [number | null, number | null, number | null]): boolean {
  const [l, m, r] = teeth;
  if (l === null || m === null || r === null) return false;
  // 轴距匹配规则：左中之和 === 36 且 中右之和 === 40（或对称 40/36），即中轮 24T，左右为 12T 与 16T
  return m === 24 && ((l === 12 && r === 16) || (l === 16 && r === 12));
}

export function getGearMarkerAnglesDeg(state: EpicyclicGearState): [number, number, number] {
  const [l, m, r] = state.installedTeeth;
  if (!l || !m || !r) return [0, 0, 0];
  // 初始错相：左差 12 齿，中差 0 齿，右差 0 齿 -> driveSteps 为 48 的倍数 (如 48) 时三轮金线同归 0°！
  const midDeg = (((state.driveSteps / m) * 360) % 360 + 360) % 360;
  const leftDeg = ((((-state.driveSteps) / l) * 360) % 360 + 360) % 360;
  const rightDeg = ((((-state.driveSteps) / r) * 360) % 360 + 360) % 360;
  return [Math.round(leftDeg) % 360, Math.round(midDeg) % 360, Math.round(rightDeg) % 360];
}

export function verifyMk18(state: EpicyclicGearState): boolean {
  if (!isMk18MeshValid(state.installedTeeth)) return false;
  if (state.driveSteps <= 0) return false;
  const [a, b, c] = getGearMarkerAnglesDeg(state);
  const aligned = (deg: number) => deg <= 5 || deg >= 355;
  return aligned(a) && aligned(b) && aligned(c);
}

/* -------------------------------------------------------------------------- */
/* 16. MK-19 巨型钟摆擒纵等时调谐器                                             */
/* -------------------------------------------------------------------------- */

export interface PendulumState {
  /** 摆锤游标高度 10..90（目标 58..62 对应 60 BPM） */
  bobPosition: number;
  /** 擒纵叉阻尼槽 1..5（目标 3） */
  escapementNotch: number;
}

export function createMk19State(): PendulumState {
  return { bobPosition: 25, escapementNotch: 1 };
}

export function computePendulumBpm(state: PendulumState): number {
  const bpm = 90 - state.bobPosition * 0.5 + (state.escapementNotch - 3) * 4;
  return Math.round(bpm * 10) / 10;
}

export function verifyMk19(state: PendulumState): boolean {
  const bpm = computePendulumBpm(state);
  return state.escapementNotch === 3 && bpm >= 59 && bpm <= 61;
}

/* -------------------------------------------------------------------------- */
/* 17. MK-20 四联锁泄压旁路阀组                                                 */
/* -------------------------------------------------------------------------- */

export type ValveId = 'pilot' | 'secondary' | 'check_lock' | 'main_bypass';

export const MK20_TARGET_ORDER: readonly ValveId[] = [
  'pilot',
  'secondary',
  'check_lock',
  'main_bypass',
];

export interface ValveInterlockState {
  openedOrder: ValveId[];
}

export function createMk20State(): ValveInterlockState {
  return { openedOrder: [] };
}

export function tryOpenInterlockValve(
  state: ValveInterlockState,
  valve: ValveId,
): { next: ValveInterlockState; ok: boolean } {
  if (state.openedOrder.includes(valve)) return { next: state, ok: true };
  const expected = MK20_TARGET_ORDER[state.openedOrder.length];
  if (valve === expected) {
    return { next: { openedOrder: [...state.openedOrder, valve] }, ok: true };
  }
  // 误操作触发安全泄压回弹，防止死锁
  return { next: { openedOrder: [] }, ok: false };
}

export function verifyMk20(state: ValveInterlockState): boolean {
  return (
    state.openedOrder.length === MK20_TARGET_ORDER.length &&
    MK20_TARGET_ORDER.every((v, i) => state.openedOrder[i] === v)
  );
}

/* -------------------------------------------------------------------------- */
/* 18. MK-22 水钟心脏音叉共振飞轮                                               */
/* -------------------------------------------------------------------------- */

export interface ResonanceWaveState {
  /** 音叉已插入共振槽 */
  forkInserted: boolean;
  /** 伙伴已稳住旁路拉杆与制动闸 */
  companionsSteady: boolean;
  /** 飞轮频率 20..100（目标 64） */
  frequency: number;
  /** 飞轮相位 0..360（目标 120） */
  phaseDeg: number;
}

export function createMk22State(): ResonanceWaveState {
  return { forkInserted: false, companionsSteady: false, frequency: 34, phaseDeg: 250 };
}

export function computeResonanceMatch(state: ResonanceWaveState): number {
  const freqErr = Math.abs(state.frequency - 64) / 80;
  const rawPhaseDiff = Math.abs(((state.phaseDeg - 120 + 540) % 360) - 180);
  const phaseErr = rawPhaseDiff / 180;
  const score = Math.max(0, 1 - freqErr * 0.65 - phaseErr * 0.55);
  return Math.round(score * 100);
}

export function verifyMk22(state: ResonanceWaveState): boolean {
  return state.forkInserted && state.companionsSteady && computeResonanceMatch(state) >= 95;
}

/* -------------------------------------------------------------------------- */
/* 19. MK-23 风暴双锚点三角救援索                                               */
/* -------------------------------------------------------------------------- */

export interface StormAnchorState {
  /** 3 个屋顶铁环：0=西石柱完好铁环、1=中檐锈蚀断裂环、2=东砖墩完好铁环 */
  inspected: [boolean, boolean, boolean];
  /** 已绑定的锚点索引（必须仅选完好环 0 与 2 构成稳定受力三角） */
  selectedAnchors: number[];
  /** 已成功抛绳并拉回大卫 */
  pulledSafe: boolean;
}

export function createMk23State(): StormAnchorState {
  return { inspected: [false, false, false], selectedAnchors: [], pulledSafe: false };
}

export function isStormTriangleSafe(selectedAnchors: number[]): boolean {
  return (
    selectedAnchors.length === 2 &&
    selectedAnchors.includes(0) &&
    selectedAnchors.includes(2) &&
    !selectedAnchors.includes(1)
  );
}

export function verifyMk23(state: StormAnchorState): boolean {
  return (
    state.inspected[0] &&
    state.inspected[2] &&
    isStormTriangleSafe(state.selectedAnchors) &&
    state.pulledSafe
  );
}

/* -------------------------------------------------------------------------- */
/* 统一分派器：便于 Vitest 对全部 27 个机关自动化可解性与防死锁验证               */
/* -------------------------------------------------------------------------- */

export type AnyPuzzleState =
  | OrigamiFoldState
  | PulleyRigState
  | BrassDialState
  | BeaconOpticsState
  | RatchetWinchState
  | KnotGrappleState
  | PneumaticSorterState
  | VernierLadderState
  | FilterChamberState
  | PipeGridState
  | SluiceInterlockState
  | PressureBalanceState
  | SteelyardState
  | LeverJackState
  | PrismOpticsState
  | LanternDimmerState
  | RidgeLanternsState
  | LithophoneState
  | RuneMosaicState
  | TeaAlbumState
  | EpicyclicGearState
  | PendulumState
  | ValveInterlockState
  | ResonanceWaveState
  | StormAnchorState;

export function createInitialPuzzleState(puzzleId: PuzzleId): AnyPuzzleState {
  switch (puzzleId) {
    case 'mk01': return createMk01State();
    case 'mk02': return createMk02State();
    case 'mk03': return createMk03State();
    case 'mk04': return createMk04State();
    case 'mk05': return createMk05State();
    case 'mk06': return createMk06State();
    case 'mk07': return createMk07State();
    case 'mk08': return createMk08State();
    case 'mk09': return createMk09State();
    case 'mk10': return createMk10State();
    case 'mk11': return createMk11State();
    case 'mk12': return createMk12State();
    case 'mk13': return createMk13State();
    case 'mk14': return createMk14State();
    case 'mk15': return createMk15State();
    case 'mk16': return createMk16State();
    case 'mk17': return createMk17State();
    case 'mk18': return createMk18State();
    case 'mk19': return createMk19State();
    case 'mk20': return createMk20State();
    case 'mk21': return createMk21State();
    case 'mk22': return createMk22State();
    case 'mk23': return createMk23State();
    case 'mk24': return createMk24State();
    case 'mk25': return createMk25State();
    case 'mk26': return createMk26State();
    case 'mk27': return createMk27State();
  }
}

export function getReferenceSolution(puzzleId: PuzzleId): AnyPuzzleState {
  switch (puzzleId) {
    case 'mk01': return { folds: [true, true, true, true], lightOffset: 0 } satisfies OrigamiFoldState;
    case 'mk02': return { prepDone: true, leftTension: 4, rightTension: 4, latchLocked: true } satisfies PulleyRigState;
    case 'mk03': return { rings: [...MK03_TARGET_RINGS] as [number, number, number] } satisfies BrassDialState;
    case 'mk04': return { engaged: true, lockedNotches: 3, charge: 0, partnerReady: true } satisfies RatchetWinchState;
    case 'mk05': return { knotPath: [...MK05_KNOT_TARGET], angleDeg: 45, power: 80, wind: -1, hooked: true } satisfies KnotGrappleState;
    case 'mk06': return { valves: ['R', 'L', 'R', 'L'], delivered: [true, true, true] } satisfies PneumaticSorterState;
    case 'mk07': return { mainScale: 8, vernierScale: 3, collectedStops: [true, true, true] } satisfies VernierLadderState;
    case 'mk08': return { engaged: true, lockedNotches: 4, charge: 0, partnerReady: true } satisfies RatchetWinchState;
    case 'mk09': return { depressurized: true, boltsReleased: [true, true], debrisCleared: [true, true, true] } satisfies FilterChamberState;
    case 'mk10': {
      const s = insertCopperValveMk10(createMk10State());
      const solvedCells = s.cells.map((c, idx) => {
        if (idx === 0) return { ...c, rot: 0 as const };
        if (idx === 1) return { ...c, rot: 2 as const };
        if (idx === 5) return { ...c, rot: 0 as const };
        if (idx === 6) return { ...c, rot: 0 as const };
        if (idx === 7) return { ...c, rot: 0 as const };
        if (idx === 9) return { ...c, rot: 1 as const };
        if (idx === 13) return { ...c, rot: 0 as const };
        if (idx === 14) return { ...c, rot: 0 as const };
        if (idx === 15) return { ...c, rot: 0 as const };
        return c;
      });
      return { cells: solvedCells, valveInserted: true } satisfies PipeGridState;
    }
    case 'mk11': return { valves: [4, 3, 5] } satisfies PressureBalanceState;
    case 'mk12': return { pinsPulled: [true, true, true], leverProgress: 100 } satisfies SluiceInterlockState;
    case 'mk13': return { placements: { 1: null, 2: null, 3: 1, 5: 3 }, fixedLeftTorque: 18 } satisfies SteelyardState;
    case 'mk14': return { mirrors: ['\\', '/', '/', '\\'] } satisfies PrismOpticsState;
    case 'mk15': return { scarfWrapped: true, slitWidth: 36, warmLayers: 2 } satisfies LanternDimmerState;
    case 'mk16': return { playedNotes: [...MK16_TARGET_MELODY] } satisfies LithophoneState;
    case 'mk17': return { rotations: [0, 0, 0, 0] } satisfies RuneMosaicState;
    case 'mk18': return { installedTeeth: [12, 24, 16], driveSteps: 48 } satisfies EpicyclicGearState;
    case 'mk19': return { bobPosition: 60, escapementNotch: 3 } satisfies PendulumState;
    case 'mk20': return { openedOrder: [...MK20_TARGET_ORDER] } satisfies ValveInterlockState;
    case 'mk21': return { prepDone: true, leftTension: 5, rightTension: 5, latchLocked: true } satisfies PulleyRigState;
    case 'mk22': return { forkInserted: true, companionsSteady: true, frequency: 64, phaseDeg: 120 } satisfies ResonanceWaveState;
    case 'mk23': return { inspected: [true, true, true], selectedAnchors: [0, 2], pulledSafe: true } satisfies StormAnchorState;
    case 'mk24': return { fulcrumSlot: 1, davidAssisting: true, pushForce: 65 } satisfies LeverJackState;
    case 'mk25': return { elevationDeg: 45, azimuthIndex: 2, morseSeq: [...MK25_TARGET_MORSE] } satisfies BeaconOpticsState;
    case 'mk26': return { shields: [...MK26_WIND_FROM] as [CardinalDir, CardinalDir, CardinalDir, CardinalDir], lit: [true, true, true, true] } satisfies RidgeLanternsState;
    case 'mk27': return { slots: [0, 1, 2, 3, 4, 5] } satisfies TeaAlbumState;
  }
}

export function verifyPuzzleSolution(puzzleId: PuzzleId, state: AnyPuzzleState): boolean {
  switch (puzzleId) {
    case 'mk01': return verifyMk01(state as OrigamiFoldState);
    case 'mk02': return verifyMk02(state as PulleyRigState);
    case 'mk03': return verifyMk03(state as BrassDialState);
    case 'mk04': return verifyMk04(state as RatchetWinchState);
    case 'mk05': return verifyMk05(state as KnotGrappleState);
    case 'mk06': return verifyMk06(state as PneumaticSorterState);
    case 'mk07': return verifyMk07(state as VernierLadderState);
    case 'mk08': return verifyMk08(state as RatchetWinchState);
    case 'mk09': return verifyMk09(state as FilterChamberState);
    case 'mk10': return verifyMk10(state as PipeGridState);
    case 'mk11': return verifyMk11(state as PressureBalanceState);
    case 'mk12': return verifyMk12(state as SluiceInterlockState);
    case 'mk13': return verifyMk13(state as SteelyardState);
    case 'mk14': return verifyMk14(state as PrismOpticsState);
    case 'mk15': return verifyMk15(state as LanternDimmerState);
    case 'mk16': return verifyMk16(state as LithophoneState);
    case 'mk17': return verifyMk17(state as RuneMosaicState);
    case 'mk18': return verifyMk18(state as EpicyclicGearState);
    case 'mk19': return verifyMk19(state as PendulumState);
    case 'mk20': return verifyMk20(state as ValveInterlockState);
    case 'mk21': return verifyMk21(state as PulleyRigState);
    case 'mk22': return verifyMk22(state as ResonanceWaveState);
    case 'mk23': return verifyMk23(state as StormAnchorState);
    case 'mk24': return verifyMk24(state as LeverJackState);
    case 'mk25': return verifyMk25(state as BeaconOpticsState);
    case 'mk26': return verifyMk26(state as RidgeLanternsState);
    case 'mk27': return verifyMk27(state as TeaAlbumState);
  }
}
