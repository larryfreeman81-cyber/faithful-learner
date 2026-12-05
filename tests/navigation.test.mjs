import test from 'node:test';
import assert from 'node:assert/strict';
import { findPath } from '../game/navigation.js';
import { createWorld } from '../game/world.js';

const bounds = { minX: -30, maxX: 30, minZ: -30, maxZ: 30 };
function assertSafeRoute(start, route, walls, area, radius = .8) {
  let from = start;
  for (const to of route) {
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / .1));
    for (let i = 0; i <= steps; i++) {
      const x = from.x + (to.x - from.x) * i / steps, z = from.z + (to.z - from.z) * i / steps;
      assert.ok(x >= area.minX + radius - 1e-6 && x <= area.maxX - radius + 1e-6);
      assert.ok(z >= area.minZ + radius - 1e-6 && z <= area.maxZ - radius + 1e-6);
      for (const wall of walls) {
        const minX = (wall.minX ?? wall.x - wall.w / 2) - radius, maxX = (wall.maxX ?? wall.x + wall.w / 2) + radius;
        const minZ = (wall.minZ ?? wall.z - wall.d / 2) - radius, maxZ = (wall.maxZ ?? wall.z + wall.d / 2) + radius;
        assert.equal(x > minX + 1e-6 && x < maxX - 1e-6 && z > minZ + 1e-6 && z < maxZ - 1e-6, false, `unsafe route point ${x},${z}`);
      }
    }
    from = to;
  }
}

test('clear ground produces one direct waypoint and preserves an exact off-grid target', () => {
  const target = { x: 17.37, z: -12.23 };
  assert.deepEqual(findPath({ x: 0, z: 0 }, target, [], bounds), [target]);
  // The direct fast path still works when a huge empty world would exceed the search budget.
  assert.deepEqual(findPath({ x: 0, z: 0 }, target, [], { minX:-10000,maxX:10000,minZ:-10000,maxZ:10000 }), [target]);
});

test('walking routes go around walls with full radius clearance and shortcut empty space', () => {
  const walls = [{ x: 0, z: 0, w: 4, d: 16 }], start = { x: -12, z: 0 }, target = { x: 12.2, z: 0 };
  const route = findPath(start, target, walls, bounds);
  assert.ok(route.length >= 3 && route.length <= 5);
  assert.deepEqual(route.at(-1), target);
  assert.ok(route.some(p => Math.abs(p.z) >= 8.8));
  assertSafeRoute(start, route, walls, bounds);
});

test('a solid wall across the world is unreachable, rather than crossed or teleported', () => {
  const walls = [{ minX: -1, maxX: 1, minZ: -30, maxZ: 30 }];
  assert.deepEqual(findPath({ x: -10, z: 0 }, { x: 10, z: 0 }, walls, bounds), []);
});

test('deeply blocked targets are rejected; nearby wall edges snap by no more than two units', () => {
  const walls = [{ x: 0, z: 0, w: 12, d: 12 }];
  assert.deepEqual(findPath({ x: 15, z: 0 }, { x: 0, z: 0 }, walls, bounds), []);
  const requested = { x: 6.2, z: 0 }, start = { x: 15, z: 0 };
  const route = findPath(start, requested, walls, bounds);
  assert.ok(route.length);
  assert.ok(Math.hypot(route.at(-1).x - requested.x, route.at(-1).z - requested.z) <= 2);
  assertSafeRoute(start, route, walls, bounds);
  assert.deepEqual(findPath(start, { x: 100, z: 0 }, walls, bounds), []);
});

test('diagonal turns do not cut building corners or narrow gaps', () => {
  const walls = [{ x: 0, z: -6, w: 8, d: 9 }, { x: 9, z: 5, w: 8, d: 9 }];
  const start = { x: -15, z: -15 }, target = { x: 20, z: 20 };
  const route = findPath(start, target, walls, bounds);
  assert.ok(route.length);
  assertSafeRoute(start, route, walls, bounds);
});

test('invalid positions and starts inside walls fail safely', () => {
  assert.deepEqual(findPath({ x: NaN, z: 0 }, { x: 1, z: 1 }, [], bounds), []);
  assert.deepEqual(findPath({ x: 0, z: 0 }, { x: 1, z: 1 }, [], null), []);
  assert.deepEqual(findPath({ x: 0, z: 0 }, { x: 10, z: 10 }, [{ x:0,z:0,w:5,d:5 }], bounds), []);
  assert.deepEqual(findPath({ x: 1, z: 2 }, { x: 1, z: 2 }, [], bounds), []);
});

test('actual city paths reach the school entrance and route around its building', () => {
  const world = createWorld();
  const school = world.landmarks.find(p => p.id === 'academy');
  const target = { x: school.x, z: school.z + 2 };
  for (const start of [world.spawns.city, { x: 70, z: -70 }]) {
    const route = findPath(start, target, world.colliders.city, world.bounds.city);
    assert.ok(route.length, `no route from ${JSON.stringify(start)}`);
    assert.deepEqual(route.at(-1), target);
    assertSafeRoute(start, route, world.colliders.city, world.bounds.city);
  }
  world.dispose();
});
