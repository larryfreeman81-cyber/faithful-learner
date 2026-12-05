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
 */
export const STORAGE_KEY = 'wonder-city.progress.v1';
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

export function loadProgress(storage = undefined) {
  try {
    const target = storage === undefined ? browserStorage() : storage;
    if (!target || typeof target.getItem !== 'function') return freshProgress();
    const raw = target.getItem(STORAGE_KEY);
    if (typeof raw !== 'string' || raw.length > 500000) return freshProgress();
    return cleanProgress(JSON.parse(raw));
  } catch {
    return freshProgress();
  }
}

export function saveProgress(storage, data) {
  try {
    const target = storage === undefined ? browserStorage() : storage;
    if (!target || typeof target.setItem !== 'function') return false;
    target.setItem(STORAGE_KEY, JSON.stringify(cleanProgress(data)));
    return true;
  } catch {
    return false;
  }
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
