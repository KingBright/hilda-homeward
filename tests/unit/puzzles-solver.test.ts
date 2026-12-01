import { describe, expect, it } from 'vitest';
import {
  MK03_TARGET_RINGS,
  MK05_KNOT_TARGET,
  MK07_TARGETS,
  MK16_TARGET_MELODY,
  MK20_TARGET_ORDER,
  MK25_TARGET_MORSE,
  MK26_WIND_FROM,
  PUZZLE_DEFS,
  analyzeMk10Flow,
  appendLithophoneNote,
  computeGrappleLanding,
  computeLanternLux,
  computeLeverLiftTorque,
  computeMercuryPressures,
  computePendulumBpm,
  computeResonanceMatch,
  computeSteelyardTorque,
  createInitialPuzzleState,
  createMk01State,
  createMk03State,
  createMk04State,
  createMk06State,
  createMk07State,
  createMk10State,
  createMk11State,
  createMk14State,
  createMk16State,
  createMk18State,
  createMk20State,
  getGearMarkerAnglesDeg,
  getReferenceSolution,
  insertCopperValveMk10,
  isMk18MeshValid,
  isStormTriangleSafe,
  lockRatchetNotch,
  lockVernierBrake,
  rotateBrassRing,
  rotatePipeCell,
  toggleOrigamiFold,
  traceMk14Beam,
  tracePneumaticSlot,
  tryOpenInterlockValve,
  verifyPuzzleSolution,
  type AnyPuzzleState,
} from '../../src/puzzles/solvers';
import { PUZZLE_IDS, type PuzzleId } from '../../src/state/types';

/** 构造每个机关的非法/空态/干扰态，验证绝不会误判为已解 */
function createInvalidStates(id: PuzzleId): AnyPuzzleState[] {
  switch (id) {
    case 'mk01':
      return [
        { folds: [true, true, true, false], lightOffset: 0 },
        { folds: [true, true, true, true], lightOffset: 1 },
      ];
    case 'mk02':
      return [
        { prepDone: false, leftTension: 4, rightTension: 4, latchLocked: true },
        { prepDone: true, leftTension: 4, rightTension: 3, latchLocked: true },
        { prepDone: true, leftTension: 4, rightTension: 4, latchLocked: false },
      ];
    case 'mk03':
      return [
        { rings: [0, 3, 4] },
        { rings: [7, 7, 7] },
      ];
    case 'mk04':
      return [
        { engaged: false, lockedNotches: 3, charge: 80, partnerReady: true },
        { engaged: true, lockedNotches: 2, charge: 90, partnerReady: true },
      ];
    case 'mk05':
      return [
        { knotPath: [1, 2, 3], angleDeg: 45, power: 80, wind: -1, hooked: true },
        { knotPath: [...MK05_KNOT_TARGET], angleDeg: 45, power: 80, wind: -1, hooked: false },
        { knotPath: [...MK05_KNOT_TARGET], angleDeg: 20, power: 20, wind: -1, hooked: true },
      ];
    case 'mk06':
      return [
        { valves: ['L', 'L', 'L', 'L'], delivered: [true, true, false] },
      ];
    case 'mk07':
      return [
        { mainScale: 2, vernierScale: 4, collectedStops: [true, false, true] },
      ];
    case 'mk08':
      return [
        { engaged: true, lockedNotches: 3, charge: 0, partnerReady: true },
        { engaged: false, lockedNotches: 4, charge: 0, partnerReady: true },
      ];
    case 'mk09':
      return [
        { depressurized: false, boltsReleased: [true, true], debrisCleared: [true, true, true] },
        { depressurized: true, boltsReleased: [true, false], debrisCleared: [true, true, true] },
      ];
    case 'mk10': {
      const ref = getReferenceSolution('mk10');
      if ('cells' in ref) {
        return [
          { ...ref, valveInserted: false },
          rotatePipeCell(ref, 0),
        ];
      }
      return [];
    }
    case 'mk11':
      return [
        { valves: [0, 0, 0] },
        { valves: [6, 6, 6] },
      ];
    case 'mk12':
      return [
        { pinsPulled: [true, true, false], leverProgress: 100 },
        { pinsPulled: [true, true, true], leverProgress: 60 },
      ];
    case 'mk13':
      return [
        { placements: { 1: null, 2: null, 3: null, 5: null }, fixedLeftTorque: 18 },
        { placements: { 1: 1, 2: 2, 3: null, 5: null }, fixedLeftTorque: 18 },
      ];
    case 'mk14':
      return [
        { mirrors: ['/', '/', '/', '/'] },
        { mirrors: ['\\', '\\', '\\', '\\'] },
      ];
    case 'mk15':
      return [
        { scarfWrapped: false, slitWidth: 36, warmLayers: 2 },
        { scarfWrapped: true, slitWidth: 36, warmLayers: 1 },
        { scarfWrapped: true, slitWidth: 90, warmLayers: 2 },
      ];
    case 'mk16':
      return [
        { playedNotes: [] },
        { playedNotes: [0, 1, 2, 3, 4, 0] },
      ];
    case 'mk17':
      return [
        { rotations: [0, 0, 0, 1] },
        { rotations: [2, 2, 2, 2] },
      ];
    case 'mk18':
      return [
        { installedTeeth: [8, 24, 16], driveSteps: 48 },
        { installedTeeth: [12, 24, 16], driveSteps: 0 },
        { installedTeeth: [12, 24, 16], driveSteps: 10 },
      ];
    case 'mk19':
      return [
        { bobPosition: 60, escapementNotch: 2 },
        { bobPosition: 20, escapementNotch: 3 },
      ];
    case 'mk20':
      return [
        { openedOrder: [] },
        { openedOrder: ['pilot', 'check_lock', 'secondary', 'main_bypass'] },
      ];
    case 'mk21':
      return [
        { prepDone: false, leftTension: 5, rightTension: 5, latchLocked: true },
        { prepDone: true, leftTension: 4, rightTension: 5, latchLocked: true },
      ];
    case 'mk22':
      return [
        { forkInserted: false, companionsSteady: true, frequency: 64, phaseDeg: 120 },
        { forkInserted: true, companionsSteady: false, frequency: 64, phaseDeg: 120 },
        { forkInserted: true, companionsSteady: true, frequency: 30, phaseDeg: 0 },
      ];
    case 'mk23':
      return [
        { inspected: [false, true, true], selectedAnchors: [0, 2], pulledSafe: true },
        { inspected: [true, true, true], selectedAnchors: [0, 1], pulledSafe: true },
        { inspected: [true, true, true], selectedAnchors: [0, 2], pulledSafe: false },
      ];
    case 'mk24':
      return [
        { fulcrumSlot: 4, davidAssisting: true, pushForce: 100 },
        { fulcrumSlot: 1, davidAssisting: false, pushForce: 100 },
        { fulcrumSlot: 1, davidAssisting: true, pushForce: 10 },
      ];
    case 'mk25':
      return [
        { elevationDeg: 20, azimuthIndex: 2, morseSeq: [...MK25_TARGET_MORSE] },
        { elevationDeg: 45, azimuthIndex: 1, morseSeq: [...MK25_TARGET_MORSE] },
        { elevationDeg: 45, azimuthIndex: 2, morseSeq: ['dot', 'dash'] },
      ];
    case 'mk26':
      return [
        { shields: [...MK26_WIND_FROM] as ['W', 'N', 'E', 'N'], lit: [true, true, true, false] },
        { shields: ['N', 'N', 'E', 'N'], lit: [true, true, true, true] },
      ];
    case 'mk27':
      return [
        { slots: [null, null, null, null, null, null] },
        { slots: [0, 1, 2, 3, 5, 4] },
      ];
  }
}

describe('全部 27 个微缩机关 (mk01..mk27) 可解性与验证器单测', () => {
  it('PUZZLE_DEFS 覆盖全部 27 个机关 ID', () => {
    expect(PUZZLE_IDS).toHaveLength(27);
    for (const id of PUZZLE_IDS) {
      const def = PUZZLE_DEFS[id];
      expect(def, `缺少机关定义 ${id}`).toBeDefined();
      expect(def.id).toBe(id);
      expect(def.code).toMatch(/^MK-\d{2}$/);
    }
  });

  for (const id of PUZZLE_IDS) {
    describe(`机关 ${id} (${PUZZLE_DEFS[id].code})`, () => {
      it('初始状态未解', () => {
        const initial = createInitialPuzzleState(id);
        expect(verifyPuzzleSolution(id, initial)).toBe(false);
      });

      it('非法态/残缺态不误判通过', () => {
        const invalids = createInvalidStates(id);
        expect(invalids.length).toBeGreaterThan(0);
        for (const bad of invalids) {
          expect(verifyPuzzleSolution(id, bad)).toBe(false);
        }
      });

      it('参考解 100% 通过 verifyPuzzleSolution', () => {
        const solution = getReferenceSolution(id);
        expect(verifyPuzzleSolution(id, solution)).toBe(true);
      });
    });
  }
});

describe('核心机关物理与状态转换细节校验', () => {
  it('MK-01 顺序翻折防跳步且可无死锁回撤', () => {
    let s = createMk01State();
    s = toggleOrigamiFold(s, 2); // 跳步无效
    expect(s.folds).toEqual([false, false, false, false]);
    s = toggleOrigamiFold(s, 0);
    s = toggleOrigamiFold(s, 1);
    expect(s.folds).toEqual([true, true, false, false]);
    s = toggleOrigamiFold(s, 0); // 回撤清空后续
    expect(s.folds).toEqual([false, false, false, false]);
  });

  it('MK-03 旋转刻度环循环取模正确', () => {
    let s = createMk03State();
    s = rotateBrassRing(s, 0, -4);
    s = rotateBrassRing(s, 1, 4);
    s = rotateBrassRing(s, 2, 3);
    expect(s.rings).toEqual([...MK03_TARGET_RINGS]);
    expect(verifyPuzzleSolution('mk03', s)).toBe(true);
  });

  it('MK-04 棘轮蓄力仅在绿区 [68,96] 卡紧', () => {
    const base = { ...createMk04State(), engaged: true, charge: 50 };
    expect(lockRatchetNotch(base, 3, false).hit).toBe(false);
    const hit = lockRatchetNotch({ ...base, charge: 82 }, 3, false);
    expect(hit.hit).toBe(true);
    expect(hit.next.lockedNotches).toBe(1);
  });

  it('MK-05/MK-06/MK-07 物理与路由函数准确', () => {
    const landing = computeGrappleLanding(45, 80, -1);
    expect(landing).toBeGreaterThanOrEqual(72);
    expect(landing).toBeLessThanOrEqual(86);

    const s06 = createMk06State();
    expect(tracePneumaticSlot(s06.valves)).toBe(1);
    expect(tracePneumaticSlot(['L', 'R', 'L', 'L'])).toBe(2);
    expect(tracePneumaticSlot(['R', 'L', 'R', 'L'])).toBe(3);

    let s07 = createMk07State();
    for (const target of MK07_TARGETS) {
      s07 = { ...s07, mainScale: Math.floor(target / 10), vernierScale: target % 10 };
      const res = lockVernierBrake(s07);
      expect(res.matchedIndex).toBeGreaterThanOrEqual(0);
      s07 = res.next;
    }
    expect(verifyPuzzleSolution('mk07', s07)).toBe(true);
  });

  it('MK-10 4x4 管网在未补阀芯时无法无漏通关，补入后参考解零漏点双出口连通', () => {
    const initFlow = analyzeMk10Flow(createMk10State());
    expect(initFlow.solved).toBe(false);

    const withValve = insertCopperValveMk10(createMk10State());
    expect(withValve.valveInserted).toBe(true);
    expect(withValve.cells[9].kind).toBe('straight');

    const ref = getReferenceSolution('mk10');
    if ('cells' in ref) {
      const flow = analyzeMk10Flow(ref);
      expect(flow.reachedOutletA).toBe(true);
      expect(flow.reachedOutletB).toBe(true);
      expect(flow.leakCells.size).toBe(0);
      expect(flow.solved).toBe(true);
    }
  });

  it('MK-11/13/14/15/16/18/19/20/22/23/24 辅助计算函数符合设计目标', () => {
    expect(computeMercuryPressures(createMk11State().valves)).not.toEqual([70, 70, 70]);
    expect(computeMercuryPressures([4, 3, 5])).toEqual([70, 70, 70]);

    expect(
      computeSteelyardTorque({ placements: { 1: null, 2: null, 3: 1, 5: 3 }, fixedLeftTorque: 18 })
        .netTorque,
    ).toBe(0);

    expect(traceMk14Beam(createMk14State()).hitTarget).toBe(false);
    expect(traceMk14Beam({ mirrors: ['\\', '/', '/', '\\'] }).hitTarget).toBe(true);

    expect(computeLanternLux({ scarfWrapped: false, slitWidth: 30, warmLayers: 2 })).toBe(100);
    expect(computeLanternLux({ scarfWrapped: true, slitWidth: 36, warmLayers: 2 })).toBeGreaterThanOrEqual(22);

    let s16 = createMk16State();
    for (const n of MK16_TARGET_MELODY) {
      s16 = appendLithophoneNote(s16, n);
    }
    expect(verifyPuzzleSolution('mk16', s16)).toBe(true);

    expect(isMk18MeshValid(createMk18State().installedTeeth)).toBe(false);
    expect(isMk18MeshValid([12, 24, 16])).toBe(true);
    expect(getGearMarkerAnglesDeg({ installedTeeth: [12, 24, 16], driveSteps: 48 })).toEqual([0, 0, 0]);

    expect(computePendulumBpm({ bobPosition: 60, escapementNotch: 3 })).toBe(60);

    let s20 = createMk20State();
    expect(tryOpenInterlockValve(s20, 'main_bypass').ok).toBe(false);
    for (const v of MK20_TARGET_ORDER) {
      const res = tryOpenInterlockValve(s20, v);
      expect(res.ok).toBe(true);
      s20 = res.next;
    }
    expect(verifyPuzzleSolution('mk20', s20)).toBe(true);

    expect(computeResonanceMatch({ forkInserted: true, companionsSteady: true, frequency: 64, phaseDeg: 120 })).toBe(100);
    expect(isStormTriangleSafe([0, 2])).toBe(true);
    expect(isStormTriangleSafe([0, 1])).toBe(false);
    expect(computeLeverLiftTorque({ fulcrumSlot: 1, davidAssisting: true, pushForce: 65 })).toBeGreaterThanOrEqual(260);
  });
});
