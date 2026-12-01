import type { NavPolygon, SurfaceMaterial, Vec2 } from '../../state/types';

const EPS = 1e-6;

export function distSq(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

export function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * 计算点 p 到线段 ab 的最近点及平方距离。
 */
export function closestPointOnSegment(p: Vec2, a: Vec2, b: Vec2): { point: Vec2; distSq: number } {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < EPS) {
    return { point: { x: a.x, y: a.y }, distSq: distSq(p, a) };
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq));
  const proj = { x: a.x + abx * t, y: a.y + aby * t };
  return { point: proj, distSq: distSq(p, proj) };
}

/**
 * 射线法判定点是否在简单多边形内部（含边上容差）。
 */
export function isPointInPolygon(point: Vec2, polygon: readonly Vec2[]): boolean {
  const n = polygon.length;
  if (n < 3) return false;

  // 先检查是否恰好落在某条边上
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const seg = closestPointOnSegment(point, polygon[j], polygon[i]);
    if (seg.distSq <= 1e-4) return true;
  }

  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi + EPS) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * 判定点是否在 NavPolygon 的合法可行走区域内（在外轮廓内且不在任何障碍镂空内）。
 */
export function isPointWalkable(point: Vec2, nav: NavPolygon): boolean {
  if (!isPointInPolygon(point, nav.points)) return false;
  if (nav.obstacles) {
    for (const obs of nav.obstacles) {
      if (obs.length >= 3 && isPointInPolygon(point, obs)) {
        // 允许紧贴障碍物边界外侧极小距离，但在严格内部视为不可走
        let onEdge = false;
        for (let i = 0, j = obs.length - 1; i < obs.length; j = i++) {
          if (closestPointOnSegment(point, obs[j], obs[i]).distSq <= 1e-4) {
            onEdge = true;
            break;
          }
        }
        if (!onEdge) return false;
      }
    }
  }
  return true;
}

function getPolygonCentroid(poly: readonly Vec2[]): Vec2 {
  if (poly.length === 0) return { x: 0, y: 0 };
  let sx = 0;
  let sy = 0;
  for (const p of poly) {
    sx += p.x;
    sy += p.y;
  }
  return { x: sx / poly.length, y: sy / poly.length };
}

function closestPointOnPolygonBoundary(point: Vec2, poly: readonly Vec2[]): Vec2 {
  let bestPoint: Vec2 = poly[0] ? { ...poly[0] } : { ...point };
  let bestDistSq = Infinity;
  const n = poly.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const res = closestPointOnSegment(point, poly[j], poly[i]);
    if (res.distSq < bestDistSq) {
      bestDistSq = res.distSq;
      bestPoint = res.point;
    }
  }
  return bestPoint;
}

/**
 * 将任意目标点投影到 NavPolygon 最近的合法可行走点上。
 */
export function projectToWalkable(point: Vec2, nav: NavPolygon): Vec2 {
  if (nav.points.length < 3) return { ...point };
  if (isPointWalkable(point, nav)) return { x: point.x, y: point.y };

  let candidate = { x: point.x, y: point.y };

  // 1. 若在外轮廓之外，投影到外轮廓最近边，并向内微偏移 1px 确保稳定在内部
  if (!isPointInPolygon(candidate, nav.points)) {
    const boundary = closestPointOnPolygonBoundary(candidate, nav.points);
    const centroid = getPolygonCentroid(nav.points);
    const dx = centroid.x - boundary.x;
    const dy = centroid.y - boundary.y;
    const len = Math.hypot(dx, dy);
    if (len > EPS) {
      const nudged = { x: boundary.x + (dx / len) * 1.5, y: boundary.y + (dy / len) * 1.5 };
      candidate = isPointInPolygon(nudged, nav.points) ? nudged : boundary;
    } else {
      candidate = boundary;
    }
  }

  // 2. 若落在某个障碍镂空内，推出至该障碍最近边外侧
  if (nav.obstacles) {
    for (const obs of nav.obstacles) {
      if (obs.length >= 3 && isPointInPolygon(candidate, obs)) {
        const boundary = closestPointOnPolygonBoundary(candidate, obs);
        const obsCenter = getPolygonCentroid(obs);
        const dx = boundary.x - obsCenter.x;
        const dy = boundary.y - obsCenter.y;
        const len = Math.hypot(dx, dy);
        if (len > EPS) {
          const nudged = { x: boundary.x + (dx / len) * 2.0, y: boundary.y + (dy / len) * 2.0 };
          candidate = isPointWalkable(nudged, nav) ? nudged : boundary;
        } else {
          candidate = boundary;
        }
      }
    }
  }

  return candidate;
}

function orientation(a: Vec2, b: Vec2, c: Vec2): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function segmentsProperlyIntersect(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const o1 = orientation(a, b, c);
  const o2 = orientation(a, b, d);
  const o3 = orientation(c, d, a);
  const o4 = orientation(c, d, b);
  return ((o1 > EPS && o2 < -EPS) || (o1 < -EPS && o2 > EPS)) &&
    ((o3 > EPS && o4 < -EPS) || (o3 < -EPS && o4 > EPS));
}

/**
 * 判断两点之间直线是否全程处于可行走区域内（无越界、无穿越障碍）。
 */
export function hasLineOfSight(a: Vec2, b: Vec2, nav: NavPolygon): boolean {
  const totalDist = distance(a, b);
  if (totalDist < 1) return isPointWalkable(a, nav) && isPointWalkable(b, nav);

  // 检查是否与外边界或障碍边严格相交
  const polygons: Vec2[][] = [nav.points, ...(nav.obstacles ?? [])];
  for (const poly of polygons) {
    const n = poly.length;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      if (segmentsProperlyIntersect(a, b, poly[j], poly[i])) {
        return false;
      }
    }
  }

  // 均匀采样检测中点与关键分段点是否在可行走区内（防止穿过凹形多边形外部）
  const steps = Math.max(4, Math.min(48, Math.ceil(totalDist / 16)));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const sample = {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
    };
    if (!isPointWalkable(sample, nav)) return false;
  }
  return true;
}

/**
 * 构建网格 + 边界拐点混合节点并通过 A* 计算 2.5D 避障最优路径，随后进行视线拉直平滑。
 */
export function findPath(
  rawStart: Vec2,
  rawGoal: Vec2,
  nav: NavPolygon,
  gridStep = 36,
): Vec2[] {
  const start = projectToWalkable(rawStart, nav);
  const goal = projectToWalkable(rawGoal, nav);

  if (distance(start, goal) < 2) {
    return [goal];
  }

  // 直线可达直接返回
  if (hasLineOfSight(start, goal, nav)) {
    return [start, goal];
  }

  // 计算外轮廓包围盒
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of nav.points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const cols = Math.max(2, Math.ceil((maxX - minX) / gridStep) + 1);
  const rows = Math.max(2, Math.ceil((maxY - minY) / gridStep) + 1);

  const walkableGrid: boolean[] = new Array(cols * rows).fill(false);
  const cellCenter = (c: number, r: number): Vec2 => ({
    x: minX + c * gridStep,
    y: minY + r * gridStep,
  });

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (isPointWalkable(cellCenter(c, r), nav)) {
        walkableGrid[r * cols + c] = true;
      }
    }
  }

  const findNearestWalkableCell = (pt: Vec2): number => {
    const baseC = Math.max(0, Math.min(cols - 1, Math.round((pt.x - minX) / gridStep)));
    const baseR = Math.max(0, Math.min(rows - 1, Math.round((pt.y - minY) / gridStep)));
    const idx0 = baseR * cols + baseC;
    if (walkableGrid[idx0] && hasLineOfSight(pt, cellCenter(baseC, baseR), nav)) {
      return idx0;
    }

    let bestVisibleIdx = -1;
    let bestVisibleD = Infinity;
    let bestFallbackIdx = -1;
    let bestFallbackD = Infinity;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        if (!walkableGrid[idx]) continue;
        const center = cellCenter(c, r);
        const d = distSq(pt, center);
        if (d < bestFallbackD) {
          bestFallbackD = d;
          bestFallbackIdx = idx;
        }
        if (d < bestVisibleD && hasLineOfSight(pt, center, nav)) {
          bestVisibleD = d;
          bestVisibleIdx = idx;
        }
      }
    }
    return bestVisibleIdx >= 0 ? bestVisibleIdx : bestFallbackIdx;
  };

  const startCell = findNearestWalkableCell(start);
  const goalCell = findNearestWalkableCell(goal);
  if (startCell < 0 || goalCell < 0) {
    return [start, goal];
  }

  // 8 方向 A* 搜索
  const totalCells = cols * rows;
  const gScore = new Float64Array(totalCells).fill(Infinity);
  const fScore = new Float64Array(totalCells).fill(Infinity);
  const cameFrom = new Int32Array(totalCells).fill(-1);
  const closed = new Uint8Array(totalCells);
  const openSet: number[] = [startCell];

  const goalC = goalCell % cols;
  const goalR = Math.floor(goalCell / cols);

  gScore[startCell] = 0;
  fScore[startCell] = Math.hypot(goalC - (startCell % cols), goalR - Math.floor(startCell / cols));

  const dirs = [
    [-1, 0, 1],
    [1, 0, 1],
    [0, -1, 1],
    [0, 1, 1],
    [-1, -1, Math.SQRT2],
    [1, -1, Math.SQRT2],
    [-1, 1, Math.SQRT2],
    [1, 1, Math.SQRT2],
  ] as const;

  let reached = false;
  while (openSet.length > 0) {
    // 选出最小 fScore
    let bestPos = 0;
    let bestF = fScore[openSet[0]];
    for (let i = 1; i < openSet.length; i++) {
      const f = fScore[openSet[i]];
      if (f < bestF) {
        bestF = f;
        bestPos = i;
      }
    }

    const current = openSet[bestPos];
    openSet.splice(bestPos, 1);

    if (current === goalCell) {
      reached = true;
      break;
    }

    if (closed[current]) continue;
    closed[current] = 1;

    const cc = current % cols;
    const cr = Math.floor(current / cols);

    for (const [dc, dr, cost] of dirs) {
      const nc = cc + dc;
      const nr = cr + dr;
      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
      const nIdx = nr * cols + nc;
      if (closed[nIdx] || !walkableGrid[nIdx]) continue;

      // 防止斜向穿角：两个正交邻格必须同时可走，且两格中心直线无遮挡
      if (dc !== 0 && dr !== 0) {
        if (!walkableGrid[cr * cols + nc] || !walkableGrid[nr * cols + cc]) continue;
      }
      if (!hasLineOfSight(cellCenter(cc, cr), cellCenter(nc, nr), nav)) continue;

      const tentativeG = gScore[current] + cost;
      if (tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = current;
        gScore[nIdx] = tentativeG;
        fScore[nIdx] = tentativeG + Math.hypot(goalC - nc, goalR - nr);
        if (!openSet.includes(nIdx)) {
          openSet.push(nIdx);
        }
      }
    }
  }

  if (!reached) {
    return [start, goal];
  }

  // 回溯路径
  const rawWaypoints: Vec2[] = [];
  let cur = goalCell;
  while (cur !== -1) {
    rawWaypoints.push(cellCenter(cur % cols, Math.floor(cur / cols)));
    cur = cameFrom[cur];
  }
  rawWaypoints.reverse();

  const fullPath: Vec2[] = [start, ...rawWaypoints, goal];
  return smoothPath(fullPath, nav);
}

/**
 * 视线拉直平滑：去除多余网格拐点，保证角色沿自然折线行走。
 */
export function smoothPath(waypoints: readonly Vec2[], nav: NavPolygon): Vec2[] {
  if (waypoints.length <= 2) return [...waypoints];
  const result: Vec2[] = [waypoints[0]];
  let anchorIdx = 0;

  while (anchorIdx < waypoints.length - 1) {
    let furthest = anchorIdx + 1;
    for (let testIdx = waypoints.length - 1; testIdx > anchorIdx + 1; testIdx--) {
      if (hasLineOfSight(waypoints[anchorIdx], waypoints[testIdx], nav)) {
        furthest = testIdx;
        break;
      }
    }
    const nextPt = waypoints[furthest];
    const lastAdded = result[result.length - 1];
    if (distance(lastAdded, nextPt) > 1) {
      result.push(nextPt);
    }
    anchorIdx = furthest;
  }

  return result;
}

/**
 * 根据 Y 坐标计算 2.5D 景深透视缩放比例（远处小、近处大）。
 */
export function getScaleAtY(y: number, nav: NavPolygon): number {
  const span = nav.yMax - nav.yMin;
  if (Math.abs(span) < EPS) return nav.scaleMax;
  const t = Math.max(0, Math.min(1, (y - nav.yMin) / span));
  return nav.scaleMin + (nav.scaleMax - nav.scaleMin) * t;
}

/**
 * 根据 Y 坐标透视比例校准行走速度（px/s），纵向纵深行走略有透视压缩感。
 */
export function getWalkSpeedAtY(
  y: number,
  nav: NavPolygon,
  baseSpeed = 245,
  direction?: Vec2,
): number {
  const scale = getScaleAtY(y, nav);
  const refScale = Math.max(0.25, nav.scaleMax);
  const depthRatio = Math.max(0.45, Math.min(1.25, scale / refScale));

  let verticalDamping = 1;
  if (direction) {
    const len = Math.hypot(direction.x, direction.y);
    if (len > EPS) {
      const verticalRatio = Math.abs(direction.y) / len;
      // 2.5D 纵深方向行走速度适度放缓（约 0.72~1.0）
      verticalDamping = 1 - verticalRatio * 0.28;
    }
  }

  return baseSpeed * depthRatio * verticalDamping;
}

/**
 * 查询某点脚下的地面材质，用于触发对应脚步拟音。
 */
export function getSurfaceAt(point: Vec2, nav: NavPolygon): SurfaceMaterial {
  if (nav.surfaceZones) {
    for (const zone of nav.surfaceZones) {
      if (zone.polygon.length >= 3 && isPointInPolygon(point, zone.polygon)) {
        return zone.surface;
      }
    }
  }
  return nav.surface;
}

/**
 * 面向对象封装，便于 StageEngine 按当前场景直接持有与查询。
 */
export class NavMesh {
  readonly polygon: NavPolygon;

  constructor(polygon: NavPolygon) {
    this.polygon = polygon;
  }

  isWalkable(point: Vec2): boolean {
    return isPointWalkable(point, this.polygon);
  }

  project(point: Vec2): Vec2 {
    return projectToWalkable(point, this.polygon);
  }

  hasLineOfSight(a: Vec2, b: Vec2): boolean {
    return hasLineOfSight(a, b, this.polygon);
  }

  findPath(start: Vec2, goal: Vec2, gridStep = 36): Vec2[] {
    return findPath(start, goal, this.polygon, gridStep);
  }

  getScaleAtY(y: number): number {
    return getScaleAtY(y, this.polygon);
  }

  getWalkSpeedAtY(y: number, baseSpeed = 245, direction?: Vec2): number {
    return getWalkSpeedAtY(y, this.polygon, baseSpeed, direction);
  }

  getSurfaceAt(point: Vec2): SurfaceMaterial {
    return getSurfaceAt(point, this.polygon);
  }
}
