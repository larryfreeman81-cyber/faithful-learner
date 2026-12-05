/** Radius-aware, bounded walking paths. No scene or browser dependencies. */
const GRID = 2;
const MAX_NODES = 80000;
const MAX_EXPANSIONS = 50000;
const EPSILON = 1e-7;
const finite = value => typeof value === 'number' && Number.isFinite(value);
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));

function box(value) {
  if (!value || typeof value !== 'object') return null;
  if ([value.minX, value.maxX, value.minZ, value.maxZ].every(finite)) {
    return { minX: Math.min(value.minX, value.maxX), maxX: Math.max(value.minX, value.maxX),
      minZ: Math.min(value.minZ, value.maxZ), maxZ: Math.max(value.minZ, value.maxZ) };
  }
  if ([value.x, value.z, value.w, value.d].every(finite) && value.w >= 0 && value.d >= 0) {
    return { minX: value.x - value.w / 2, maxX: value.x + value.w / 2,
      minZ: value.z - value.d / 2, maxZ: value.z + value.d / 2 };
  }
  return null;
}

class MinHeap {
  constructor() { this.items = []; }
  push(item) {
    const heap = this.items;
    let index = heap.length;
    heap.push(item);
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (heap[parent].f <= item.f) break;
      heap[index] = heap[parent]; index = parent;
    }
    heap[index] = item;
  }
  pop() {
    const heap = this.items, first = heap[0], last = heap.pop();
    if (!heap.length) return first;
    let index = 0;
    while (true) {
      const left = index * 2 + 1, right = left + 1;
      if (left >= heap.length) break;
      const child = right < heap.length && heap[right].f < heap[left].f ? right : left;
      if (heap[child].f >= last.f) break;
      heap[index] = heap[child]; index = child;
    }
    heap[index] = last;
    return first;
  }
}

/**
 * Returns waypoints excluding start. A safe target remains exact, including
 * off-grid coordinates. A slightly blocked/out-of-bounds target may move to the
 * nearest safe point within two units; a deeply blocked target is rejected.
 * [] means no safe route was found within the bounded search budget.
 *
 * Boxes accept either {x,z,w,d} or {minX,maxX,minZ,maxZ}. Paths account for the
 * player's full radius and cannot cut through a corner between grid nodes.
 */
export function findPath(start, requestedTarget, colliders, bounds, radius = 0.8) {
  if (!start || !requestedTarget || ![start.x, start.z, requestedTarget.x, requestedTarget.z].every(finite)) return [];
  const outer = box(bounds);
  if (!outer) return [];
  radius = finite(radius) ? clamp(radius, 0, 10) : 0.8;
  const area = { minX: outer.minX + radius, maxX: outer.maxX - radius,
    minZ: outer.minZ + radius, maxZ: outer.maxZ - radius };
  if (area.minX > area.maxX || area.minZ > area.maxZ) return [];
  const obstacles = (Array.isArray(colliders) ? colliders : []).map(box).filter(Boolean).map(b => ({
    minX: b.minX - radius, maxX: b.maxX + radius,
    minZ: b.minZ - radius, maxZ: b.maxZ + radius,
  }));
  const inside = (p, b) => p.x > b.minX + EPSILON && p.x < b.maxX - EPSILON && p.z > b.minZ + EPSILON && p.z < b.maxZ - EPSILON;
  function safe(p) {
    return p.x >= area.minX - EPSILON && p.x <= area.maxX + EPSILON && p.z >= area.minZ - EPSILON && p.z <= area.maxZ + EPSILON && !obstacles.some(b => inside(p, b));
  }
  // Slab intersection with the open interior of an expanded rectangle allows
  // walking along a wall boundary but never through the wall or its corners.
  function clear(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z;
    for (const wall of obstacles) {
      if (Math.max(a.x, b.x) <= wall.minX + EPSILON || Math.min(a.x, b.x) >= wall.maxX - EPSILON || Math.max(a.z, b.z) <= wall.minZ + EPSILON || Math.min(a.z, b.z) >= wall.maxZ - EPSILON) continue;
      let enter = 0, leave = 1;
      for (const [origin, delta, low, high] of [[a.x, dx, wall.minX + EPSILON, wall.maxX - EPSILON], [a.z, dz, wall.minZ + EPSILON, wall.maxZ - EPSILON]]) {
        if (Math.abs(delta) < EPSILON) {
          if (origin <= low || origin >= high) { enter = 2; break; }
        } else {
          const t1 = (low - origin) / delta, t2 = (high - origin) / delta;
          enter = Math.max(enter, Math.min(t1, t2)); leave = Math.min(leave, Math.max(t1, t2));
        }
      }
      if (enter <= leave && leave >= 0 && enter <= 1) return false;
    }
    return true;
  }
  if (!safe(start)) return [];
  let target = { x: requestedTarget.x, z: requestedTarget.z };
  if (!safe(target)) {
    const xs = new Set([clamp(target.x, area.minX, area.maxX)]);
    const zs = new Set([clamp(target.z, area.minZ, area.maxZ)]);
    for (const wall of obstacles) {
      for (const x of [wall.minX, wall.maxX]) if (Math.abs(x - target.x) <= GRID + EPSILON) xs.add(clamp(x, area.minX, area.maxX));
      for (const z of [wall.minZ, wall.maxZ]) if (Math.abs(z - target.z) <= GRID + EPSILON) zs.add(clamp(z, area.minZ, area.maxZ));
    }
    let closest = null, best = GRID + EPSILON;
    for (const x of xs) for (const z of zs) {
      const candidate = { x, z }, delta = distance(candidate, target);
      if (delta <= best && safe(candidate)) { closest = candidate; best = delta; }
    }
    if (!closest) return [];
    target = closest;
  }
  if (distance(start, target) <= EPSILON) return [];
  if (clear(start, target)) return [target];

  const columns = Math.floor((area.maxX - area.minX) / GRID) + 1;
  const rows = Math.floor((area.maxZ - area.minZ) / GRID) + 1;
  const count = columns * rows;
  if (count > MAX_NODES || count < 1) return [];
  const point = index => ({ x: area.minX + index % columns * GRID, z: area.minZ + Math.floor(index / columns) * GRID });
  const availability = new Int8Array(count);
  function nodeSafe(index) {
    if (!availability[index]) availability[index] = safe(point(index)) ? 1 : -1;
    return availability[index] === 1;
  }
  function connections(p) {
    const baseX = Math.floor((p.x - area.minX) / GRID), baseZ = Math.floor((p.z - area.minZ) / GRID);
    const result = [];
    for (let z = baseZ - 1; z <= baseZ + 2; z++) for (let x = baseX - 1; x <= baseX + 2; x++) {
      if (x < 0 || x >= columns || z < 0 || z >= rows) continue;
      const index = z * columns + x, candidate = point(index);
      if (nodeSafe(index) && clear(p, candidate)) result.push(index);
    }
    return result;
  }
  const seeds = connections(start), goals = new Set(connections(target));
  if (!seeds.length || !goals.size) return [];
  const costs = new Float64Array(count); costs.fill(Infinity);
  const parents = new Int32Array(count); parents.fill(-1);
  const closed = new Uint8Array(count), queue = new MinHeap();
  for (const index of seeds) {
    const p = point(index), g = distance(start, p);
    costs[index] = g; queue.push({ index, g, f: g + distance(p, target) });
  }
  let found = -1, expanded = 0;
  while (queue.items.length && expanded < MAX_EXPANSIONS) {
    const current = queue.pop(), index = current.index;
    if (closed[index] || current.g > costs[index] + EPSILON) continue;
    closed[index] = 1; expanded++;
    if (goals.has(index)) { found = index; break; }
    const p = point(index), gridX = index % columns, gridZ = Math.floor(index / columns);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue;
      const x = gridX + dx, z = gridZ + dz;
      if (x < 0 || x >= columns || z < 0 || z >= rows) continue;
      const next = z * columns + x;
      if (closed[next] || !nodeSafe(next)) continue;
      const q = point(next), g = costs[index] + GRID * (dx && dz ? Math.SQRT2 : 1);
      if (g >= costs[next] - EPSILON || !clear(p, q)) continue;
      costs[next] = g; parents[next] = index;
      queue.push({ index: next, g, f: g + distance(q, target) });
    }
  }
  if (found < 0) return [];
  const route = [target];
  for (let index = found; index !== -1; index = parents[index]) route.push(point(index));
  route.reverse();
  // Keep only visible turns so a child follows a smooth, readable route.
  const result = [];
  let anchor = start, next = 0;
  while (next < route.length) {
    let furthest = route.length - 1;
    while (furthest > next && !clear(anchor, route[furthest])) furthest--;
    if (distance(anchor, route[furthest]) > EPSILON) result.push(route[furthest]);
    anchor = route[furthest]; next = furthest + 1;
  }
  return result;
}
