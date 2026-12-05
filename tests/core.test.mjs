import test from 'node:test';
import assert from 'node:assert/strict';
import { PROFILES, SUBJECTS, LESSONS } from '../game/content.js';
import { STORAGE_KEY, freshProgress, loadProgress, saveProgress, awardStamp,
  completeQuestion, normalizeMovement, stepJump, moveWithCollisions } from '../game/core.js';

const makeStorage = initial => {
  const items = new Map(initial === undefined ? [] : [[STORAGE_KEY, initial]]);
  return { getItem: key => items.get(key) ?? null, setItem: (key, value) => items.set(key, value) };
};
const near = (actual, expected, message = '') => assert.ok(Math.abs(actual - expected) < 1e-9, `${message}: ${actual} ≠ ${expected}`);

test('missing, malformed, outdated, or blocked storage produces usable independent profiles', () => {
  for (const storage of [null, makeStorage(), makeStorage('{broken'), makeStorage('null'), makeStorage('[]'),
    makeStorage('{"version":99}'), { getItem() { throw new Error('blocked'); } }]) {
    const data = loadProgress(storage);
    assert.deepEqual(data, freshProgress());
    assert.notEqual(data.profiles.Asher, data.profiles.Joseph);
    assert.notEqual(data.profiles.Joseph.stamps, data.profiles.Caleb.stamps);
  }
});

test('saved progress is validated, deduplicated, bounded, and stars cannot be forged', () => {
  const raw = freshProgress();
  raw.selectedProfile = 'Unknown';
  raw.soundEnabled = 'false';
  raw.profiles.Asher = { difficulty: 'explorer', completedQuestions: ['math-01', 'math-01', null, '', {}, 'bad id'],
    stamps: ['park', 'park'], stars: 99999 };
  raw.profiles.Joseph = { difficulty: 'impossible', completedQuestions: Array.from({ length: 600 }, (_, i) => `q-${i}`) };
  const data = loadProgress(makeStorage(JSON.stringify(raw)));
  assert.equal(data.selectedProfile, 'Asher');
  assert.equal(data.soundEnabled, true);
  assert.deepEqual(data.profiles.Asher, { difficulty: 'explorer', completedQuestions: ['math-01'], stamps: ['park'], stars: 2, visitedDestinations: [] });
  assert.equal(data.profiles.Joseph.difficulty, 'starter');
  assert.equal(data.profiles.Joseph.completedQuestions.length, 512);
  assert.equal(data.profiles.Joseph.stars, 512);
});

test('awards are immutable, isolated by profile, and repeat clicks cannot add stars', () => {
  const original = freshProgress();
  let data = completeQuestion(original, 'Joseph', 'math-starter-01');
  data = completeQuestion(data, 'Joseph', 'math-starter-01');
  data = awardStamp(data, 'Joseph', 'recess-ring-trail');
  data = awardStamp(data, 'Joseph', 'recess-ring-trail');
  assert.equal(data.profiles.Joseph.stars, 2);
  assert.equal(data.profiles.Asher.stars, 0);
  assert.equal(data.profiles.Caleb.stars, 0);
  assert.equal(original.profiles.Joseph.stars, 0);
  assert.deepEqual(completeQuestion(data, '__proto__', 'q'), data);
  assert.deepEqual(awardStamp(data, 'Joseph', '<script>'), data);
});

test('progress and child preferences survive a save/reload; saving failures stay nonfatal', () => {
  const storage = makeStorage();
  let data = awardStamp(freshProgress(), 'Caleb', 'park');
  data.selectedProfile = 'Caleb';
  data.soundEnabled = false;
  data.profiles.Caleb.difficulty = 'explorer';
  assert.equal(saveProgress(storage, data), true);
  assert.deepEqual(loadProgress(storage), data);
  assert.equal(saveProgress(null, data), false);
  assert.equal(saveProgress({ setItem() { throw new Error('quota exceeded'); } }, data), false);
});

test('normal movement keeps analog precision and never makes diagonals faster', () => {
  assert.deepEqual(normalizeMovement(0, 0), { x: 0, z: 0 });
  assert.deepEqual(normalizeMovement(0.3, 0.4), { x: 0.3, z: 0.4 });
  const diagonal = normalizeMovement(1, -1);
  near(Math.hypot(diagonal.x, diagonal.z), 1);
  assert.ok(diagonal.x > 0 && diagonal.z < 0);
  assert.deepEqual(normalizeMovement(NaN, undefined), { x: 0, z: 0 });
  assert.deepEqual(normalizeMovement(Infinity, 1), { x: 0, z: 1 });
});

test('partial city visits survive reload, reject unknown destinations, and remain isolated', () => {
  const storage = makeStorage();
  const data = freshProgress();
  data.profiles.Asher.visitedDestinations = ['square', 'academy', 'park', 'academy', 'unknown-place', null];
  data.profiles.Joseph.visitedDestinations = ['library'];
  assert.equal(saveProgress(storage, data), true);
  const reloaded = loadProgress(storage);
  assert.deepEqual(reloaded.profiles.Asher.visitedDestinations, ['square', 'academy', 'park']);
  assert.deepEqual(reloaded.profiles.Joseph.visitedDestinations, ['library']);
  assert.deepEqual(reloaded.profiles.Caleb.visitedDestinations, []);
  assert.equal(reloaded.profiles.Asher.stars, 0, 'visits do not award stars before the explorer stamp');
  const awarded = completeQuestion(reloaded, 'Caleb', 'reading-starter-01');
  assert.deepEqual(awarded.profiles.Asher.visitedDestinations, ['square', 'academy', 'park']);
  assert.deepEqual(awarded.profiles.Caleb.visitedDestinations, []);
});

test('jump rises through a real arc, rejects air jumps, and lands exactly grounded', () => {
  let state = { height: 0, velocity: 0, grounded: true };
  state = stepJump(state, 1 / 60, true);
  assert.ok(state.height > 0);
  assert.ok(state.velocity > 0);
  assert.equal(state.grounded, false);
  const noPress = stepJump(state, 1 / 60, false);
  assert.deepEqual(stepJump(state, 1 / 60, true), noPress);
  let peak = state.height, sawFall = false;
  for (let i = 0; i < 120; i++) {
    const next = stepJump(state, 1 / 60, false);
    peak = Math.max(peak, next.height);
    if (next.height < state.height) sawFall = true;
    assert.ok(Number.isFinite(next.height) && next.height >= 0);
    state = next;
  }
  assert.ok(peak > 1);
  assert.equal(sawFall, true);
  assert.deepEqual(state, { height: 0, velocity: 0, grounded: true });
  assert.ok(stepJump(state, 1 / 60, true).height > 0);
});

test('jump guards corrupt values and tab-resume deltas', () => {
  assert.deepEqual(stepJump(undefined, NaN, false), { height: 0, velocity: 0, grounded: true });
  const state = { height: 0, velocity: 0, grounded: true };
  assert.deepEqual(stepJump(state, 1000, true), stepJump(state, 0.1, true));
  assert.deepEqual(stepJump(state, -1, false), state);
});

test('swept collision stops high-speed movement through a wall in both directions', () => {
  const boxes = [{ minX: 2, maxX: 4, minZ: -5, maxZ: 5 }];
  assert.deepEqual(moveWithCollisions({ x: 0, z: 0 }, 20, 0, boxes, undefined, 0.5), { x: 1.5, z: 0 });
  assert.deepEqual(moveWithCollisions({ x: 8, z: 0 }, -20, 0, boxes, undefined, 0.5), { x: 4.5, z: 0 });
  const horizontal = [{ x: 0, z: 3, w: 10, d: 2 }];
  assert.deepEqual(moveWithCollisions({ x: 0, z: 0 }, 0, 20, horizontal, undefined, 0.5), { x: 0, z: 1.5 });
  assert.deepEqual(moveWithCollisions({ x: 0, z: 8 }, 0, -20, horizontal, undefined, 0.5), { x: 0, z: 4.5 });
});

test('player slides along walls and remains fully inside world bounds', () => {
  const boxes = [{ x: 3, z: 0, w: 2, d: 10 }];
  const bounds = { minX: -10, maxX: 10, minZ: -10, maxZ: 10 };
  assert.deepEqual(moveWithCollisions({ x: 0, z: 0 }, 4, 3, boxes, bounds, 0.5), { x: 1.5, z: 3 });
  assert.deepEqual(moveWithCollisions({ x: 1.5, z: 3 }, 1, 1, boxes, bounds, 0.5), { x: 1.5, z: 4 });
  assert.deepEqual(moveWithCollisions({ x: 0, z: 0 }, -100, 100, [], bounds, 0.5), { x: -9.5, z: 9.5 });
  assert.deepEqual(moveWithCollisions({ x: NaN, z: Infinity }, NaN, undefined, [null, {}], bounds), { x: 0, z: 0 });
});

test('all lesson banks have valid choices, unique IDs, explanations, and two selectable levels', () => {
  assert.deepEqual(PROFILES.map(profile => profile.id), ['Asher', 'Joseph', 'Caleb']);
  const ids = new Set();
  for (const subject of SUBJECTS) {
    for (const level of ['starter', 'explorer']) {
      const questions = LESSONS[subject.id][level];
      assert.ok(questions.length >= 6);
      for (const question of questions) {
        assert.equal(ids.has(question.id), false, `duplicate question: ${question.id}`);
        ids.add(question.id);
        assert.ok(question.prompt.length > 8);
        assert.ok(question.explanation.length > 20);
        assert.ok(question.choices.length >= 2 && question.choices.length <= 4);
        assert.equal(new Set(question.choices).size, question.choices.length);
        assert.ok(Number.isInteger(question.answer) && question.answer >= 0 && question.answer < question.choices.length);
      }
    }
  }
  assert.equal(ids.size, 48);
});
