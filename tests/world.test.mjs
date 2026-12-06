import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from '../game/vendor/three.module.min.js';
import { createWorld } from '../game/world.js';
import { createChild, createTeacher, createAxel } from '../game/characters.js';
import { moveWithCollisions, stepJump } from '../game/core.js';
import { findPath } from '../game/navigation.js';

const world = createWorld();
const modes = ['city', 'hallway', 'classroom', 'recess', 'museum', 'cityhall', 'cafe', 'clinic', 'police', 'fire', 'zoo', 'home'];
const PLAYER_RADIUS = 0.75;
const PICKUP_CENTER = 0.9;
const PICKUP_VERTICAL_TOLERANCE = 0.65;
after(() => world.dispose());

function openPoint(point, mode) {
  const bounds = world.bounds[mode];
  return point.x >= bounds.minX + PLAYER_RADIUS && point.x <= bounds.maxX - PLAYER_RADIUS
    && point.z >= bounds.minZ + PLAYER_RADIUS && point.z <= bounds.maxZ - PLAYER_RADIUS
    && world.colliders[mode].every(box => Math.abs(point.x - box.x) >= box.w / 2 + PLAYER_RADIUS - 1e-8
      || Math.abs(point.z - box.z) >= box.d / 2 + PLAYER_RADIUS - 1e-8);
}

// A one-unit four-neighbour flood fill checks the whole connected walking area.
// Reconstructed routes are then checked with the real swept movement helper;
// passing a coarse grid alone must not permit walking through a thin wall.
function navigation(mode) {
  const bounds = world.bounds[mode];
  const minX = Math.ceil(bounds.minX + PLAYER_RADIUS);
  const maxX = Math.floor(bounds.maxX - PLAYER_RADIUS);
  const minZ = Math.ceil(bounds.minZ + PLAYER_RADIUS);
  const maxZ = Math.floor(bounds.maxZ - PLAYER_RADIUS);
  const width = maxX - minX + 1;
  const height = maxZ - minZ + 1;
  const size = width * height;
  const open = new Uint8Array(size);
  const previous = new Int32Array(size).fill(-1);
  const queue = new Int32Array(size);
  const point = index => ({ x: minX + index % width, z: minZ + Math.floor(index / width) });
  const index = point => (Math.round(point.z) - minZ) * width + Math.round(point.x) - minX;
  for (let i = 0; i < size; i++) open[i] = openPoint(point(i), mode) ? 1 : 0;
  const first = index(world.spawns[mode]);
  assert.ok(open[first], `${mode} spawn must lie on the open navigation grid`);
  previous[first] = first;
  queue[0] = first;
  let head = 0, tail = 1;
  while (head < tail) {
    const current = queue[head++];
    const x = current % width, z = Math.floor(current / width);
    const neighbours = [];
    if (x > 0) neighbours.push(current - 1);
    if (x + 1 < width) neighbours.push(current + 1);
    if (z > 0) neighbours.push(current - width);
    if (z + 1 < height) neighbours.push(current + width);
    for (const next of neighbours) {
      if (open[next] && previous[next] === -1) {
        previous[next] = current;
        queue[tail++] = next;
      }
    }
  }
  return {
    visited: tail,
    routeTo(target) {
      const last = index(target);
      assert.ok(last >= 0 && last < size && previous[last] !== -1,
        `${mode}: ${target.id || target.label || JSON.stringify(target)} is unreachable from the spawn`);
      const route = [];
      for (let current = last; current !== first; current = previous[current]) route.push(point(current));
      route.reverse();
      let actual = { ...world.spawns[mode] };
      for (const next of route) {
        const moved = moveWithCollisions(actual, next.x - actual.x, next.z - actual.z,
          world.colliders[mode], bounds, PLAYER_RADIUS);
        assert.ok(Math.hypot(moved.x - next.x, moved.z - next.z) < 1e-6,
          `${mode}: collision blocks a route to ${target.id || target.label} near ${JSON.stringify(next)}`);
        actual = moved;
      }
      return actual;
    },
  };
}

const routes = Object.fromEntries(modes.map(mode => [mode, navigation(mode)]));

test('all city, school, and venue scenes have finite bounds, safe spawns, and only city starts visible', () => {
  assert.deepEqual(Object.keys(world.scenes).sort(), [...modes].sort());
  assert.equal(new Set(Object.values(world.scenes)).size, modes.length);
  for (const mode of modes) {
    const bounds = world.bounds[mode];
    assert.ok(Object.values(bounds).every(Number.isFinite), `${mode} has invalid bounds`);
    assert.ok(bounds.maxX - bounds.minX > 10 && bounds.maxZ - bounds.minZ > 10);
    assert.ok(openPoint(world.spawns[mode], mode), `${mode} spawn overlaps a wall or boundary`);
    assert.equal(world.scenes[mode].visible, mode === 'city');
    assert.ok(routes[mode].visited > 100, `${mode} spawn is trapped in a tiny area`);
  }
});

for (const mode of modes) {
  test(`${mode}: every advertised interaction has a collision-free walking route`, () => {
    const interactions = world.interactables.filter(item => item.mode === mode);
    assert.ok(interactions.length > 0);
    for (const item of interactions) {
      assert.ok(openPoint(item, mode), `${item.id} is inside an obstacle`);
      routes[mode].routeTo(item);
    }
  });
}

test('every map destination is a safe and reachable fast-travel arrival', () => {
  assert.ok(world.landmarks.length >= 5);
  for (const landmark of world.landmarks) {
    assert.ok(openPoint(landmark, 'city'), `${landmark.label} arrival overlaps a wall`);
    routes.city.routeTo(landmark);
  }
});

test('all eight recess rings are reachable; elevated rings can be collected by jumping', () => {
  assert.equal(world.rings.length, 8);
  assert.equal(new Set(world.rings.map(ring => ring.id)).size, 8);
  const heights = [];
  let jump = { height: 0, velocity: 0, grounded: true };
  for (let frame = 0; frame < 140; frame++) {
    jump = stepJump(jump, 1 / 120, frame === 0);
    heights.push(jump.height + PICKUP_CENTER);
  }
  const highestPickup = Math.max(...heights);
  let requiresJump = 0;
  for (const ring of world.rings) {
    assert.ok(openPoint(ring, 'recess'), `${ring.id} is inside an obstacle`);
    routes.recess.routeTo(ring);
    // Check the highest bob position, not only its base coordinate.
    assert.ok(ring.y + 0.09 - highestPickup < PICKUP_VERTICAL_TOLERANCE,
      `${ring.id} is higher than the character can collect`);
    assert.ok(heights.some(y => Math.abs(y - ring.y) < PICKUP_VERTICAL_TOLERANCE));
    if (ring.y - 0.09 - PICKUP_CENTER > PICKUP_VERTICAL_TOLERANCE) requiresJump++;
  }
  assert.ok(requiresJump >= 2, 'the course needs at least two genuine jump pickups');
});

test('the four garden plants can all be approached without crossing the pond or buildings', () => {
  assert.equal(world.plants.length, 4);
  assert.equal(new Set(world.plants.map(plant => plant.id)).size, 4);
  for (const plant of world.plants) routes.city.routeTo({ ...plant.approach, id: plant.id });
});

test('world geometry and animations produce finite mesh coordinates and transforms', () => {
  for (const time of [0, 1.25, 12, 300]) {
    for (const animation of world.animations) animation(time, 1 / 60);
    world.root.updateMatrixWorld(true);
    world.root.traverse(object => {
      assert.ok(object.matrixWorld.elements.every(Number.isFinite), `invalid transform on ${object.name}`);
      if (object.isMesh) {
        const positions = object.geometry.getAttribute('position');
        assert.ok(positions?.count > 0, 'rendered geometry must contain vertices');
        assert.ok(positions.array.every(Number.isFinite), 'geometry contains NaN or Infinity');
      }
    });
  }
});

test('character animation preserves externally controlled roots and remains finite in every pose', () => {
  for (const [name, create] of Object.entries({ child: createChild, teacher: createTeacher, axel: createAxel })) {
    const character = create();
    character.root.position.set(8, 2, -3);
    character.root.rotation.y = 1.21;
    const before = {
      position: character.root.position.toArray(),
      quaternion: character.root.quaternion.toArray(),
      scale: character.root.scale.toArray(),
    };
    for (let frame = 0; frame < 240; frame++) {
      if (name === 'axel') character.animate(frame / 60, 1 / 60, frame < 120);
      else character.animate({ time: frame / 60, dt: 1 / 60, moving: frame < 60,
        jumping: frame >= 60 && frame < 90, speaking: frame >= 120, seated: frame >= 180 });
      character.root.updateMatrixWorld(true);
      character.root.traverse(object => assert.ok(object.matrixWorld.elements.every(Number.isFinite), `${name} pose is invalid`));
    }
    assert.deepEqual(character.root.position.toArray(), before.position);
    assert.deepEqual(character.root.quaternion.toArray(), before.quaternion);
    assert.deepEqual(character.root.scale.toArray(), before.scale);
  }
});

test('explorer and teacher pupils and Axel eye highlights face the +Z movement convention', () => {
  for (const [name, create] of Object.entries({ child: createChild, teacher: createTeacher, axel: createAxel })) {
    const character = create();
    character.root.updateMatrixWorld(true);
    const eyeColor = name === 'axel' ? 'fffaf0' : '302a35';
    const eyeCenters = [];
    character.root.traverse(object => {
      if (object.isMesh && object.material.color?.getHexString() === eyeColor) {
        const center = object.getWorldPosition(new THREE.Vector3());
        if (name === 'axel' || center.y > 3) eyeCenters.push(center);
      }
    });
    assert.equal(eyeCenters.length, 2, `${name} needs two visible eyes`);
    assert.ok(eyeCenters.every(center => center.z > 0.5), `${name} faces away from +Z`);
  }
});

test('world and character modules load graphics from the shipped local library', async () => {
  for (const filename of ['world.js', 'characters.js']) {
    const source = await readFile(new URL(`../game/${filename}`, import.meta.url), 'utf8');
    assert.match(source, /from ['"]\.\/vendor\/three\.module\.min\.js['"]/);
    assert.doesNotMatch(source, /(?:from\s*|import\s*\()\s*['"]https?:/);
    assert.doesNotMatch(source, /(?:TextureLoader|GLTFLoader|FileLoader)\s*\(/,
      'these procedural scenes must not acquire an undeclared remote asset dependency');
  }
});

// Garden collision and visible-growth regressions.
const RADIUS = .8;
function setup(t) {
  const world = createWorld();
  t.after(() => world.dispose());
  return world;
}
function clear(world, mode, point) {
  const bounds = world.bounds[mode];
  return point.x >= bounds.minX + RADIUS && point.x <= bounds.maxX - RADIUS &&
    point.z >= bounds.minZ + RADIUS && point.z <= bounds.maxZ - RADIUS &&
    !world.colliders[mode].some(box => Math.abs(point.x - box.x) < box.w / 2 + RADIUS - 1e-7 && Math.abs(point.z - box.z) < box.d / 2 + RADIUS - 1e-7);
}

test('garden planters stop the child outside the pot without trapping movement', t => {
  const world = setup(t);
  for (const plant of world.plants) {
    const stopped = moveWithCollisions(plant.approach, 0, -8, world.colliders.city, world.bounds.city, RADIUS);
    assert.ok(stopped.z - plant.z >= 2.4, `${plant.id}: walking must stop outside the planter`);
    assert.ok(Math.hypot(stopped.x - plant.x, stopped.z - plant.z) < 4.4, `${plant.id}: Water remains in reach`);
    const backedAway = moveWithCollisions(stopped, 0, 2, world.colliders.city, world.bounds.city, RADIUS);
    assert.ok(backedAway.z > stopped.z + 1.9, `${plant.id}: the child can walk away`);
  }
});

test('all four flowers have reachable tap destinations within watering distance', t => {
  const world = setup(t);
  const start = world.landmarks.find(place => place.id === 'park');
  assert.equal(world.plants.length, 4);
  for (const plant of world.plants) {
    assert.ok(clear(world, 'city', plant.approach), `${plant.id}: clear standing space`);
    const route = findPath(start, plant.approach, world.colliders.city, world.bounds.city, RADIUS);
    assert.ok(route.length > 0, `${plant.id}: a walking route exists`);
    assert.ok(route.every(point => clear(world, 'city', point)), `${plant.id}: every waypoint is outside obstacles`);
    const end = route.at(-1);
    assert.ok(Math.hypot(end.x - plant.x, end.z - plant.z) < 4.4, `${plant.id}: route finishes within watering reach`);
  }
});

test('flower growth changes the bloom while the planter stays the same size', t => {
  const world = setup(t);
  for (const plant of world.plants) {
    assert.equal(plant.mesh.userData.bloom, plant.bloom, 'legacy bloom reference points to the independent flower');
    const before = new THREE.Box3().setFromObject(plant.pot);
    const flowerBefore = new THREE.Box3().setFromObject(plant.bloom).getSize(new THREE.Vector3());
    plant.bloom.scale.setScalar(1.35);
    const after = new THREE.Box3().setFromObject(plant.pot);
    const flowerAfter = new THREE.Box3().setFromObject(plant.bloom).getSize(new THREE.Vector3());
    assert.ok(before.equals(after), `${plant.id}: planter geometry must not grow`);
    assert.deepEqual(plant.mesh.scale.toArray(), [1, 1, 1], `${plant.id}: whole plant remains fixed`);
    assert.ok(flowerAfter.x > flowerBefore.x && flowerAfter.y > flowerBefore.y, `${plant.id}: visible flower grows`);
  }
});

test('every school, classroom, and playground interaction remains reachable', t => {
  const world = setup(t);
  for (const point of world.interactables) {
    assert.ok(clear(world, point.mode, point), `${point.id}: interaction point is clear`);
    const route = findPath(world.spawns[point.mode], point, world.colliders[point.mode], world.bounds[point.mode], RADIUS);
    const atEntrance = Math.hypot(world.spawns[point.mode].x - point.x, world.spawns[point.mode].z - point.z) < 1e-7;
    assert.ok(atEntrance || route.length > 0, `${point.id}: reachable from scene entrance`);
  }
  for (const ring of world.rings) {
    assert.ok(clear(world, 'recess', ring), `${ring.id}: ring can be approached`);
    assert.ok(findPath(world.spawns.recess, ring, world.colliders.recess, world.bounds.recess, RADIUS).length > 0, `${ring.id}: playground route stays open`);
  }
});

test('the river blocks walking on water while all three bridges remain open', t => {
  const world = setup(t);
  for (const z of [-110, 0, 110]) {
    const route = findPath({ x: 138, z }, { x: 194, z }, world.colliders.city, world.bounds.city, RADIUS);
    assert.ok(route.length > 0, `bridge at ${z} has a safe route across`);
    assert.deepEqual(route.at(-1), { x: 194, z });
  }
  const stopped = moveWithCollisions({ x: 138, z: 50 }, 42, 0, world.colliders.city, world.bounds.city, RADIUS);
  assert.ok(stopped.x < 145, 'walking beside a bridge stops at the river edge');
});

test('eight enterable venues expose safe arrivals, exits and recognizable discovery stations', () => {
  const expected = {
    museum:['fossils','space','inventions','art','earth','history'],
    cityhall:['vote','services','listening'],cafe:['study','music'],clinic:['heart','lungs','bones'],
    police:['crossing','help'],fire:['equipment','exit'],
    zoo:['elephant','giraffe','penguin','tiger','tortoise','habitats'],home:['homework','story','bed']
  };
  assert.equal(Object.keys(world.venueInfo).length, 8);
  for (const [id, stations] of Object.entries(expected)) {
    const info = world.venueInfo[id];
    assert.ok(info?.label && info.description);
    assert.ok(openPoint(info.citySpawn, 'city'), `${id}: exterior arrival remains open`);
    assert.ok(world.interactables.some(point => point.mode === 'city' && point.action === `venue:${id}`));
    assert.ok(world.interactables.some(point => point.mode === id && point.action === 'leaveVenue'));
    for (const suffix of stations) {
      const stationId = `${id}-${suffix}`;
      const exhibit = world.exhibits.find(item => item.id === stationId);
      assert.ok(exhibit?.object && exhibit.mode === id, `${stationId}: visible 3D exhibit exists`);
      let geometryCount = 0;
      exhibit.object.traverse(object => { if (object.isMesh && !object.userData.label) geometryCount++; });
      assert.ok(geometryCount >= 2, `${stationId}: more than a sign is displayed`);
      assert.ok(world.interactables.some(point => point.mode === id && point.action === `discover:${stationId}`));
      routes[id].routeTo(exhibit.approach);
    }
  }
});

test('basketball has its own reachable court and keeps the original ring course intact', () => {
  const { basketball } = world;
  assert.ok(basketball?.ball.parent === world.scenes.recess, 'the animated ball remains attached after geometry batching');
  assert.ok(openPoint(basketball.launch, 'recess'));
  routes.recess.routeTo(basketball.launch);
  assert.ok(basketball.hoop.y > 4 && basketball.hoop.y < 8, 'hoop has a sensible elevated target');
  assert.ok(world.rings.every(ring => Math.abs(ring.x - basketball.court.x) > basketball.court.w / 2), 'basketball is outside the ring trail');
  const before = basketball.ball.position.clone();
  for (const animation of world.animations) animation(7.5, 1 / 60);
  assert.ok(before.equals(basketball.ball.position), 'world scenery animations do not take control of the playable ball');
  assert.ok(world.interactables.some(point => point.mode === 'recess' && point.action === 'basketball'));
});

test('venue seats, sleeping area, bus stops and helper spots have clear return paths', () => {
  for (const [mode, seat] of Object.entries(world.seats)) {
    assert.ok([seat.x, seat.y, seat.z, seat.rotation].every(Number.isFinite));
    assert.ok(openPoint(seat.exit, mode), `${mode}: leaving the seat does not trap the player`);
    routes[mode].routeTo(seat.exit);
  }
  assert.ok(openPoint(world.sleepSpot.exit, 'home'));
  routes.home.routeTo(world.sleepSpot.exit);
  for (const stop of world.busStops) {
    assert.ok(openPoint(stop, 'city'), `${stop.id}: bus waiting point is clear`);
    assert.ok(openPoint(stop.vehicle, 'city'), `${stop.id}: vehicle stopping point is clear`);
    routes.city.routeTo(stop);
  }
  for (const helper of world.populationSpots) {
    assert.ok(openPoint(helper, helper.mode), `${helper.id}: helper stands outside furniture`);
    routes[helper.mode].routeTo(helper);
  }
});

test('zoo habitats and park wildlife include visible animals with finite animated poses', () => {
  for (const id of ['elephant','giraffe','tiger','tortoise']) assert.ok(world.animals.some(animal => animal.id === id));
  assert.ok(world.animals.filter(animal => animal.id.startsWith('penguin')).length >= 2);
  assert.ok(world.wildlife.length >= 5);
  for (const time of [0, 17, 400]) {
    for (const animation of world.animations) animation(time, 1 / 60);
    world.root.updateMatrixWorld(true);
    for (const object of [...world.animals.map(animal => animal.object), ...world.wildlife]) {
      let meshes = 0;
      object.traverse(part => {
        assert.ok(part.matrixWorld.elements.every(Number.isFinite));
        if (part.isMesh) meshes++;
      });
      assert.ok(meshes > 1, 'an animal has a distinct body and features');
    }
  }
});
