/** Original, short synthesized music. No media requests, microphones, or loops.
 * Call unlock() from a click/key gesture, then note(), playPattern(), or playTune().
 * Call stop() when leaving an activity, pausing, or switching sound off.
 */
export const KEYBOARD_NOTES = Object.freeze([
  { label: 'C', frequency: 261.6256 }, { label: 'D', frequency: 293.6648 },
  { label: 'E', frequency: 329.6276 }, { label: 'F', frequency: 349.2282 },
  { label: 'G', frequency: 391.9954 }, { label: 'A', frequency: 440 },
  { label: 'B', frequency: 493.8833 }, { label: 'High C', frequency: 523.2511 },
].map(Object.freeze));

const TUNES = Object.freeze({
  sunrise: { label: 'Morning Window', description: 'A gentle, bright tune.', beat: .44, phrases: 4,
    notes: [[0,1],[2,1],[4,1],[2,1],[3,1],[5,1],[4,2],[2,1],[1,1],[0,2]] },
  garden: { label: 'Garden Breeze', description: 'A quiet melody for a growing garden.', beat: .5, phrases: 3,
    notes: [[4,1],[2,1],[3,2],[1,1],[2,1],[0,2],[2,1],[4,1],[3,1],[1,1],[0,2]] },
  city: { label: 'City Steps', description: 'A playful rhythm for a city ride.', beat: .44, phrases: 3,
    notes: [[0,1],[0,1],[2,1],[4,1],[3,1],[2,1],[1,2],[2,1],[3,1],[4,1],[5,1],[4,2],[0,2]] },
  recess: { label: 'Playground Waltz', description: 'A light, skipping melody.', beat: .45, phrases: 4,
    notes: [[2,1],[4,1],[5,1],[4,1],[2,1],[0,1],[1,1],[3,1],[4,1],[2,1],[1,1],[0,2]] },
});

export const CITY_RADIO_STATIONS = Object.freeze(Object.entries(TUNES).map(([id, tune]) => Object.freeze({
  id, label: tune.label, description: tune.description,
  duration: tune.notes.reduce((sum, [,beats]) => sum + beats * tune.beat, 0) * tune.phrases + (tune.phrases - 1) * .4,
})));

export function createCityAudio({ getEnabled = () => true } = {}) {
  let context = null, master = null, disposed = false, unlocking = null;
  let lastTune = null;
  const voices = new Set();
  function enabled() {
    try { return !disposed && Boolean(getEnabled()); } catch { return false; }
  }
  function stop() {
    const count = voices.size;
    for (const voice of voices) {
      try { voice.gain.gain.cancelScheduledValues(context?.currentTime || 0); voice.gain.gain.setValueAtTime(0, context?.currentTime || 0); } catch { /* A closed device is already quiet. */ }
      try { voice.oscillator.stop(context?.currentTime || 0); } catch { /* A note may have ended already. */ }
      try { voice.oscillator.disconnect(); voice.gain.disconnect(); } catch { /* Disconnected nodes are harmless. */ }
      voice.oscillator.onended = null;
    }
    voices.clear(); lastTune = null;
    return count;
  }
  function allowed() {
    if (!enabled()) { stop(); return false; }
    return Boolean(context && master && context.state === 'running');
  }
  async function unlock() {
    if (!enabled()) { stop(); return false; }
    if (unlocking) return unlocking;
    // The API deliberately never constructs/resumes a context from a timer.
    // Its caller owns the user-gesture boundary.
    try {
      if (!context) {
        const Audio = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
        if (!Audio) return false;
        context = new Audio();
        master = context.createGain(); master.gain.value = .18; master.connect(context.destination);
      }
      if (context.state === 'closed') return false;
      if (context.state === 'running') return true;
      unlocking = Promise.resolve(context.resume()).then(() => enabled() && context.state === 'running').catch(() => false).finally(() => { unlocking = null; });
      return await unlocking;
    } catch { return false; }
  }
  function schedule(index, when, duration, volume = .22, waveform = 'sine') {
    const key = KEYBOARD_NOTES[index];
    if (!key || !allowed()) return false;
    // Bound simultaneous/future notes even if a caller repeatedly presses a key.
    while (voices.size >= 48) {
      const oldest = voices.values().next().value;
      try { oldest.oscillator.stop(); oldest.oscillator.disconnect(); oldest.gain.disconnect(); } catch {}
      oldest.oscillator.onended = null; voices.delete(oldest);
    }
    let voice;
    try {
      const oscillator = context.createOscillator(), gain = context.createGain();
      voice = { oscillator, gain }; voices.add(voice);
      oscillator.type = waveform; oscillator.frequency.setValueAtTime(key.frequency, when);
      gain.gain.setValueAtTime(.0001, when);
      gain.gain.linearRampToValueAtTime(volume, when + .018);
      gain.gain.exponentialRampToValueAtTime(.0001, when + duration);
      oscillator.connect(gain); gain.connect(master);
      oscillator.onended = () => {
        voices.delete(voice);
        try { oscillator.disconnect(); gain.disconnect(); } catch {}
        if (!voices.size) lastTune = null;
      };
      oscillator.start(when); oscillator.stop(when + duration + .035);
      return true;
    } catch {
      if (voice) {
        voices.delete(voice);
        try { voice.oscillator.stop(); voice.oscillator.disconnect(); voice.gain.disconnect(); } catch {}
      }
      return false;
    }
  }
  function note(index, duration = .38) {
    if (!Number.isInteger(index) || index < 0 || index >= KEYBOARD_NOTES.length || !allowed()) return false;
    const length = Number.isFinite(duration) ? Math.min(2, Math.max(.08, duration)) : .38;
    return schedule(index, context.currentTime + .01, length);
  }
  function playPattern(indices) {
    if (!Array.isArray(indices) || !indices.length || indices.length > 24 || indices.some(i => !Number.isInteger(i) || !KEYBOARD_NOTES[i]) || !allowed()) return false;
    stop();
    const start = context.currentTime + .035;
    return indices.map((index, i) => schedule(index, start + i * .46, .36)).every(Boolean);
  }
  function playTune(name) {
    const tune = Object.hasOwn(TUNES,name) ? TUNES[name] : null;
    if (!tune || !allowed()) return false;
    stop(); lastTune = name;
    let when = context.currentTime + .035;
    let result = true;
    // A short A/A'/A/cadence arrangement fills one city ride. Everything is
    // scheduled on the audio clock: no intervals, background loops, or fetches.
    // At most 48 notes are created, so scheduling the ending cannot cut the start.
    for (let phrase = 0; phrase < tune.phrases; phrase++) {
      for (const [n, [index, beats]] of tune.notes.entries()) {
        const last = phrase === tune.phrases - 1 && n === tune.notes.length - 1;
        const volume = phrase === tune.phrases - 1 ? .13 : phrase % 2 ? .15 : .17;
        result = schedule(index, when, Math.max(.16, tune.beat * beats * (last ? .98 : .88)), volume, phrase % 2 ? 'sine' : 'triangle') && result;
        when += beats * tune.beat;
      }
      if (phrase + 1 < tune.phrases) when += .4;
    }
    return result;
  }
  function bell() {
    if (!allowed()) return false;
    stop();
    const start = context.currentTime + .02;
    return schedule(4, start, .55, .2) && schedule(7, start + .17, .8, .15);
  }
  async function dispose() {
    disposed = true; stop();
    try { master?.disconnect(); await context?.close(); } catch { /* The device may already be closed. */ }
    master = null; context = null; return true;
  }
  return {
    unlock, note, playTune, playPattern, bell, stop, dispose,
    get playing() { return voices.size > 0; },
    get tune() { return lastTune; },
  };
}
