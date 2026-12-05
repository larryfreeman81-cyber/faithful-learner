/**
 * Pure movement/progress helpers. No timers, scene objects, or browser startup.
 *
 * Saved schema:
 * { version: 1, selectedProfile: 'Asher'|'Joseph'|'Caleb', soundEnabled: boolean,
 *   profiles: { [name]: { difficulty: 'starter'|'explorer',
 *     completedQuestions: string[], stamps: string[], stars: number,
 *     visitedDestinations: ('square'|'academy'|'park'|'library'|'riverside')[] } } }
 *
 * Awards return a new, validated progress object. Each unique question or stamp
 * is worth one star. Stars are derived from the unique IDs, never trusted from
 * stored data. Caller must assign the returned object and then save it.
 *
 * persistProgress merges earned progress with the latest stored copy before
 * writing. Assign its returned progress to refresh the tab's snapshot. A reward
 * save never changes preferences; explicitly flag a preference when the user
 * changes it. This prevents an older tab from undoing another child's work or
 * a newer sound/learning-level selection.
 */
export const STORAGE_KEY = 'wonder-city.progress.v1';
export const BACKUP_STORAGE_KEY = 'wonder-city.progress.v1.backup';
const PROFILE_IDS = ['Asher', 'Joseph', 'Caleb'];
const DESTINATION_IDS = ['square', 'academy', 'park', 'library', 'riverside'];
const MAX_AWARDS = 512;
const EPSILON = 1e-7;

const finite = (value, fallback = 0) => typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const validId = value => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,95}$/.test(value);

function cleanIds(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(validId))].slice(0, MAX_AWARDS);
}

export function freshProgress() {
  return {
    version: 1,
    selectedProfile: 'Asher',
    soundEnabled: true,
    profiles: Object.fromEntries(PROFILE_IDS.map(id => [id, {
      difficulty: 'starter', completedQuestions: [], stamps: [], stars: 0, visitedDestinations: [],
    }])),
  };
}

function cleanProgress(value) {
  const result = freshProgress();
  if (!record(value) || value.version !== 1) return result;
  if (PROFILE_IDS.includes(value.selectedProfile)) result.selectedProfile = value.selectedProfile;
  if (typeof value.soundEnabled === 'boolean') result.soundEnabled = value.soundEnabled;
  if (!record(value.profiles)) return result;
  for (const id of PROFILE_IDS) {
    const candidate = value.profiles[id];
    if (!record(candidate)) continue;
    const profile = result.profiles[id];
    if (candidate.difficulty === 'explorer') profile.difficulty = 'explorer';
    profile.completedQuestions = cleanIds(candidate.completedQuestions);
    profile.stamps = cleanIds(candidate.stamps);
    profile.visitedDestinations = cleanIds(candidate.visitedDestinations).filter(id => DESTINATION_IDS.includes(id)).slice(0, 5);
    profile.stars = profile.completedQuestions.length + profile.stamps.length;
  }
  return result;
}

function browserStorage() {
  // Even reading localStorage can throw in a blocked or sandboxed browser.
  try { return globalThis.localStorage; } catch { return null; }
}

function readSnapshot(storage, key) {
  try {
    const raw = storage.getItem(key);
    if (raw === null || raw === undefined) return { readable: true, raw: null, data: null, future: false };
    if (typeof raw !== 'string' || raw.length > 500000) return { readable: false, raw: null, data: null, future: false };
    let data = null;
    try { data = JSON.parse(raw); } catch { /* A usable session or backup can replace malformed JSON. */ }
    const future = record(data) && Number.isInteger(data.version) && data.version > 1;
    return { readable: true, raw, data: record(data) && data.version === 1 ? data : null, future };
  } catch {
    return { readable: false, raw: null, data: null, future: false };
  }
}

export function loadProgress(storage = undefined) {
  try {
    const target = storage === undefined ? browserStorage() : storage;
    if (!target || typeof target.getItem !== 'function') return freshProgress();
    const primary = readSnapshot(target, STORAGE_KEY), backup = readSnapshot(target, BACKUP_STORAGE_KEY);
    // An open pre-2.1 tab only knows the primary key and may overwrite it with
    // an old snapshot. The untouched backup restores earned progress on load.
    // Primary preferences remain authoritative, including a deliberate change
    // made in the older game. Only earned progress is combined monotonically.
    return mergeProgress(mergeProgress(freshProgress(), backup.data), primary.data);
  } catch {
    return freshProgress();
  }
}

/**
 * Immutable union of earned progress, with explicit preference-change intent.
 *
 * options: { activeProfile?: 'Asher'|'Joseph'|'Caleb', preferenceChanges?: {
 *   selectedProfile?: boolean, soundEnabled?: boolean, difficulty?: boolean
 * } }
 *
 * Stored preferences win unless flagged here. Difficulty changes apply only to
 * activeProfile; stale copies of the other profiles cannot change their levels.
 * Missing/corrupt stored preferences leave the valid local setting intact.
 */
export function mergeProgress(local, stored, options = {}) {
  const result = cleanProgress(local), remote = cleanProgress(stored);
  const hasRemote = record(stored) && stored.version === 1;
  const changes = record(options?.preferenceChanges) ? options.preferenceChanges : {};
  const activeProfile = PROFILE_IDS.includes(options?.activeProfile) ? options.activeProfile : result.selectedProfile;
  if (hasRemote) {
    if (changes.selectedProfile !== true && PROFILE_IDS.includes(stored.selectedProfile)) result.selectedProfile = stored.selectedProfile;
    if (changes.soundEnabled !== true && typeof stored.soundEnabled === 'boolean') result.soundEnabled = stored.soundEnabled;
  }
  for (const id of PROFILE_IDS) {
    const profile = result.profiles[id], previous = remote.profiles[id];
    const storedProfile = hasRemote && record(stored.profiles) ? stored.profiles[id] : null;
    if (record(storedProfile) && ['starter', 'explorer'].includes(storedProfile.difficulty) && !(changes.difficulty === true && id === activeProfile)) {
      profile.difficulty = storedProfile.difficulty;
    }
    // Keep already stored IDs first if corrupt data has filled the safety cap.
    // Real game content is well below this cap (48 questions and six stamps).
    profile.completedQuestions = cleanIds([...previous.completedQuestions, ...profile.completedQuestions]);
    profile.stamps = cleanIds([...previous.stamps, ...profile.stamps]);
    profile.visitedDestinations = [...new Set([...previous.visitedDestinations, ...profile.visitedDestinations])];
    profile.stars = profile.completedQuestions.length + profile.stamps.length;
  }
  return result;
}

/**
 * Save while preserving work earned by other tabs, including older releases.
 * Returns {saved, backupSaved, progress}. saved means the primary save succeeded.
 * The extra backup is best-effort: its failure does not invalidate a successful
 * primary write. Even if writes fail, progress retains the session's work.
 * A failed primary read prevents all writes; an unreadable backup is never
 * overwritten. Unsupported future formats in either key prevent all writes.
 *
 * A storage event can supply another tab's snapshot to mergeProgress. Merge
 * that event snapshot into memory before persisting again, so two tabs that
 * wrote in the same instant also converge without discarding either award.
 */
export function persistProgress(storage, data, options = {}) {
  let merged = cleanProgress(data);
  let backupSaved = false;
  try {
    const target = storage === undefined ? browserStorage() : storage;
    if (!target || typeof target.getItem !== 'function' || typeof target.setItem !== 'function') return { saved: false, backupSaved, progress: merged };
    const primary = readSnapshot(target, STORAGE_KEY), backup = readSnapshot(target, BACKUP_STORAGE_KEY);
    merged = mergeProgress(mergeProgress(merged, backup.data, options), primary.data, options);
    if (!primary.readable || primary.future || backup.future) return { saved: false, backupSaved, progress: merged };
    const serialized = JSON.stringify(merged);
    if (backup.readable) {
      try {
        if (serialized !== backup.raw) target.setItem(BACKUP_STORAGE_KEY, serialized);
        backupSaved = true;
      } catch { /* A full/blocked backup must not prevent a primary save. */ }
    }
    // Unchanged snapshots do not generate repeating storage events.
    if (serialized !== primary.raw) target.setItem(STORAGE_KEY, serialized);
    return { saved: true, backupSaved, progress: merged };
  } catch {
    return { saved: false, backupSaved, progress: merged };
  }
}

/** Boolean compatibility wrapper; new callers should use persistProgress. */
export function saveProgress(storage, data, options = {}) {
  return persistProgress(storage, data, options).saved;
}

function award(data, profileId, id, listName) {
  const next = cleanProgress(data);
  if (!PROFILE_IDS.includes(profileId) || !validId(id)) return next;
  const profile = next.profiles[profileId];
  if (!profile[listName].includes(id) && profile[listName].length < MAX_AWARDS) {
    profile[listName].push(id);
  }
  profile.stars = profile.completedQuestions.length + profile.stamps.length;
  return next;
}

export function awardStamp(data, profile, id) {
  return award(data, profile, id, 'stamps');
}

export function completeQuestion(data, profile, id) {
  return award(data, profile, id, 'completedQuestions');
}

/** Preserve analog input below unit length and cap diagonal/full input at one. */
export function normalizeMovement(x, z) {
  x = finite(x); z = finite(z);
  const length = Math.hypot(x, z);
  if (length > 1) return { x: x / length, z: z / length };
  return { x, z };
}

/**
 * Initial state: {height:0, velocity:0, grounded:true}.
 * request is a jump press, not a continuously held key. An airborne press does
 * not restart the jump. Delta is capped to prevent huge tab-resume steps.
 */
export function stepJump(state, dt, request = false) {
  let height = Math.max(0, finite(state?.height));
  let velocity = finite(state?.velocity);
  let grounded = height <= EPSILON && state?.grounded !== false;
  const delta = clamp(finite(dt), 0, 0.1);
  if (grounded) { height = 0; velocity = 0; }
  if (request && grounded) { velocity = 7.4; grounded = false; }
  if (!grounded && delta > 0) {
    height += velocity * delta - 10 * delta * delta;
    velocity -= 20 * delta;
    if (height <= 0) { height = 0; velocity = 0; grounded = true; }
  }
  return { height, velocity, grounded };
}

function boxFrom(value) {
  if (!record(value)) return null;
  if ([value.minX, value.maxX, value.minZ, value.maxZ].every(Number.isFinite)) {
    return {
      minX: Math.min(value.minX, value.maxX), maxX: Math.max(value.minX, value.maxX),
      minZ: Math.min(value.minZ, value.maxZ), maxZ: Math.max(value.minZ, value.maxZ),
    };
  }
  if ([value.x, value.z, value.w, value.d].every(Number.isFinite) && value.w >= 0 && value.d >= 0) {
    return { minX: value.x - value.w / 2, maxX: value.x + value.w / 2,
      minZ: value.z - value.d / 2, maxZ: value.z + value.d / 2 };
  }
  return null;
}

function boundAxis(value, low, high, radius) {
  const start = low + radius, end = high - radius;
  return start > end ? (low + high) / 2 : clamp(value, start, end);
}

/**
 * Move a player on the X/Z plane, resolving X then Z to slide along walls.
 * Collider/bounds formats: {minX,maxX,minZ,maxZ} or centered {x,z,w,d}.
 * Swept axis checks prevent tunneling through a wall on a large movement step.
 * Radius expands each obstacle; bounds contain the entire player footprint.
 */
export function moveWithCollisions(position, dx, dz, colliders = [], bounds = undefined, radius = 0.75) {
  radius = clamp(finite(radius, 0.75), 0, 10);
  let x = finite(position?.x), z = finite(position?.z);
  dx = finite(dx); dz = finite(dz);
  const boundary = boxFrom(bounds);
  const boxes = (Array.isArray(colliders) ? colliders : []).map(boxFrom).filter(Boolean).map(box => ({
    minX: box.minX - radius, maxX: box.maxX + radius,
    minZ: box.minZ - radius, maxZ: box.maxZ + radius,
  }));
  if (boundary) {
    x = boundAxis(x, boundary.minX, boundary.maxX, radius);
    z = boundAxis(z, boundary.minZ, boundary.maxZ, radius);
  }
  let nextX = x + dx;
  if (boundary) nextX = boundAxis(nextX, boundary.minX, boundary.maxX, radius);
  for (const box of boxes) {
    if (z <= box.minZ + EPSILON || z >= box.maxZ - EPSILON) continue;
    if (dx > 0 && x <= box.minX + EPSILON && nextX > box.minX) nextX = box.minX;
    if (dx < 0 && x >= box.maxX - EPSILON && nextX < box.maxX) nextX = box.maxX;
  }
  let nextZ = z + dz;
  if (boundary) nextZ = boundAxis(nextZ, boundary.minZ, boundary.maxZ, radius);
  for (const box of boxes) {
    if (nextX <= box.minX + EPSILON || nextX >= box.maxX - EPSILON) continue;
    if (dz > 0 && z <= box.minZ + EPSILON && nextZ > box.minZ) nextZ = box.minZ;
    if (dz < 0 && z >= box.maxZ - EPSILON && nextZ < box.maxZ) nextZ = box.maxZ;
  }
  return { x: nextX, z: nextZ };
}
