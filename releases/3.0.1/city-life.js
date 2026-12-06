/**
 * Pure, child-paced city days. Nothing here starts a timer or imposes a real
 * deadline. The app supplies active play time, and every suggested visit is
 * optional. Sleep needs a story; starting the next day is an explicit action.
 *
 * Storage schema:
 * {version:1, profiles:{Asher|Joseph|Caleb:{ageBand:3|5|7,
 *   helpMode:'guided'|'balanced'|'independent', discovered:string[],
 *   day:{day:number,seed:number,completed:string[],rewards:string[],
 *     activeSeconds:number,bellReady:boolean,homeworkDone:boolean,
 *     storyRead:boolean,slept:boolean}}}}
 *
 * discovered is a lifetime set. Day completed/rewards are daily sets. A new
 * day clears only daily work. Callers must assign returned immutable state.
 */
import { AGE_BANDS, VALID_DISCOVERY_IDS } from './city-content.js';

export const CITY_LIFE_KEY = 'wonder-city.life.v1';
export const CITY_LIFE_BACKUP_KEY = 'wonder-city.life.v1.backup';
const PROFILE_IDS = Object.keys(AGE_BANDS);
const HELP_MODES = ['guided', 'balanced', 'independent'];
const AGE_VALUES = [3, 5, 7];
const DAILY_IDS = new Set(['classroom', 'recess', ...VALID_DISCOVERY_IDS]);
const DISCOVERY_IDS = new Set(VALID_DISCOVERY_IDS);
const MAX_DAY = 1000000;
const MAX_SECONDS = 86400;
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const finite = (value, fallback = 0) => typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const cleanIds = (values, allowed) => Array.isArray(values) ? [...new Set(values.filter(id => typeof id === 'string' && allowed.has(id)))] : [];
const union = (first, second, allowed) => cleanIds([...first, ...second], allowed);
const future = value => record(value) && Number.isInteger(value.version) && value.version > 1;

export function makeDayState(day = 1) {
  const number = clamp(Math.floor(finite(day, 1)), 1, MAX_DAY);
  return {
    day: number,
    seed: (Math.imul(number, 2654435761) ^ 0x51f15e) >>> 0,
    completed: [], rewards: [], activeSeconds: 0, bellReady: false,
    homeworkDone: false, storyRead: false, slept: false,
  };
}

function cleanDay(value) {
  const result = makeDayState(record(value) ? value.day : 1);
  if (!record(value)) return result;
  result.completed = cleanIds(value.completed, DAILY_IDS);
  result.rewards = cleanIds(value.rewards, DAILY_IDS);
  result.activeSeconds = clamp(finite(value.activeSeconds), 0, MAX_SECONDS);
  result.homeworkDone = value.homeworkDone === true || result.completed.includes('homework');
  result.storyRead = value.storyRead === true || result.completed.includes('story');
  result.slept = value.slept === true && result.storyRead;
  result.bellReady = result.activeSeconds >= 480 || (result.completed.includes('classroom') && result.completed.includes('recess'));
  return result;
}

export function freshCityLife() {
  return { version: 1, profiles: Object.fromEntries(PROFILE_IDS.map(id => [id, {
    ageBand: AGE_BANDS[id],
    helpMode: AGE_BANDS[id] === 3 ? 'guided' : AGE_BANDS[id] === 5 ? 'balanced' : 'independent',
    discovered: [], day: makeDayState(),
  }])) };
}

function cleanCityLife(value) {
  const result = freshCityLife();
  if (!record(value) || value.version !== 1 || !record(value.profiles)) return result;
  for (const id of PROFILE_IDS) {
    const candidate = value.profiles[id];
    if (!record(candidate)) continue;
    const profile = result.profiles[id];
    if (AGE_VALUES.includes(candidate.ageBand)) profile.ageBand = candidate.ageBand;
    if (HELP_MODES.includes(candidate.helpMode)) profile.helpMode = candidate.helpMode;
    profile.discovered = cleanIds(candidate.discovered, DISCOVERY_IDS);
    profile.day = cleanDay(candidate.day);
  }
  return result;
}

/**
 * Accepted events: {type:'complete',id}, {type:'active-time',seconds},
 * {type:'homework'}, {type:'story'}, {type:'sleep'}.
 * Repeated completion never duplicates a daily reward. Events are harmless
 * when malformed. Reading a story is the only prerequisite for sleep.
 */
export function advanceDayEvent(day, event) {
  const next = cleanDay(day);
  if (!record(event)) return next;
  let complete = null;
  if (event.type === 'complete' && DAILY_IDS.has(event.id)) complete = event.id;
  if (event.type === 'homework') complete = 'homework';
  if (event.type === 'story') complete = 'story';
  if (complete) {
    next.completed = union(next.completed, [complete], DAILY_IDS);
    next.rewards = union(next.rewards, [complete], DAILY_IDS);
  }
  if (event.type === 'active-time') next.activeSeconds = clamp(next.activeSeconds + Math.max(0, finite(event.seconds)), 0, MAX_SECONDS);
  if (complete === 'homework') next.homeworkDone = true;
  if (complete === 'story') next.storyRead = true;
  if (event.type === 'sleep' && next.storyRead) next.slept = true;
  return cleanDay(next);
}

/** Clears only the supplied inner day. Lifetime discoveries live outside it. */
export function resetNextDay(day) { return makeDayState(cleanDay(day).day + 1); }

function mergeDays(local, stored) {
  const first = cleanDay(local), second = cleanDay(stored);
  if (first.day !== second.day) return first.day > second.day ? first : second;
  return cleanDay({
    ...first,
    completed: union(second.completed, first.completed, DAILY_IDS),
    rewards: union(second.rewards, first.rewards, DAILY_IDS),
    activeSeconds: Math.max(first.activeSeconds, second.activeSeconds),
    homeworkDone: first.homeworkDone || second.homeworkDone,
    storyRead: first.storyRead || second.storyRead,
    slept: first.slept || second.slept,
  });
}

/**
 * Lifetime discoveries always merge. A later day wins, while two copies of
 * the same day combine completed activities and use the longer play time.
 * Stored age/help preferences win unless explicitly changed for activeProfile:
 * {activeProfile:'Caleb',preferenceChanges:{ageBand:true,helpMode:true}}.
 * This module has no selected-profile field; the main progress module owns it.
 */
export function mergeCityLife(local, stored, options = {}) {
  const next = cleanCityLife(local), previous = cleanCityLife(stored);
  const hasStored = record(stored) && stored.version === 1 && record(stored.profiles);
  const changes = record(options?.preferenceChanges) ? options.preferenceChanges : {};
  const active = PROFILE_IDS.includes(options?.activeProfile) ? options.activeProfile : null;
  for (const id of PROFILE_IDS) {
    const profile = next.profiles[id], older = previous.profiles[id];
    const candidate = hasStored ? stored.profiles[id] : null;
    profile.discovered = union(older.discovered, profile.discovered, DISCOVERY_IDS);
    profile.day = mergeDays(profile.day, older.day);
    if (record(candidate)) {
      if (AGE_VALUES.includes(candidate.ageBand) && !(active === id && changes.ageBand === true)) profile.ageBand = candidate.ageBand;
      if (HELP_MODES.includes(candidate.helpMode) && !(active === id && changes.helpMode === true)) profile.helpMode = candidate.helpMode;
    }
  }
  return next;
}

function browserStorage() { try { return globalThis.localStorage; } catch { return null; } }
function readSnapshot(storage, key) {
  try {
    const raw = storage.getItem(key);
    if (raw === null || raw === undefined) return { readable: true, raw: null, data: null, future: false };
    if (typeof raw !== 'string' || raw.length > 100000) return { readable: false, raw: null, data: null, future: false };
    let parsed = null;
    try { parsed = JSON.parse(raw); } catch { /* A valid session may replace malformed JSON. */ }
    return { readable: true, raw, data: record(parsed) && parsed.version === 1 ? parsed : null, future: future(parsed) };
  } catch { return { readable: false, raw: null, data: null, future: false }; }
}

export function loadCityLife(storage = undefined) {
  try {
    const target = storage === undefined ? browserStorage() : storage;
    if (!target || typeof target.getItem !== 'function') return freshCityLife();
    const primary = readSnapshot(target, CITY_LIFE_KEY), backup = readSnapshot(target, CITY_LIFE_BACKUP_KEY);
    return mergeCityLife(mergeCityLife(freshCityLife(), backup.data), primary.data);
  } catch { return freshCityLife(); }
}

/**
 * Merge before saving so an older tab cannot erase another child's discoveries
 * or roll back a new day. Assign result.data even if persistence is unavailable.
 * saved means the primary write succeeded; backupSaved is best-effort. A failed
 * primary read or an unsupported future version prevents all writes. An
 * unreadable backup is never overwritten. Unchanged saves perform no writes.
 */
export function saveCityLife(storage, data, options = {}) {
  let merged = cleanCityLife(data), backupSaved = false;
  try {
    const target = storage === undefined ? browserStorage() : storage;
    if (future(data) || !target || typeof target.getItem !== 'function' || typeof target.setItem !== 'function') return { saved: false, backupSaved, data: merged };
    const primary = readSnapshot(target, CITY_LIFE_KEY), backup = readSnapshot(target, CITY_LIFE_BACKUP_KEY);
    merged = mergeCityLife(mergeCityLife(merged, backup.data, options), primary.data, options);
    if (!primary.readable || primary.future || backup.future) return { saved: false, backupSaved, data: merged };
    const serialized = JSON.stringify(merged);
    if (backup.readable) {
      try {
        if (backup.raw !== serialized) target.setItem(CITY_LIFE_BACKUP_KEY, serialized);
        backupSaved = true;
      } catch { /* Backup failure does not prevent the primary save. */ }
    }
    if (primary.raw !== serialized) target.setItem(CITY_LIFE_KEY, serialized);
    return { saved: true, backupSaved, data: merged };
  } catch { return { saved: false, backupSaved, data: merged }; }
}

export const DAY_EVENTS = Object.freeze([
  { id: 'stone-clues', title: 'Museum discovery day', description: 'Look for clues in the fossil gallery.', venue: 'museum', discoveryId: 'museum-fossils' },
  { id: 'animal-homes', title: 'Animal homes day', description: 'Find what different animals need at the zoo.', venue: 'zoo', discoveryId: 'zoo-habitats' },
  { id: 'shared-rhythm', title: 'Make a little music', description: 'Try a rhythm with a friend at the cafe.', venue: 'cafe', discoveryId: 'cafe-music' },
  { id: 'listen-together', title: 'A town full of ideas', description: 'Visit city hall and help everyone be heard.', venue: 'cityhall', discoveryId: 'cityhall-listening' },
  { id: 'quiet-watching', title: 'Quiet nature day', description: 'Watch the park birds from a comfortable distance.', venue: 'park', discoveryId: 'park-birds' },
  { id: 'shape-studio', title: 'Patterns and pictures', description: 'Explore the art gallery’s repeating shapes.', venue: 'museum', discoveryId: 'museum-art' },
]);

/** A deterministic optional invitation. It never locks another activity. */
export function dayEventFor(day) {
  const current = cleanDay(day);
  return { ...DAY_EVENTS[(current.day - 1) % DAY_EVENTS.length], day: current.day };
}
