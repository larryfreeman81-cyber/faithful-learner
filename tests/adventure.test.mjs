import test from 'node:test';
import assert from 'node:assert/strict';
import { basketballWindow, makeMelody } from '../game/adventure.js';
import { EARLY_LESSONS, pickEarlyLesson } from '../game/preschool.js';
import { createWorld } from '../game/world.js';
import { createPopulation } from '../game/population.js';

test('guided basketball and the earliest age accept every position of the shot meter', () => {
  for (const age of [3, 5, 7]) {
    for (const misses of [0, 1, 3, 20]) {
      for (const meter of [0, .1, .5, .9, 1]) {
        assert.ok(Math.abs(meter - .5) <= basketballWindow(age, misses, true));
        assert.ok(Math.abs(meter - .5) <= basketballWindow(3, misses, false));
      }
    }
  }
});

test('independent basketball gives growing learners more room and helps after missed shots', () => {
  assert.ok(basketballWindow(5) > basketballWindow(7));
  for (const age of [5, 7]) {
    let previous = basketballWindow(age);
    assert.ok(previous > 0 && previous < .5, 'a timing challenge still has both hits and misses');
    for (let misses = 1; misses <= 3; misses++) {
      const next = basketballWindow(age, misses);
      assert.ok(next > previous, 'consecutive misses should widen the target');
      assert.ok(next < .5, 'independent mode retains a visible target');
      previous = next;
    }
    assert.equal(basketballWindow(age, 100), previous, 'help stops growing after three misses');
  }
});

test('music sequences fit the visible keys and memory length for each learning stage', () => {
  for (const [age, length, keyCount] of [[3, 2, 3], [5, 3, 5], [7, 4, 5]]) {
    for (const seed of [0, 1, 2, 29, 4294967295, -18, '31']) {
      const melody = makeMelody(seed, age);
      assert.equal(melody.length, length);
      assert.ok(melody.every(note => Number.isInteger(note) && note >= 0 && note < keyCount),
        `age ${age}: every requested note has a corresponding key`);
    }
  }
});

test('music can replay the same sequence while new seeds provide different patterns', () => {
  for (const age of [3, 5, 7]) {
    const patterns = new Set();
    for (let seed = 1; seed <= 48; seed++) {
      const first = makeMelody(seed, age);
      assert.deepEqual(makeMelody(seed, age), first, 'Hear again must replay the remembered tune');
      patterns.add(first.join(','));
    }
    assert.ok(patterns.size >= 4, 'new rounds should offer several distinct patterns');
  }
});

test('early picture lessons always expose two labelled choices, a valid answer and a described visual', () => {
  const ids = new Set();
  const expectedAnswers = {
    'little-one':'1', 'little-two':'2', 'little-three':'3', 'little-circle':'Circle',
    'little-apple':'Apple', 'little-bus':'Bus', 'little-letter':'A', 'little-book':'Book',
    'little-fish':'Fish', 'little-ear':'Ear', 'little-water':'Water', 'little-bird':'Bird',
    'little-home':'Home', 'little-school':'School', 'little-tree':'Tree', 'little-river':'Water',
  };
  for (const [subject, bank] of Object.entries(EARLY_LESSONS)) {
    assert.ok(bank.length >= 3, `${subject} has enough questions for a short lesson`);
    for (const question of bank) {
      assert.ok(!ids.has(question.id), `${question.id} must identify just one question`);
      ids.add(question.id);
      assert.equal(question.choices.length, 2);
      assert.equal(question.choiceIcons.length, 2);
      assert.ok([...question.choices, ...question.choiceIcons, question.prompt, question.explanation]
        .every(value => typeof value === 'string' && value.trim().length > 0));
      assert.ok(Number.isInteger(question.answer) && question.answer >= 0 && question.answer < 2);
      assert.equal(question.choices[question.answer], expectedAnswers[question.id],
        `${question.id}: the accepted choice must match the picture task`);
      assert.match(question.visual, /role="img"/);
      assert.match(question.visual, /aria-label="[^"]+"/);
    }
  }
  assert.equal(ids.size, Object.keys(expectedAnswers).length);
});

test('each early lesson selects three distinct questions and rotates through its whole subject', () => {
  for (const [subject, bank] of Object.entries(EARLY_LESSONS)) {
    const seen = new Set();
    for (const seed of [0, 1, 2, 3, -1, 2.7, '3', null, NaN]) {
      const lesson = pickEarlyLesson(subject, seed);
      assert.equal(lesson.length, 3);
      assert.equal(new Set(lesson.map(question => question.id)).size, 3,
        `${subject}: a single lesson must not repeat a question`);
      assert.ok(lesson.every(question => bank.includes(question)));
      assert.deepEqual(pickEarlyLesson(subject, seed), lesson);
      lesson.forEach(question => seen.add(question.id));
    }
    assert.equal(seen.size, bank.length, 'rotation should make every question reachable');
  }
  assert.deepEqual(pickEarlyLesson('unknown-subject', 4), pickEarlyLesson('math', 4));
});

test('the school-to-home ride fits the streets and both bus routes avoid scenery', () => {
  const world = createWorld();
  const population = createPopulation(world);
  try {
    const bus = population.vehicles.find(vehicle => vehicle.id === 'school-bus');
    assert.ok(bus);
    const school = world.busStops.find(stop => stop.id === 'academy');
    const home = world.busStops.find(stop => stop.id === 'home');
    const roads = world.mapFeatures.filter(feature => feature.type === 'road');
    // This is the public route contract used by the ride-home activity. Its
    // full body must fit; checking only the child or bus centre misses corners.
    const ride = [school.vehicle, { x:105, z:school.vehicle.z },
      { x:105, z:home.vehicle.z }, home.vehicle];
    const regular = [...bus.route.points, bus.route.points[0]];
    const onRoad = point => roads.some(road => Math.abs(point.x - road.x) <= road.w / 2
      && Math.abs(point.z - road.z) <= road.d / 2);
    for (const [label, route] of [['ride home', ride], ['ordinary bus', regular]]) {
      for (let segment = 1; segment < route.length; segment++) {
        const start = route[segment - 1], end = route[segment];
        const horizontal = start.z === end.z;
        assert.ok(horizontal || start.x === end.x, `${label}: route segment follows a street`);
        const halfX = horizontal ? bus.halfLength : bus.halfWidth;
        const halfZ = horizontal ? bus.halfWidth : bus.halfLength;
        const samples = Math.ceil(Math.hypot(end.x - start.x, end.z - start.z));
        for (let sample = 0; sample <= samples; sample++) {
          const t = sample / samples;
          const center = { x:start.x + (end.x - start.x) * t, z:start.z + (end.z - start.z) * t };
          assert.ok(onRoad(center), `${label}: the route follows a street`);
          if (label === 'ride home') {
            for (const dx of [-halfX, halfX]) for (const dz of [-halfZ, halfZ]) {
              assert.ok(onRoad({ x:center.x + dx, z:center.z + dz }),
                `${label}: bus leaves the road near (${center.x}, ${center.z})`);
            }
          }
          assert.ok(world.colliders.city.every(box => Math.abs(center.x - box.x) >= box.w / 2 + halfX
            || Math.abs(center.z - box.z) >= box.d / 2 + halfZ),
          `${label}: bus body overlaps scenery near (${center.x}, ${center.z})`);
        }
      }
    }
    for (const stop of [school, home]) {
      assert.ok(bus.route.points.some(point => point.x === stop.vehicle.x && point.z === stop.vehicle.z),
        `${stop.id}: regular traffic visits the same boarding destination as the activity`);
    }
  } finally {
    population.dispose();
    world.dispose();
  }
});
