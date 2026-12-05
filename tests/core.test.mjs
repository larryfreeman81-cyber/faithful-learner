import test from 'node:test';
import assert from 'node:assert/strict';
import { PROFILES, SUBJECTS, LESSONS } from '../game/content.js';
import { STORAGE_KEY, BACKUP_STORAGE_KEY, freshProgress, loadProgress, saveProgress, persistProgress, mergeProgress, awardStamp,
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

test('an older Asher tab awarding the garden cannot erase Joseph’s completed lesson', () => {
  const storage = makeStorage();
  let asherTab = loadProgress(storage), josephTab = loadProgress(storage);
  josephTab.selectedProfile = 'Joseph';
  josephTab.profiles.Joseph.difficulty = 'explorer';
  josephTab.soundEnabled = false;
  for (const id of ['reading-explorer-01', 'reading-explorer-02', 'reading-explorer-03']) josephTab = completeQuestion(josephTab, 'Joseph', id);
  josephTab = awardStamp(josephTab, 'Joseph', 'academy');
  josephTab.profiles.Joseph.visitedDestinations = ['square', 'academy'];
  assert.equal(persistProgress(storage, josephTab, { activeProfile: 'Joseph', preferenceChanges: { selectedProfile: true, difficulty: true, soundEnabled: true } }).saved, true);

  asherTab = awardStamp(asherTab, 'Asher', 'garden');
  asherTab.profiles.Asher.visitedDestinations = ['square', 'park'];
  const saved = persistProgress(storage, asherTab, { activeProfile: 'Asher' });
  assert.equal(saved.saved, true);
  assert.equal(saved.progress.profiles.Asher.stars, 1);
  assert.equal(saved.progress.profiles.Joseph.stars, 4);
  assert.deepEqual(saved.progress.profiles.Joseph.completedQuestions, josephTab.profiles.Joseph.completedQuestions);
  assert.deepEqual(saved.progress.profiles.Joseph.stamps, ['academy']);
  assert.deepEqual(saved.progress.profiles.Joseph.visitedDestinations, ['square', 'academy']);
  assert.deepEqual(saved.progress.profiles.Asher.visitedDestinations, ['square', 'park']);
  assert.equal(saved.progress.profiles.Joseph.difficulty, 'explorer');
  assert.equal(saved.progress.soundEnabled, false, 'an ordinary award must not unmute a newer sound choice');
  assert.equal(saved.progress.selectedProfile, 'Joseph', 'only an explicit profile selection changes the next-start preference');
  assert.deepEqual(loadProgress(storage), saved.progress);
});

test('two tabs earning different questions for the same child merge without duplicate stars', () => {
  const storage = makeStorage();
  const first = completeQuestion(freshProgress(), 'Caleb', 'reading-starter-01');
  let second = completeQuestion(freshProgress(), 'Caleb', 'math-starter-01');
  second = awardStamp(second, 'Caleb', 'academy');
  assert.equal(saveProgress(storage, first), true);
  assert.equal(saveProgress(storage, second), true);
  assert.equal(saveProgress(storage, first), true, 'writing an old snapshot again remains safe');
  const data = loadProgress(storage);
  assert.deepEqual(data.profiles.Caleb.completedQuestions, ['reading-starter-01', 'math-starter-01']);
  assert.deepEqual(data.profiles.Caleb.stamps, ['academy']);
  assert.equal(data.profiles.Caleb.stars, 3);
});

test('fresh load recovers modern rewards after all modern tabs close and an old game overwrites the primary save', () => {
  const storage = makeStorage();
  const legacyTab = freshProgress();
  let modernTab = completeQuestion(freshProgress(), 'Joseph', 'reading-explorer-01');
  modernTab = awardStamp(modernTab, 'Joseph', 'academy');
  modernTab.selectedProfile = 'Joseph';
  modernTab.soundEnabled = false;
  modernTab.profiles.Joseph.difficulty = 'explorer';
  modernTab.profiles.Joseph.visitedDestinations = ['square', 'academy'];
  const saved = persistProgress(storage, modernTab, { activeProfile:'Joseph', preferenceChanges:{selectedProfile:true,soundEnabled:true,difficulty:true} });
  assert.equal(saved.saved, true);
  assert.equal(saved.backupSaved, true);
  const durableCopy = storage.getItem(BACKUP_STORAGE_KEY);

  // No modern storage-event listener remains. Version 2.0 directly replaces
  // the primary key with its stale snapshot when Asher earns a garden stamp.
  const legacyAward = awardStamp(legacyTab, 'Asher', 'garden');
  legacyAward.profiles.Asher.visitedDestinations = ['square', 'park'];
  storage.setItem(STORAGE_KEY, JSON.stringify(legacyAward));
  assert.equal(storage.getItem(BACKUP_STORAGE_KEY), durableCopy);

  const reopened = loadProgress(storage);
  assert.equal(reopened.profiles.Joseph.stars, 2);
  assert.equal(reopened.profiles.Asher.stars, 1);
  assert.deepEqual(reopened.profiles.Joseph.completedQuestions, ['reading-explorer-01']);
  assert.deepEqual(reopened.profiles.Joseph.visitedDestinations, ['square', 'academy']);
  assert.deepEqual(reopened.profiles.Asher.visitedDestinations, ['square', 'park']);
  assert.equal(reopened.selectedProfile, 'Asher', 'current primary preferences take precedence over the backup');
  assert.equal(reopened.soundEnabled, true);
  assert.equal(reopened.profiles.Joseph.difficulty, 'starter');
  const repaired = persistProgress(storage, reopened);
  assert.equal(repaired.saved, true);
  assert.equal(repaired.backupSaved, true);
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).profiles.Joseph.stars, 2);
});

test('backup failures are best-effort while primary save status remains explicit', () => {
  const values = new Map();
  const withoutBackup = { getItem: key => values.get(key) ?? null, setItem(key, value) {
    if (key === BACKUP_STORAGE_KEY) throw new Error('backup quota');
    values.set(key, value);
  } };
  const earned = completeQuestion(freshProgress(), 'Caleb', 'math-starter-01');
  const primaryOnly = persistProgress(withoutBackup, earned);
  assert.equal(primaryOnly.saved, true);
  assert.equal(primaryOnly.backupSaved, false);
  assert.equal(loadProgress(withoutBackup).profiles.Caleb.stars, 1);

  const primaryBlocked = { getItem: key => values.get(key) ?? null, setItem(key, value) {
    if (key === STORAGE_KEY) throw new Error('primary quota');
    values.set(key, value);
  } };
  const next = awardStamp(earned, 'Caleb', 'recess');
  const backupOnly = persistProgress(primaryBlocked, next);
  assert.equal(backupOnly.saved, false, 'saved reports primary persistence, not just a backup');
  assert.equal(backupOnly.backupSaved, true);
  assert.equal(loadProgress(primaryBlocked).profiles.Caleb.stars, 2, 'earned work can still be recovered from a successful backup');
});

test('new preference choices survive stale reward saves and changes affect only the active child', () => {
  const storage = makeStorage();
  const oldTab = freshProgress();
  let newer = freshProgress();
  newer.selectedProfile = 'Joseph';
  newer.profiles.Joseph.difficulty = 'explorer';
  newer.soundEnabled = false;
  newer = persistProgress(storage, newer, { activeProfile: 'Joseph', preferenceChanges: { selectedProfile: true, difficulty: true, soundEnabled: true } }).progress;
  oldTab.profiles.Asher.difficulty = 'explorer';
  const asherChange = persistProgress(storage, oldTab, { activeProfile: 'Asher', preferenceChanges: { difficulty: true } }).progress;
  assert.equal(asherChange.profiles.Asher.difficulty, 'explorer');
  assert.equal(asherChange.profiles.Joseph.difficulty, 'explorer');
  assert.equal(asherChange.soundEnabled, false);
  assert.equal(asherChange.selectedProfile, 'Joseph');

  newer.profiles.Joseph.difficulty = 'starter';
  newer.soundEnabled = true;
  persistProgress(storage, newer, { activeProfile: 'Joseph', preferenceChanges: { difficulty: true, soundEnabled: true } });
  const staleAward = awardStamp(asherChange, 'Asher', 'garden');
  const merged = persistProgress(storage, staleAward, { activeProfile: 'Asher' }).progress;
  assert.equal(merged.profiles.Joseph.difficulty, 'starter', 'a newer intentional change back to Starter must stick');
  assert.equal(merged.profiles.Asher.difficulty, 'explorer');
  assert.equal(merged.soundEnabled, true);
});

test('a storage-event snapshot restores both sides of overlapping writes without changing inputs', () => {
  const first = completeQuestion(freshProgress(), 'Joseph', 'reading-starter-01');
  const second = awardStamp(freshProgress(), 'Asher', 'garden');
  const originalFirst = JSON.stringify(first), originalSecond = JSON.stringify(second);
  // Represents a simultaneous stale write that won storage before the other
  // tab's storage event was delivered. The event snapshot still carries its work.
  const storage = makeStorage(JSON.stringify(second));
  const combined = mergeProgress(second, first, { activeProfile: 'Asher' });
  const result = persistProgress(storage, combined, { activeProfile: 'Asher' });
  assert.equal(result.progress.profiles.Asher.stars, 1);
  assert.equal(result.progress.profiles.Joseph.stars, 1);
  assert.equal(JSON.stringify(first), originalFirst);
  assert.equal(JSON.stringify(second), originalSecond);
  assert.deepEqual(loadProgress(storage), result.progress);
});

test('a corrupt profile cannot erase another profile, and invalid stored preferences do not override valid local ones', () => {
  const local = completeQuestion(freshProgress(), 'Caleb', 'science-starter-01');
  local.soundEnabled = false;
  local.profiles.Asher.difficulty = 'explorer';
  const raw = { version: 1, selectedProfile: 'Unknown', soundEnabled: 'yes', profiles: {
    Asher: { difficulty: 'broken', completedQuestions: [null, 'math-starter-01'], stamps: ['garden', 'garden'], stars: 999 },
    Joseph: null,
    Caleb: { completedQuestions: ['science-starter-02'], visitedDestinations: ['riverside', 'fake-place'] },
  } };
  const merged = mergeProgress(local, raw);
  assert.equal(merged.profiles.Asher.difficulty, 'explorer');
  assert.equal(merged.soundEnabled, false);
  assert.equal(merged.profiles.Asher.stars, 2);
  assert.equal(merged.profiles.Joseph.stars, 0);
  assert.equal(merged.profiles.Caleb.stars, 2);
  assert.deepEqual(merged.profiles.Caleb.visitedDestinations, ['riverside']);
});

test('failed reads never overwrite unknown saved work and failed writes retain local and remote progress in memory', () => {
  const local = completeQuestion(freshProgress(), 'Asher', 'reading-starter-01');
  let wrote = false;
  const unreadable = { getItem() { throw new Error('blocked'); }, setItem() { wrote = true; } };
  assert.equal(persistProgress(unreadable, local).saved, false);
  assert.equal(wrote, false);
  const remote = awardStamp(freshProgress(), 'Joseph', 'academy');
  const full = { getItem() { return JSON.stringify(remote); }, setItem() { throw new Error('quota exceeded'); } };
  const result = persistProgress(full, local);
  assert.equal(result.saved, false);
  assert.equal(result.progress.profiles.Asher.stars, 1);
  assert.equal(result.progress.profiles.Joseph.stars, 1);
});

test('saving does not replace an unsupported future format or keep emitting unchanged snapshots', () => {
  const future = makeStorage('{"version":2,"futureProgress":"keep"}');
  assert.equal(persistProgress(future, freshProgress()).saved, false);
  assert.equal(future.getItem(STORAGE_KEY), '{"version":2,"futureProgress":"keep"}');
  const data = freshProgress();
  let writes = 0;
  const values = new Map([[STORAGE_KEY, JSON.stringify(data)], [BACKUP_STORAGE_KEY, JSON.stringify(data)]]);
  const storage = { getItem: key => values.get(key) ?? null, setItem(key, value) { writes++; values.set(key, value); } };
  assert.equal(persistProgress(storage, data).saved, true);
  assert.equal(writes, 0);
  const earned = completeQuestion(data, 'Caleb', 'math-starter-01');
  assert.equal(persistProgress(storage, earned).saved, true);
  assert.equal(persistProgress(storage, earned).saved, true);
  assert.equal(writes, 2, 'the changed snapshot is written once to each key; repeated saves do not write again');
});

test('an unreadable or future-format backup is never overwritten', () => {
  let backupWrites = 0, primary = JSON.stringify(freshProgress());
  const storage = { getItem(key) { if (key === BACKUP_STORAGE_KEY) throw new Error('backup read blocked'); return primary; }, setItem(key, value) {
    if (key === BACKUP_STORAGE_KEY) backupWrites++;
    else primary = value;
  } };
  const earned = awardStamp(freshProgress(), 'Asher', 'garden');
  const result = persistProgress(storage, earned);
  assert.equal(result.saved, true);
  assert.equal(result.backupSaved, false);
  assert.equal(backupWrites, 0);
  assert.equal(JSON.parse(primary).profiles.Asher.stars, 1);

  const futureBackup = makeStorage(JSON.stringify(freshProgress()));
  futureBackup.setItem(BACKUP_STORAGE_KEY, '{"version":2,"futureProgress":"keep"}');
  assert.equal(persistProgress(futureBackup, earned).saved, false);
  assert.equal(futureBackup.getItem(BACKUP_STORAGE_KEY), '{"version":2,"futureProgress":"keep"}');
  assert.equal(JSON.parse(futureBackup.getItem(STORAGE_KEY)).profiles.Asher.stars, 0);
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
