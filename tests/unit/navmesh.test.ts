import { describe, expect, it } from 'vitest';
import {
  NavMesh,
  distance,
  findPath,
  getScaleAtY,
  getSurfaceAt,
  getWalkSpeedAtY,
  hasLineOfSight,
  isPointInPolygon,
  isPointWalkable,
  projectToWalkable,
} from '../../src/engine/nav/NavMesh';
import type { NavPolygon, Vec2 } from '../../src/state/types';

const SAMPLE_NAV: NavPolygon = {
  points: [
    { x: 100, y: 600 },
    { x: 1500, y: 600 },
    { x: 1500, y: 860 },
    { x: 100, y: 860 },
  ],
  obstacles: [
    [
      { x: 700, y: 660 },
      { x: 900, y: 660 },
      { x: 900, y: 780 },
      { x: 700, y: 780 },
    ],
  ],
  yMin: 600,
  yMax: 860,
  scaleMin: 0.72,
  scaleMax: 1.08,
  surface: 'stone',
  surfaceZones: [
    {
      surface: 'puddle',
      polygon: [
        { x: 200, y: 700 },
        { x: 400, y: 700 },
        { x: 400, y: 800 },
        { x: 200, y: 800 },
      ],
    },
  ],
};

const CONCAVE_U_NAV: NavPolygon = {
  // U 形凹多边形，上方凹槽不可直接横穿
  points: [
    { x: 100, y: 500 },
    { x: 400, y: 500 },
    { x: 400, y: 740 },
    { x: 900, y: 740 },
    { x: 900, y: 500 },
    { x: 1200, y: 500 },
    { x: 1200, y: 860 },
    { x: 100, y: 860 },
  ],
  yMin: 500,
  yMax: 860,
  scaleMin: 0.65,
  scaleMax: 1.05,
  surface: 'wood',
};

describe('NavMesh 几何判定、投影、A* 寻路与 2.5D 透视缩放', () => {
  it('多边形点内判定（含边界、内部、外部与凹多边形）', () => {
    expect(isPointInPolygon({ x: 300, y: 720 }, SAMPLE_NAV.points)).toBe(true);
    expect(isPointInPolygon({ x: 100, y: 600 }, SAMPLE_NAV.points)).toBe(true); // 顶点
    expect(isPointInPolygon({ x: 500, y: 600 }, SAMPLE_NAV.points)).toBe(true); // 边上
    expect(isPointInPolygon({ x: 50, y: 720 }, SAMPLE_NAV.points)).toBe(false);
    expect(isPointInPolygon({ x: 800, y: 590 }, SAMPLE_NAV.points)).toBe(false);
    expect(isPointInPolygon({ x: 650, y: 600 }, CONCAVE_U_NAV.points)).toBe(false); // U 形凹槽外部
    expect(isPointInPolygon({ x: 650, y: 800 }, CONCAVE_U_NAV.points)).toBe(true);
    expect(isPointInPolygon({ x: 0, y: 0 }, [{ x: 0, y: 0 }, { x: 10, y: 10 }])).toBe(false);
  });

  it('障碍物镂空判定与最近点投影 projectToWalkable', () => {
    // 障碍中心不可行走
    expect(isPointWalkable({ x: 800, y: 720 }, SAMPLE_NAV)).toBe(false);
    // 障碍外可行走
    expect(isPointWalkable({ x: 300, y: 720 }, SAMPLE_NAV)).toBe(true);

    // 已在可行走区内的点保持不变
    const inside: Vec2 = { x: 320, y: 740 };
    expect(projectToWalkable(inside, SAMPLE_NAV)).toEqual(inside);

    // 外轮廓之外的点投影至可行走区，且落点接近最近边
    const outsideProjected = projectToWalkable({ x: 500, y: 400 }, SAMPLE_NAV);
    expect(isPointWalkable(outsideProjected, SAMPLE_NAV)).toBe(true);
    expect(outsideProjected.y).toBeGreaterThanOrEqual(600);
    expect(outsideProjected.y).toBeLessThanOrEqual(605);

    // 障碍物内部的点被推出到障碍物外的可行走区
    const obstacleProjected = projectToWalkable({ x: 800, y: 675 }, SAMPLE_NAV);
    expect(isPointWalkable(obstacleProjected, SAMPLE_NAV)).toBe(true);
    expect(distance(obstacleProjected, { x: 800, y: 675 })).toBeLessThan(30);
  });

  it('A* 寻路在直线与绕障/凹槽场景下均输出连续且合法的可行走路径', () => {
    // 1. 直线无遮挡
    const direct = findPath({ x: 200, y: 620 }, { x: 500, y: 620 }, SAMPLE_NAV);
    expect(direct).toHaveLength(2);
    expect(hasLineOfSight(direct[0], direct[1], SAMPLE_NAV)).toBe(true);

    // 2. 绕过中间障碍物
    const aroundObstacle = findPath({ x: 550, y: 720 }, { x: 1050, y: 720 }, SAMPLE_NAV);
    expect(aroundObstacle.length).toBeGreaterThanOrEqual(3);
    expect(distance(aroundObstacle[0], { x: 550, y: 720 })).toBeLessThan(2);
    expect(distance(aroundObstacle[aroundObstacle.length - 1], { x: 1050, y: 720 })).toBeLessThan(2);
    for (let i = 0; i < aroundObstacle.length; i++) {
      expect(isPointWalkable(aroundObstacle[i], SAMPLE_NAV)).toBe(true);
      if (i > 0) {
        expect(hasLineOfSight(aroundObstacle[i - 1], aroundObstacle[i], SAMPLE_NAV)).toBe(true);
      }
    }

    // 3. 绕过 U 形凹多边形槽口
    const aroundU = findPath({ x: 220, y: 560 }, { x: 1060, y: 560 }, CONCAVE_U_NAV);
    expect(aroundU.length).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < aroundU.length; i++) {
      expect(isPointWalkable(aroundU[i], CONCAVE_U_NAV)).toBe(true);
      if (i > 0) {
        expect(hasLineOfSight(aroundU[i - 1], aroundU[i], CONCAVE_U_NAV)).toBe(true);
      }
    }
  });

  it('Y 轴透视缩放单调递增，速度与地面材质查询准确', () => {
    const ys = [500, 600, 650, 730, 800, 860, 950];
    const scales = ys.map((y) => getScaleAtY(y, SAMPLE_NAV));

    expect(scales[0]).toBeCloseTo(SAMPLE_NAV.scaleMin, 5);
    expect(scales[1]).toBeCloseTo(SAMPLE_NAV.scaleMin, 5);
    expect(scales[scales.length - 2]).toBeCloseTo(SAMPLE_NAV.scaleMax, 5);
    expect(scales[scales.length - 1]).toBeCloseTo(SAMPLE_NAV.scaleMax, 5);

    for (let i = 1; i < scales.length; i++) {
      expect(scales[i]).toBeGreaterThanOrEqual(scales[i - 1]);
    }
    // 严格在区间内单调递增
    expect(getScaleAtY(780, SAMPLE_NAV)).toBeGreaterThan(getScaleAtY(640, SAMPLE_NAV));

    // 行走速度：近处快于远处，纯水平快于纯纵向
    expect(getWalkSpeedAtY(850, SAMPLE_NAV)).toBeGreaterThan(getWalkSpeedAtY(610, SAMPLE_NAV));
    expect(getWalkSpeedAtY(750, SAMPLE_NAV, 245, { x: 1, y: 0 })).toBeGreaterThan(
      getWalkSpeedAtY(750, SAMPLE_NAV, 245, { x: 0, y: 1 }),
    );

    // 材质区判定与面向对象封装
    const mesh = new NavMesh(SAMPLE_NAV);
    expect(getSurfaceAt({ x: 300, y: 750 }, SAMPLE_NAV)).toBe('puddle');
    expect(mesh.getSurfaceAt({ x: 500, y: 750 })).toBe('stone');
    expect(mesh.getScaleAtY(730)).toBeCloseTo(
      (SAMPLE_NAV.scaleMin + SAMPLE_NAV.scaleMax) / 2,
      5,
    );
  });
});
