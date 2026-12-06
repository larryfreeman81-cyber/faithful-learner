import test from 'node:test';
import assert from 'node:assert/strict';
import { VALID_DISCOVERY_IDS } from '../game/city-content.js';
import { CITY_LIFE_KEY, CITY_LIFE_BACKUP_KEY, freshCityLife, makeDayState,
  advanceDayEvent, resetNextDay, dayEventFor, mergeCityLife, loadCityLife, saveCityLife } from '../game/city-life.js';

function memoryStorage(initial) {
  const items = new Map(initial === undefined ? [] : [[CITY_LIFE_KEY, initial]]);
  const writes = [];
  return { items, writes, getItem: key => items.get(key) ?? null,
    setItem(key, value) { writes.push(key); items.set(key, value); } };
}

test('each child starts with the requested age and independent day state', () => {
  const state = freshCityLife();
  assert.deepEqual(Object.values(state.profiles).map(p => [p.ageBand, p.helpMode]), [[7, 'independent'], [5, 'balanced'], [3, 'guided']]);
  state.profiles.Caleb.day.completed.push('recess');
  state.profiles.Caleb.discovered.push('zoo-penguin');
  assert.deepEqual(state.profiles.Asher.day.completed, []);
  assert.deepEqual(state.profiles.Joseph.discovered, []);
  assert.equal(freshCityLife().profiles.Caleb.discovered.length, 0);
});

test('day actions are immutable; repeated discoveries cannot farm daily rewards', () => {
  const first = makeDayState();
  let day = advanceDayEvent(first, { type: 'complete', id: 'museum-fossils' });
  for (let i = 0; i < 10; i++) day = advanceDayEvent(day, { type: 'complete', id: 'museum-fossils' });
  day = advanceDayEvent(day, { type: 'complete', id: 'invented-reward' });
  assert.deepEqual(first.completed, []);
  assert.deepEqual(day.completed, ['museum-fossils']);
  assert.deepEqual(day.rewards, ['museum-fossils']);
  assert.equal(day.bellReady, false);
});

test('the school bell follows both learning and recess, or eight active minutes', () => {
  let day = advanceDayEvent(makeDayState(), { type: 'complete', id: 'classroom' });
  assert.equal(day.bellReady, false);
  day = advanceDayEvent(day, { type: 'complete', id: 'recess' });
  assert.equal(day.bellReady, true);
  let timed = makeDayState();
  // Fractional frame times must accumulate rather than being rounded away.
  for (let i = 0; i < 1919; i++) timed = advanceDayEvent(timed, { type: 'active-time', seconds: 0.25 });
  assert.equal(timed.bellReady, false);
  timed = advanceDayEvent(timed, { type: 'active-time', seconds: 0.25 });
  assert.equal(timed.bellReady, true);
  assert.equal(timed.activeSeconds, 480);
  for (const seconds of [-30, Infinity, NaN, '4000']) timed = advanceDayEvent(timed, { type: 'active-time', seconds });
  assert.equal(timed.activeSeconds, 480);
  assert.deepEqual(timed.completed, []);
});

test('a bedtime story enables sleep, and a new day clears only daily activity', () => {
  let state = freshCityLife();
  state.profiles.Joseph.discovered = ['museum-space', 'story'];
  let day = advanceDayEvent(state.profiles.Joseph.day, { type: 'sleep' });
  assert.equal(day.slept, false);
  day = advanceDayEvent(day, { type: 'homework' });
  day = advanceDayEvent(day, { type: 'story' });
  day = advanceDayEvent(day, { type: 'sleep' });
  assert.equal(day.homeworkDone, true);
  assert.equal(day.storyRead, true);
  assert.equal(day.slept, true);
  assert.deepEqual(day.rewards, ['homework', 'story']);
  state.profiles.Joseph.day = resetNextDay(day);
  assert.equal(state.profiles.Joseph.day.day, 2);
  assert.notEqual(state.profiles.Joseph.day.seed, day.seed);
  assert.equal(state.profiles.Joseph.day.slept, false);
  assert.equal(state.profiles.Joseph.day.storyRead, false);
  assert.deepEqual(state.profiles.Joseph.day.completed, []);
  assert.deepEqual(state.profiles.Joseph.discovered, ['museum-space', 'story']);
});

test('a day can be restarted without a return trip or timed deadline', () => {
  const day = resetNextDay(makeDayState());
  assert.equal(day.day, 2);
  assert.equal(day.bellReady, false);
  assert.equal(day.activeSeconds, 0);
  assert.equal(day.slept, false);
  assert.equal(new Set(Array.from({ length: 6 }, (_, i) => dayEventFor(makeDayState(i + 1)).discoveryId)).size, 6);
  assert.deepEqual(dayEventFor(day), dayEventFor(day));
  assert.equal(dayEventFor(day).day, 2);
});

test('malformed and blocked storage gives usable profiles; one corrupt profile does not erase another', () => {
  for (const value of ['{bad', 'null', '[]', '{"version":0}', '{"version":99}']) {
    assert.deepEqual(loadCityLife(memoryStorage(value)), freshCityLife());
  }
  assert.deepEqual(loadCityLife(null), freshCityLife());
  assert.deepEqual(loadCityLife({ getItem() { throw new Error('blocked'); } }), freshCityLife());
  const state = freshCityLife();
  state.profiles.Asher = null;
  state.profiles.Joseph.discovered = ['zoo-elephant', 'zoo-elephant', 'fake', {}, null, ...VALID_DISCOVERY_IDS];
  state.profiles.Joseph.day = { day: -7, seed: 'invalid', completed: ['classroom', 'recess', 'fake'], activeSeconds: -900, storyRead: false, slept: true };
  state.profiles.Caleb.ageBand = 99;
  state.profiles.Caleb.helpMode = 'impossible';
  const result = loadCityLife(memoryStorage(JSON.stringify(state)));
  assert.equal(result.profiles.Joseph.discovered.length, VALID_DISCOVERY_IDS.length);
  assert.equal(result.profiles.Joseph.day.day, 1);
  assert.equal(result.profiles.Joseph.day.activeSeconds, 0);
  assert.equal(result.profiles.Joseph.day.bellReady, true);
  assert.equal(result.profiles.Joseph.day.slept, false);
  assert.equal(result.profiles.Caleb.ageBand, 3);
  assert.equal(result.profiles.Caleb.helpMode, 'guided');
  assert.deepEqual(result.profiles.Asher, freshCityLife().profiles.Asher);
});

test('a stale Asher tab cannot erase Joseph’s museum discoveries or newer preferences', () => {
  const storage = memoryStorage();
  let asher = loadCityLife(storage), joseph = loadCityLife(storage);
  joseph.profiles.Joseph.discovered.push('museum-fossils');
  joseph.profiles.Joseph.ageBand = 7;
  joseph.profiles.Joseph.helpMode = 'guided';
  assert.equal(saveCityLife(storage, joseph, { activeProfile: 'Joseph', preferenceChanges: { ageBand: true, helpMode: true } }).saved, true);
  asher.profiles.Asher.discovered.push('basketball');
  const result = saveCityLife(storage, asher).data;
  assert.deepEqual(result.profiles.Joseph.discovered, ['museum-fossils']);
  assert.deepEqual(result.profiles.Asher.discovered, ['basketball']);
  assert.deepEqual(result.profiles.Caleb.discovered, []);
  assert.equal(result.profiles.Joseph.ageBand, 7);
  assert.equal(result.profiles.Joseph.helpMode, 'guided');
  assert.deepEqual(loadCityLife(storage), result);
});

test('explicit age/help changes affect only the active child, not stale sibling preferences', () => {
  const local = freshCityLife(), stored = freshCityLife();
  local.profiles.Caleb.ageBand = 5;
  local.profiles.Caleb.helpMode = 'balanced';
  stored.profiles.Joseph.ageBand = 7;
  stored.profiles.Joseph.helpMode = 'guided';
  const result = mergeCityLife(local, stored, { activeProfile: 'Caleb', preferenceChanges: { ageBand: true, helpMode: true } });
  assert.equal(result.profiles.Caleb.ageBand, 5);
  assert.equal(result.profiles.Caleb.helpMode, 'balanced');
  assert.equal(result.profiles.Joseph.ageBand, 7);
  assert.equal(result.profiles.Joseph.helpMode, 'guided');
  assert.equal(local.profiles.Joseph.ageBand, 5);
  assert.equal(stored.profiles.Caleb.ageBand, 3);
});

test('two tabs on the same day combine learning and recess without adding overlapping play time', () => {
  const first = freshCityLife(), second = freshCityLife();
  first.profiles.Caleb.day = advanceDayEvent(makeDayState(), { type: 'complete', id: 'classroom' });
  first.profiles.Caleb.day = advanceDayEvent(first.profiles.Caleb.day, { type: 'active-time', seconds: 400 });
  second.profiles.Caleb.day = advanceDayEvent(makeDayState(), { type: 'complete', id: 'recess' });
  second.profiles.Caleb.day = advanceDayEvent(second.profiles.Caleb.day, { type: 'active-time', seconds: 350 });
  const day = mergeCityLife(first, second).profiles.Caleb.day;
  assert.deepEqual(new Set(day.completed), new Set(['classroom', 'recess']));
  assert.equal(day.activeSeconds, 400);
  assert.equal(day.bellReady, true);
  assert.equal(day.rewards.length, 2);
});

test('saving an old day keeps a new day fresh while preserving lifetime discoveries', () => {
  const storage = memoryStorage();
  const oldTab = freshCityLife(), newTab = freshCityLife();
  oldTab.profiles.Asher.day = advanceDayEvent(makeDayState(), { type: 'story' });
  oldTab.profiles.Asher.discovered.push('story');
  newTab.profiles.Asher.day = resetNextDay(makeDayState());
  newTab.profiles.Asher.discovered.push('transport');
  saveCityLife(storage, newTab);
  const result = saveCityLife(storage, oldTab).data.profiles.Asher;
  assert.equal(result.day.day, 2);
  assert.equal(result.day.storyRead, false);
  assert.deepEqual(result.day.completed, []);
  assert.deepEqual(new Set(result.discovered), new Set(['story', 'transport']));
});

test('backup recovers lifetime work after a stale primary overwrite, but primary preferences remain current', () => {
  const storage = memoryStorage(), first = freshCityLife();
  first.profiles.Caleb.discovered.push('zoo-tortoise');
  saveCityLife(storage, first);
  const stale = freshCityLife();
  stale.profiles.Asher.discovered.push('cafe-music');
  stale.profiles.Caleb.ageBand = 5;
  storage.items.set(CITY_LIFE_KEY, JSON.stringify(stale));
  const loaded = loadCityLife(storage);
  assert.deepEqual(loaded.profiles.Caleb.discovered, ['zoo-tortoise']);
  assert.deepEqual(loaded.profiles.Asher.discovered, ['cafe-music']);
  assert.equal(loaded.profiles.Caleb.ageBand, 5);
});

test('save failures retain session work, protect unreadable/future data, and report backup separately', () => {
  const data = freshCityLife();
  data.profiles.Asher.discovered.push('monument');
  for (const storage of [null, { getItem() { throw new Error('blocked'); }, setItem() { assert.fail('must not overwrite unreadable storage'); } }]) {
    const result = saveCityLife(storage, data);
    assert.equal(result.saved, false);
    assert.deepEqual(result.data.profiles.Asher.discovered, ['monument']);
  }
  for (const key of [CITY_LIFE_KEY, CITY_LIFE_BACKUP_KEY]) {
    const storage = memoryStorage();
    storage.items.set(key, '{"version":2,"valuable":"future save"}');
    assert.equal(saveCityLife(storage, data).saved, false);
    assert.equal(storage.writes.length, 0);
  }
  const storage = memoryStorage();
  const normalSet = storage.setItem;
  storage.setItem = (key, value) => { if (key === CITY_LIFE_BACKUP_KEY) throw new Error('quota'); normalSet(key, value); };
  const result = saveCityLife(storage, data);
  assert.equal(result.saved, true);
  assert.equal(result.backupSaved, false);
  assert.deepEqual(loadCityLife(storage).profiles.Asher.discovered, ['monument']);
});

test('unchanged saves do not trigger a storage-event loop', () => {
  const storage = memoryStorage();
  const first = saveCityLife(storage, freshCityLife());
  storage.writes.length = 0;
  const second = saveCityLife(storage, first.data);
  assert.equal(second.saved, true);
  assert.equal(second.backupSaved, true);
  assert.deepEqual(storage.writes, []);
});
