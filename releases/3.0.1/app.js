import * as THREE from './vendor/three.module.min.js';
import { PROFILES, SUBJECTS, LESSONS } from './content.js?v=2.1.0';
import { STORAGE_KEY, loadProgress, persistProgress, mergeProgress, awardStamp, completeQuestion, normalizeMovement, stepJump, moveWithCollisions } from './core.js?v=2.1.0';
import { createWorld } from './world.js?v=2.1.0';
import { createChild, createTeacher, createAxel } from './characters.js?v=2.1.0';
import { createRenderer } from './renderer.js?v=2.1.0';
import { findPath } from './navigation.js?v=2.1.0';
import { chooseLessonQuestions, questionReadout } from './learning.js?v=2.1.0';
import { getLessonVisual, getLessonHint } from './lesson-visuals.js?v=2.1.0';
import { createPopulation } from './population.js';
import { createCityAudio } from './audio.js';
import { createAdventure } from './adventure.js';

const VERSION = '3.0.1';
const $ = selector => document.querySelector(selector);
const iconPaths = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/><path d="M8 7V3h3"/>',
  star: '<path d="m12 2.8 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 9.6l6.5-.9z"/>',
  map: '<path d="m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15M15 6v15"/>',
  sound: '<path d="M11 4 6 8H3v8h3l5 4zM15 8c2 2 2 6 0 8M18 5c4 4 4 10 0 14"/>',
  mute: '<path d="M11 4 6 8H3v8h3l5 4zM16 9l5 6M21 9l-5 6"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  jump: '<path d="M12 20V4M5 11l7-7 7 7M4 20h4M16 20h4"/>',
  hand: '<path d="M8 12V5a2 2 0 0 1 4 0v6-8a2 2 0 0 1 4 0v8-5a2 2 0 0 1 4 0v9c0 4-3 7-7 7-3 0-4-2-5-3l-4-5c-1-2 1-4 3-2l1 1"/>',
  book: '<path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1zM12 5v15"/>',
  leaf: '<path d="M20 3C8 2 2 8 5 15s15 6 15-12zM4 21l11-12"/>',
  flag: '<path d="M5 21V3c5-4 9 4 14 0v10c-5 4-9-4-14 0"/>',
  water: '<path d="M12 3c-2 4-7 8-7 12a7 7 0 0 0 14 0c0-4-5-8-7-12zM8 15a4 4 0 0 0 4 4"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6z"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  play: '<path d="m8 4 12 8-12 8z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 8a3 3 0 0 1 6 0c0 2-3 2-3 4M12 16h.01"/>',
};
function icon(name) { return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] || iconPaths.star}</svg>`; }
function applyIcons(parent = document) { parent.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon)); }
const axelSVG = '<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="38" fill="#f6dfe3"/><g fill="#dc8aa6"><path d="M24 28 10 17l2 12-8 3 19 8M22 39 6 39l5 10-6 5 20-3M56 28 70 17l-2 12 8 3-19 8M58 39l16 0-5 10 6 5-20-3"/></g><ellipse cx="40" cy="41" rx="24" ry="21" fill="#f1bbcc"/><ellipse cx="31" cy="39" rx="3.4" ry="4.2" fill="#314a50"/><ellipse cx="49" cy="39" rx="3.4" ry="4.2" fill="#314a50"/><circle cx="30" cy="38" r="1" fill="white"/><circle cx="48" cy="38" r="1" fill="white"/><path d="M35 47q5 5 10 0" fill="none" stroke="#9c566f" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="25" cy="46" rx="4" ry="2" fill="#eaa1b8"/><ellipse cx="55" cy="46" rx="4" ry="2" fill="#eaa1b8"/></svg>';
function avatarSVG(color) { return `<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="40" fill="#e5ecd6"/><path d="M12 80V68c0-16 56-16 56 0v12" fill="${color}"/><rect x="34" y="49" width="12" height="14" rx="5" fill="#b97d56"/><ellipse cx="40" cy="33" rx="21" ry="25" fill="#bc825a"/><ellipse cx="20" cy="36" rx="4" ry="6" fill="#bc825a"/><ellipse cx="60" cy="36" rx="4" ry="6" fill="#bc825a"/><path d="M19 31C13 3 63 0 62 30l-7-10-8 4-11-7-14 13" fill="#343134"/><ellipse cx="32" cy="34" rx="3" ry="4" fill="#fff8e9"/><ellipse cx="48" cy="34" rx="3" ry="4" fill="#fff8e9"/><circle cx="32" cy="35" r="2" fill="#303537"/><circle cx="48" cy="35" r="2" fill="#303537"/><path d="M34 45q6 5 12 0" fill="none" stroke="#784735" stroke-width="2.2" stroke-linecap="round"/><path d="M25 65v15M55 65v15" stroke="#f9efc5" stroke-width="4"/></svg>`; }
applyIcons();
document.querySelectorAll('.axel-portrait').forEach(el => el.innerHTML = axelSVG);

// Device previews use separate saved data so testing never changes a child's
// real passport. Normal production links always use the original save key.
const testing = location.pathname.endsWith('/next.html') && new URLSearchParams(location.search).get('preview') === '1';
const progressStorage = testing ? { getItem: key => localStorage.getItem('preview.' + key), setItem: (key,value) => localStorage.setItem('preview.' + key,value) } : undefined;
const progressKey = (testing ? 'preview.' : '') + STORAGE_KEY;
let progress = loadProgress(progressStorage);
let selected = progress.selectedProfile;
let started = false, ready = false, queuedProfile = null, welcomeLevelChanged = false;
let mode = 'city', position = { x: 0, z: 18 }, jump = { height: 0, velocity: 0, grounded: true };
let elapsed = 0, lastTime = 0, lastDraw = 0, lastHUD = 0, heading = 0;
let dialogKind = '', activity = '', ride = null, lesson = null, lessonGeneration = 0;
let speakingUntil = 0, lastSpeech = '', toastTimer = 0, transitioning = false, speechToken = 0;
let ringSet = new Set(), watered = new Set(), nearest = null;
let autoPath = [], walkMarker = null, autoRing = null, autoPlant = null;
let adventure = null, characterLift = 0;
const originalDestinations = ['square','academy','park','library','riverside'];
const isIndoor = () => !['city','recess','zoo'].includes(mode);
const previousLessons = new Map(), lessonDrafts = new Map(), activityDrafts = new Map();
const visited = new Set();
const input = { left: false, right: false, up: false, down: false, jump: false };
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const dialog = $('#dialog');
const stamps = [
  { id: 'academy', title: 'Thoughtful Learner', text: 'Finish a three-question lesson.', icon: 'book' },
  { id: 'recess', title: 'Playground Explorer', text: 'Find all eight playground rings.', icon: 'flag' },
  { id: 'garden', title: 'Garden Helper', text: 'Water all four growing plants.', icon: 'leaf' },
  { id: 'library', title: 'Story Seeker', text: 'Read and learn at the library.', icon: 'book' },
  { id: 'riverside', title: 'River Discoverer', text: 'Discover the river and its bridges.', icon: 'water' },
  { id: 'explorer', title: 'City Adventurer', text: 'Visit all five city destinations.', icon: 'compass' },
];

function profile() { return progress.profiles[selected]; }
function persist(preferenceChanges = {}) {
  const wasSoundOn = progress.soundEnabled;
  const result = persistProgress(progressStorage, progress, { activeProfile:selected, preferenceChanges });
  progress = result.progress;
  const saved = result.saved;
  profile().visitedDestinations.forEach(id => visited.add(id));
  if (wasSoundOn && !progress.soundEnabled) stopSpeech();
  syncSound();
  $('#save-note').textContent = saved ? 'Progress saved on this device' : 'Progress lasts for this visit · saving is unavailable';
  $('#star-count').textContent = profile().stars + (adventure?.starBonus || 0);
}
function toast(message) {
  clearTimeout(toastTimer); $('#toast').textContent = message; $('#toast').hidden = false;
  toastTimer = setTimeout(() => $('#toast').hidden = true, 3600);
}
function stopSpeech() {
  speakingUntil = 0; speechToken++;
  try { window.speechSynthesis?.cancel(); } catch { /* Captions remain available. */ }
}
function speak(message) {
  lastSpeech = message; stopSpeech();
  if (!progress.soundEnabled || !('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return;
  try {
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = 'en-US'; utterance.rate = .88; utterance.pitch = 1.05;
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find(v => /^en(-|_)/i.test(v.lang) && v.localService) || voices.find(v => /^en/i.test(v.lang));
    if (voice) utterance.voice = voice;
    const token = speechToken;
    utterance.onstart = () => { if (token === speechToken) speakingUntil = performance.now() + Math.min(60000, message.length * 100); };
    utterance.onend = utterance.onerror = () => { if (token === speechToken) speakingUntil = 0; };
    window.speechSynthesis.speak(utterance);
  } catch { speakingUntil = 0; }
}
function say(message, aloud = false) {
  $('#axel-message').textContent = message;
  if (aloud) speak(message); else lastSpeech = message;
}
function award(id, announce = true) {
  const had = profile().stamps.includes(id);
  progress = awardStamp(progress, selected, id); persist(); updateMission();
  if (!had && announce) toast(`Passport stamp earned: ${stamps.find(s => s.id === id)?.title || id}!`);
  return !had;
}
function resetInput() {
  Object.keys(input).forEach(key => input[key] = false);
  autoPath = []; autoRing = null; autoPlant = null; if (walkMarker) walkMarker.visible = false;
  document.querySelectorAll('[data-move]').forEach(b => b.classList.remove('held'));
}
function renderProfiles() {
  $('#explorer-choices').replaceChildren();
  for (const p of PROFILES) {
    const b = document.createElement('button'); b.className = 'explorer-card'; b.dataset.profile = p.id;
    b.setAttribute('aria-label', `Play as ${p.id}`);
    const cityProfile=adventure?.profileSummary(p.id);const count=progress.profiles[p.id].stars+(cityProfile?.stars||0);const age=cityProfile?.age||({Asher:7,Joseph:5,Caleb:3}[p.id]);
    b.innerHTML = `<span class="avatar">${avatarSVG(p.color)}</span><strong>${p.id}</strong><small>${age===3?'Picture play':age===5?'Growing explorer':'Independent explorer'} · ${age}</small><small>${count ? `${count} stars · continue` : 'Start exploring'}</small>`;
    b.onclick = () => startGame(p.id); $('#explorer-choices').append(b);
  }
}
$('#welcome-difficulty').value = profile().difficulty;
$('#welcome-difficulty').addEventListener('change', () => welcomeLevelChanged = true);
renderProfiles();

// A local engine and a working Canvas renderer keep startup independent of a CDN
// and of whether this device supports hardware-accelerated WebGL.
$('#loading-status').textContent = 'Building streets, school, and playground…';
await new Promise(resolve => requestAnimationFrame(resolve));
const engine = createRenderer($('#world'), { forceCompatibility: new URLSearchParams(location.search).get('view') === 'compatibility' });
const scene = new THREE.Scene(); scene.background = new THREE.Color('#c8e5e7'); scene.fog = new THREE.Fog('#c8e5e7', 180, 480);
const camera = new THREE.OrthographicCamera(-40, 40, 30, -30, .1, 1200);
const hemi = new THREE.HemisphereLight('#fff9e8', '#8ca87c', 2.0); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff0d2', 2.25); sun.position.set(-45, 80, 40); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); sun.shadow.camera.left = -65; sun.shadow.camera.right = 65; sun.shadow.camera.top = 65; sun.shadow.camera.bottom = -65; sun.shadow.camera.near = 1; sun.shadow.camera.far = 220; sun.shadow.bias = -.0006; sun.shadow.normalBias = .06;
scene.add(sun, sun.target);
const world = createWorld(); scene.add(world.root);
const population = createPopulation(world,{seed:20261206});
const cityAudio = createCityAudio({getEnabled:()=>progress.soundEnabled});
const player = createChild({ shirt: PROFILES.find(p => p.id === selected).color }); scene.add(player.root);
const axel = createAxel(); axel.root.scale.setScalar(.86); scene.add(axel.root);
const teacher = createTeacher(); teacher.root.position.set(0, .25, -13); world.scenes.classroom.add(teacher.root);
const children = [];
for (let i = 0; i < 6; i++) {
  const child = createChild({ shirt: ['#e6b34d','#7babc9','#b69acb','#d6927d','#8bb084','#79b4ae'][i], skin: ['#b87a50','#8b5739','#e0b18c'][i % 3], hair: ['#343137','#533b2d','#322a26'][i % 3], scale: .82 });
  child.root.position.set(i % 2 ? 10 : -10, .68, -1.6 + Math.floor(i / 2) * 7); child.root.rotation.y = Math.PI;
  child.animate({ time: 0, dt: 0, seated: true }); world.scenes.classroom.add(child.root); children.push(child);
}
// A friendly student in the hall points children toward the classroom.
const hallFriend = createChild({ shirt: '#b39ccf', scale: .9 }); hallFriend.root.position.set(-6, 0, -12); hallFriend.root.rotation.y = .2; world.scenes.hallway.add(hallFriend.root);
// Ground contact remains easy to read even without WebGL shadows.
function groundShadow(radius, opacity) {
  const material = new THREE.MeshBasicMaterial({ color: '#244f49', transparent: true, opacity, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 20), material); mesh.rotation.x = -Math.PI / 2; mesh.position.y = .32; scene.add(mesh); return mesh;
}
const playerShadow = groundShadow(1.15, .15), axelShadow = groundShadow(.7, .12);
walkMarker = new THREE.Mesh(new THREE.RingGeometry(.85,1.12,28),new THREE.MeshBasicMaterial({color:'#fff6d1',side:THREE.DoubleSide,transparent:true,opacity:.9,depthWrite:false}));
walkMarker.rotation.x = -Math.PI/2; walkMarker.visible = false; scene.add(walkMarker);
const ray = new THREE.Raycaster(), target = new THREE.Vector3(), desiredCamera = new THREE.Vector3(), cameraTarget = new THREE.Vector3(0, 2, 10);
const fadeMaterials = new Map();
for (const group of world.occluders) {
  const mats = new Set(); group.traverse(o => { if (o.isMesh && !Array.isArray(o.material)) { mats.add(o.material); o.material.transparent = true; } });
  fadeMaterials.set(group, mats);
}
let cameraSnap = true;
function resize() {
  const width = innerWidth, height = innerHeight;
  const viewHeight = !started ? (width < 620 ? 80 : 87) : (mode === 'city' ? (width < 620 ? 48 : 45) : mode === 'recess' ? 46 : mode==='zoo'?48:mode==='museum'?40:35);
  camera.left = -viewHeight * width / height / 2; camera.right = -camera.left; camera.top = viewHeight / 2; camera.bottom = -camera.top; camera.updateProjectionMatrix();
  engine.setSize(width, height);
}
addEventListener('resize', resize); resize();

function openDialog(kind, title, content, eyebrow = 'WONDER CITY') {
  resetInput(); stopSpeech(); dialogKind = kind;
  dialog.classList.toggle('lesson-dialog', kind === 'lesson');
  $('#dialog-title').textContent = title; $('#dialog-eyebrow').textContent = eyebrow; $('#dialog-content').innerHTML = content;
  applyIcons(dialog); if (!dialog.open) dialog.showModal();
  // Replacing a question or menu must not keep the previous panel's scroll.
  dialog.scrollTop = 0;
  $('#dialog-close').focus({ preventScroll: true });
}
function closeDialog() {
  const closingKind=dialogKind;
  if (lesson && dialogKind === 'lesson') lessonDrafts.set(selected, lesson);
  resetInput(); stopSpeech(); lessonGeneration++;
  if (dialog.open) dialog.close(); dialogKind = ''; lesson = null;
  adventure?.onDialogClosed(closingKind);
  $('#world').focus({ preventScroll: true });
}
$('#dialog-close').onclick = closeDialog;
dialog.addEventListener('cancel', event => { event.preventDefault(); closeDialog(); });
// All closure goes through closeDialog (including Escape above). A queued native
// close event must not cancel a route or speech started by the menu's choice.

function startGame(name) {
  if (!ready) { queuedProfile = name; $('#loading-status').textContent = `Getting ready for ${name}…`; return; }
  closeDialog(); selected = name; progress.selectedProfile = name;
  cityAudio.unlock(); adventure?.onStart(name);
  if (welcomeLevelChanged) profile().difficulty = $('#welcome-difficulty').value;
  persist({ selectedProfile:true, difficulty:welcomeLevelChanged }); welcomeLevelChanged = false;
  const draft = activityDrafts.get(name);
  started = true; activity = ''; ringSet = new Set(draft?.rings || []); watered = new Set(draft?.plants || []); visited.clear();
  (profile().visitedDestinations || []).forEach(id => visited.add(id));
  world.rings.forEach(r => r.mesh.visible = !ringSet.has(r.id)); world.plants.forEach(p => { p.mesh.scale.setScalar(1); p.bloom.scale.setScalar(watered.has(p.id) ? 1.35 : 1); });
  player.setShirt(PROFILES.find(p => p.id === name).color);
  $('#welcome').hidden = true; $('#hud').hidden = false; $('#child-name').textContent = name;
  changeMode('city', world.spawns.city, true);
  say(adventure?.age===3?`Hello, ${name}! I’m Axel. Tap a picture in Places, or tap the path to walk with me.`:`Welcome, ${name}! I’m Axel. Tap Places to find school, the museum, the zoo, or home. Your whole city day is ready.`, true);
  syncSound(); updateMission();
}
function changeMode(next, spawn = world.spawns[next], immediate = false) {
  closeDialog(); resetInput(); stopSpeech(); ride = null; transitioning = false;
  mode = next; position = { x: spawn.x, z: spawn.z }; jump = { height: 0, velocity: 0, grounded: true }; heading = Math.PI;
  characterLift=0;population.setCompanion?.(null);
  for (const [name, group] of Object.entries(world.scenes)) group.visible = name === next;
  cameraSnap = true; player.root.visible = true; axel.root.visible = true;
  activity = next === 'recess' ? 'rings' : '';
  scene.background.set(isIndoor() ? '#e6dfcc' : '#c8e5e7'); scene.fog.color.copy(scene.background);
  $('#mini-map-wrap').hidden = next !== 'city';
  $('#world').dataset.mode = mode; resize(); updateMission(); updateHUD();
  if (!immediate && !reduceMotion) { $('#transition').classList.add('active'); setTimeout(() => $('#transition').classList.remove('active'), 160); }
  if (next === 'hallway') say('Welcome to Wonder Academy! Walk to the blue classroom door, or use Explore to choose a room.', true);
  if (next === 'classroom') say('Judah the Lion is at the front. Walk up the middle aisle and press Talk, or choose a lesson with the activity button.', true);
  if (next === 'recess') say('Recess time! Collect all eight golden rings. Jump for the two high rings, and try the slide and swings.', true);
  adventure?.onModeChange(next);
}

function syncSound() {
  $('#sound-btn').innerHTML = icon(progress.soundEnabled ? 'sound' : 'mute');
  $('#sound-btn').setAttribute('aria-label', progress.soundEnabled ? 'Turn sound off' : 'Turn sound on');
}
function toggleSound() { progress.soundEnabled = !progress.soundEnabled; if (!progress.soundEnabled) {stopSpeech();cityAudio.stop();}else cityAudio.unlock(); persist({ soundEnabled:true }); toast(progress.soundEnabled ? 'Sound is on. Captions stay visible.' : 'Sound is off. Keep reading the captions.'); }
$('#sound-btn').onclick = toggleSound;
$('#repeat-btn').onclick = () => speak($('#axel-message').textContent);
$('#home-btn').onclick = event => { event.preventDefault(); openPause(); };
$('#pause-btn').onclick = openPause;
if ($('#help-btn')) $('#help-btn').onclick = openHelp;
function openHelp() {
  const early = adventure?.age === 3;
  const spoken = early
    ? 'Tap the path to walk. Tap Jump for a high ring. Touch Places to choose where we go. Axel is with you.'
    : 'Tap the ground to walk, or use the arrow keys or WASD. Your camera follows you. Press Jump or Space beneath a high ring. Use the big action button, or E, to talk and play. Open Places, or press M, to visit any city destination.';
  const tips = early
    ? '<p><b><span aria-hidden="true">👣</span> Walk</b>Tap the path.</p><p><b><span aria-hidden="true">⬆️</span> Jump</b>Tap Jump for a high ring.</p><p><b><span aria-hidden="true">👆</span> Play</b>Try the big action button.</p><p><b><span aria-hidden="true">🗺️</span> Places</b>Touch a picture to go there.</p>'
    : '<p><b>Walk</b>Tap an open place, use the arrow buttons or keys, or press WASD.</p><p><b>Jump</b>Press Jump or Space. Jump beneath the high golden rings.</p><p><b>Talk and play</b>The big button changes near an activity. Tap it or press E.</p><p><b>Places</b>Visit school, the museum, the zoo, home, and every city destination. Tap Places or press M.</p>';
  openDialog('help',early?'Let’s play':'Let’s find your way',`<p class="dialog-copy">${early?'Axel is with you. Choose what to try.':'Axel walks with you. Choose where to go; your camera follows by itself.'}</p><div class="help-grid">${tips}</div><div class="button-row"><button class="primary-btn" id="help-done">${icon('play')}Let’s play</button><button class="secondary-btn" id="help-read">${icon('sound')}${early?'Hear it':'Hear these tips'}</button><button class="secondary-btn" id="help-map">${icon('map')}Places</button><button class="secondary-btn" id="help-return">${icon('compass')}${early?'Help me back':'Bring me to a clear spot'}</button></div>`, 'HOW TO PLAY');
  $('#help-done').onclick = closeDialog;
  $('#help-read').onclick = () => speak(spoken);
  $('#help-map').onclick = openMap;
  $('#help-return').onclick = () => { changeMode(mode); say(early?'Here we are. Tap a path to walk with me.':'Here is a clear place to start. Your stars and stamps are still here.',true); };
  if (early) speak(spoken);
}
function openPause() {
  openDialog('pause', 'Take a little pause', `<p class="dialog-copy">Your adventure will be here when you’re ready.</p><div class="settings-row"><div><b>Learning level</b><small>Choose the right challenge for ${selected}. You can change this anytime.</small></div><select id="level-setting" aria-label="Learning level"><option value="starter">Starter</option><option value="explorer">Explorer</option></select></div><div class="settings-row"><div><b>Judah and Axel voices</b><small>Every spoken instruction also appears as text. Voices depend on your device.</small></div><button class="secondary-btn" id="settings-sound">${progress.soundEnabled ? 'Sound on' : 'Sound off'}</button></div><div class="help-grid"><p><b>Move around</b>Arrow keys, WASD, or the four buttons on screen.</p><p><b>Jump and interact</b>Space to jump. E to talk, enter, or play. M opens the map.</p></div><div class="button-row"><button class="primary-btn" id="resume-btn">${icon('play')}Keep exploring</button><button class="secondary-btn" id="switch-profile">Choose another explorer</button></div><p class="map-footnote">Progress is stored on this browser, separately for each explorer. No sign-in is needed. Game version ${VERSION}${engine.kind === 'compatibility' ? ' · Compatibility graphics' : ' · 3D graphics'}.</p>`, 'ADVENTURE PAUSED');
  $('#level-setting').value = profile().difficulty;
  $('#level-setting').onchange = e => { profile().difficulty = e.target.value; persist({ difficulty:true }); toast(`Learning level: ${e.target.value === 'starter' ? 'Starter' : 'Explorer'}`); };
  $('#settings-sound').onclick = () => { toggleSound(); $('#settings-sound').textContent = progress.soundEnabled ? 'Sound on' : 'Sound off'; };
  $('#resume-btn').onclick = closeDialog;
  const extra=document.createElement('div');extra.className='button-row';extra.innerHTML='<button class="secondary-btn" id="pause-my-day">☀️ My day</button><button class="secondary-btn" id="pause-play-settings">🌱 Age & help settings</button>';$('#dialog-content').append(extra);
  $('#pause-my-day').onclick=()=>adventure.openDay();$('#pause-play-settings').onclick=()=>adventure.openSettings();
  if(adventure?.age===3)$('#level-setting').closest('.settings-row').hidden=true;
  $('#switch-profile').onclick = () => { activityDrafts.set(selected,{rings:[...ringSet],plants:[...watered]}); closeDialog(); started = false; resetInput(); ride = null; jump = {height:0,velocity:0,grounded:true}; activity = ''; welcomeLevelChanged = false; renderProfiles(); $('#welcome-difficulty').value = profile().difficulty; $('#welcome').hidden = false; $('#hud').hidden = true; mode = 'city'; for (const [key,g] of Object.entries(world.scenes)) g.visible = key === 'city'; cameraSnap = true; resize(); };
}

addEventListener('storage', event => {
  if (event.key !== progressKey || !event.newValue || event.newValue.length > 500000) return;
  try {
    progress = mergeProgress(progress, JSON.parse(event.newValue), { activeProfile:selected });
    persist();
    if (originalDestinations.every(id=>visited.has(id)) && !profile().stamps.includes('explorer')) award('explorer');
    if (started) updateMission(); else renderProfiles();
    if (!progress.soundEnabled) stopSpeech();
  } catch { /* Another tab's malformed write cannot interrupt this adventure. */ }
});

function openMap() {
  if(adventure)return adventure.openMap();
  openDialog('map', 'Where shall we go?', `<p class="dialog-copy">Choose a place to travel there with Axel. You can also explore every street on foot.</p><div class="map-layout"><canvas id="large-map" class="large-map" width="600" height="600" aria-label="Map of Wonder City with five destinations"></canvas><div class="map-destinations"></div></div><p class="map-footnote">The school has a hallway, a classroom, and an outdoor playground. All places are open from the start.</p>`, 'WONDER CITY MAP');
  const details = { square:['home','Fountain & city streets'],academy:['book','Teacher & learning'],park:['leaf','Help the garden grow'],library:['book','A little reading adventure'],riverside:['water','River & bridges'] };
  for (const place of world.landmarks) {
    const b = document.createElement('button'); b.className = 'destination'; b.dataset.destination = place.id;
    b.innerHTML = `<span class="destination-icon">${icon(details[place.id][0])}</span><span><b>${place.label}</b><small>${details[place.id][1]}</small></span><span aria-hidden="true">↗</span>`;
    b.onclick = () => travel(place.id); $('.map-destinations').append(b);
  }
  const b = document.createElement('button'); b.className = 'destination'; b.dataset.destination = 'recess'; b.innerHTML = `<span class="destination-icon">${icon('flag')}</span><span><b>Recess Playground</b><small>Rings, slide & swings</small></span><span aria-hidden="true">↗</span>`; b.onclick = () => { closeDialog(); changeMode('recess'); }; $('.map-destinations').append(b);
  drawMap($('#large-map'), true);
}
$('#map-btn').onclick = openMap;
$('#mission-btn').onclick = followMission;
function followMission() {
  if(adventure?.followMission())return;
  if (mode === 'classroom') return openSubjects();
  if (mode === 'recess' || mode === 'hallway') return openExplore();
  if (activity === 'garden') return guidePlant();
  const next = stamps.find(stamp => !profile().stamps.includes(stamp.id));
  if (!next || next.id === 'explorer') return openMap();
  if (next.id === 'recess') return changeMode('recess');
  travel({academy:'academy',garden:'park',library:'library',riverside:'riverside'}[next.id]);
}
function travel(id) {
  const place = world.landmarks.find(l => l.id === id); if (!place) return;
  activity = ''; changeMode('city', { x: place.x, z: place.z + 2 }); markVisited(id);
  const messages = { square:'Town Square is a good place to start. There are streets, shops, and parks in every direction.',academy:'Here’s Wonder Academy! Its big sign is above the doors. Press Enter school to go inside.',park:'These four plants could use a drink. Start the garden activity, then walk close to each plant and press Water.',library:'Welcome to the Story Library. Press Read to start a short reading adventure.',riverside:'We made it to River Walk! Come close to the sign and discover how bridges connect our city.' };
  say(messages[id]||`Here is ${place.label}. Tap Go in to step inside.`, true); updateHUD();
  if (id === 'park' && watered.size < 4) startGarden();
}
function markVisited(id) {
  if(!originalDestinations.includes(id))return;
  if (!selected || visited.has(id)) return; visited.add(id);
  profile().visitedDestinations = [...visited]; persist();
  if (originalDestinations.every(place=>visited.has(place))) award('explorer');
}
function openPassport() {
  openDialog('passport', `${selected}’s adventure passport`, `<div class="passport-summary"><span>${icon('star')}</span><strong>${profile().stars}</strong><span>stars earned<br><small>${profile().completedQuestions.length} questions learned · ${profile().stamps.length} stamps collected</small></span></div><div class="stamp-grid">${stamps.map(s => `<div class="stamp ${profile().stamps.includes(s.id) ? 'earned' : ''}"><span class="stamp-icon">${icon(s.icon)}</span><b>${s.title}</b><small>${profile().stamps.includes(s.id) ? 'Stamp collected ✓' : s.text}</small></div>`).join('')}</div><p class="map-footnote">Stars celebrate new learning. Repeating an answer or activity is always welcome; each new question and stamp earns one star.</p>`, 'YOUR DISCOVERIES');
  if(adventure){$('.passport-summary strong').textContent=profile().stars+adventure.starBonus;$('#dialog-content').insertAdjacentHTML('beforeend',adventure.passportHTML());adventure.bindPassport();}
}
$('#passport-btn').onclick = openPassport;

function openExplore() {
  if(adventure?.openVenue())return;
  if (mode === 'city') return openMap();
  const early = adventure?.age === 3;
  if (mode === 'recess') {
    openDialog('recess', early?'Let’s play outside':'Choose your playground adventure', `<p class="dialog-copy">${early?'Choose a game. Tap a ring to walk to it. Tap Jump for a high ring.':'Tap a golden ring to walk toward it. Jump for the two high rings. There is no time limit.'}</p><div class="button-row"><button class="primary-btn" id="continue-rings">${icon('flag')}${ringSet.size === 8 ? 'Keep playing' : `${early?'Rings':'Keep collecting'} · ${ringSet.size}/8`}</button>${ringSet.size < 8 ? `<button class="secondary-btn" id="guide-ring">${icon('help')}${early?'Find a ring':'Help me find a ring'}</button>` : ''}<button class="secondary-btn" id="restart-rings">${icon('play')}${early?'Rings again':'Start rings again'}</button><button class="secondary-btn" id="go-slide"><span aria-hidden="true">🛝</span>${early?'Slide':'Ride the slide'}</button><button class="secondary-btn" id="go-swing"><span aria-hidden="true">↔</span>${early?'Swing':'Try the swing'}</button><button class="secondary-btn" id="go-school"><span aria-hidden="true">🏫</span>${early?'School':'Return to school'}</button></div>`, 'RECESS');
    $('#continue-rings').onclick = closeDialog; $('#restart-rings').onclick = restartRings;
    if ($('#guide-ring')) $('#guide-ring').onclick = () => { closeDialog(); guideRing(); };
    $('#go-slide').onclick = () => { closeDialog(); startRide('slide'); }; $('#go-swing').onclick = () => { closeDialog(); startRide('swing'); };
    const ball=document.createElement('button');ball.className='primary-btn';ball.textContent=early?'🏀 Basketball':'🏀 Play basketball';ball.id='go-basketball';ball.onclick=()=>adventure.openBasketballIntro();$('#dialog-content .button-row').prepend(ball);
    $('#go-school').onclick = () => changeMode('hallway', { x:7,z:-12 });
    if (early) speak('Choose basketball, rings, the slide, or the swing. Tap a picture to play.');
    return;
  }
  openDialog('school', early?'My school':'Welcome to Wonder Academy', `<p class="dialog-copy">${early?'Learn with Judah, or play outside.':'Choose a room, or close this panel and walk there. Judah the Lion has a short lesson ready for you.'}</p><div class="subject-grid"><button class="subject-btn" id="go-lesson"><span class="subject-symbol">${early?'<span aria-hidden="true">📚</span>':icon('book')}</span><b>${early?'Learn':'Classroom'}</b><small>${early?'Pictures with Judah':'Learn with Judah the Lion'}</small></button><button class="subject-btn" id="go-recess"><span class="subject-symbol">${early?'<span aria-hidden="true">🛝</span>':icon('flag')}</span><b>${early?'Play':'Recess'}</b><small>${early?'Games outside':'Basketball, rings, slide, and swings'}</small></button></div><div class="button-row"><button class="secondary-btn" id="go-hall">${icon('compass')}${early?'Hallway':'Walk the hallway'}</button><button class="secondary-btn" id="go-city">${icon('map')}${early?'City':'Return to the city'}</button></div>`, 'WONDER ACADEMY');
  $('#go-lesson').onclick = () => { changeMode('classroom', {x:0,z:-7}); openSubjects(); };
  $('#go-recess').onclick = () => changeMode('recess');
  $('#go-hall').onclick = () => changeMode('hallway'); $('#go-city').onclick = () => changeMode('city', {x:70,z:-21});
  if (early) speak('Touch Learn for pictures with Judah. Touch Play for games outside.');
}
function openSubjects() {
  const early = adventure?.age === 3;
  const draft = early?null:lessonDrafts.get(selected);
  const pictures = {math:['🍎','Counting','Count the pictures'],reading:['📕','Words','Listen and find'],science:['🐦','Animals','Animals and our bodies'],geography:['🏠','My world','Places we know']};
  openDialog('subjects', early?'Choose a picture':'What shall we learn?', `<p class="dialog-copy">${early?`Hello, ${selected}! I’m Judah. Let’s look at pictures together.`:`Hello, ${selected}! I’m Judah the Lion. Choose a subject. We’ll look, listen, and work through three questions together.`}</p>${draft ? `<div class="button-row"><button class="primary-btn" id="resume-lesson">${icon('play')}Continue ${SUBJECTS.find(s=>s.id===draft.subject).label.toLowerCase()} · question ${draft.index+1} of 3</button></div>` : ''}<div class="subject-grid">${SUBJECTS.map(s => `<button class="subject-btn" data-subject="${s.id}"><span class="subject-symbol" aria-hidden="true">${early?pictures[s.id][0]:s.icon}</span><b>${early?pictures[s.id][1]:s.label}</b><small>${early?pictures[s.id][2]:`3 questions · ${profile().difficulty === 'starter' ? 'Starter' : 'Explorer'}`}</small></button>`).join('')}</div><p class="map-footnote">${early?'Look at the pictures. Take your time.':'Look at the picture and listen to every choice. You can change your learning level or age and help settings from Pause.'}</p>`, 'JUDAH THE LION');
  document.querySelectorAll('[data-subject]').forEach(b => b.onclick = () => beginLesson(b.dataset.subject, 'academy'));
  if (draft) $('#resume-lesson').onclick = () => { lesson = draft; renderLesson(); };
  speak(early?`Hello, ${selected}! Touch Counting, Words, Animals, or My world.`:`Welcome, ${selected}! I’m Judah the Lion. Choose reading, math, science, or our world, and we’ll learn together.`);
}
function beginLesson(subject, destination) {
  if(adventure?.age===3)return adventure.openEarlyLesson(subject,destination);
  const difficulty = profile().difficulty, bank = LESSONS[subject][difficulty];
  const historyKey = `${selected}:${subject}:${difficulty}`;
  const questions = chooseLessonQuestions(bank,profile().completedQuestions,{previousIds:previousLessons.get(historyKey)});
  previousLessons.set(historyKey,questions.map(q=>q.id)); lessonDrafts.delete(selected);
  lesson = { questions, difficulty, index:0, answered:false, subject, destination, profile:selected, generation:++lessonGeneration };
  renderLesson();
}
function renderLesson() {
  if (!lesson) return;
  const current = lesson, q = current.questions[current.index], subject = SUBJECTS.find(s => s.id === current.subject);
  openDialog('lesson', subject.label, `<div class="lesson-progress"><span>QUESTION ${current.index + 1} OF 3</span><span>${current.difficulty === 'starter' ? 'STARTER' : 'EXPLORER'}</span></div><h3 class="question" id="question-text"></h3><div id="lesson-visual">${getLessonVisual(q.id)}</div><div class="answers" role="group" aria-label="Choose an answer"></div><p id="lesson-feedback" class="lesson-feedback" aria-live="polite">Look, listen, and take your time.</p><div class="lesson-footer"><button id="read-question" class="lesson-read">${icon('sound')}Hear question & choices</button><button id="next-question" class="primary-btn" hidden>${current.index === 2 ? 'Finish lesson' : 'Next question'} →</button></div>`, current.destination === 'library' ? 'STORY LIBRARY' : 'LEARN WITH JUDAH');
  $('#question-text').textContent = q.prompt;
  q.choices.forEach((choice, index) => {
    const b = document.createElement('button'); b.className = 'answer'; b.dataset.answer = index;
    const badge = document.createElement('span'); badge.textContent = String.fromCharCode(65 + index); const text = document.createElement('span'); text.textContent = choice; b.append(badge,text);
    b.onclick = () => answerQuestion(current, index, b); $('.answers').append(b);
  });
  $('#read-question').onclick = () => speak(questionReadout(q));
  $('#next-question').onclick = () => {
    if (lesson !== current || !current.answered) return;
    if (current.index < 2) { current.index++; current.answered = false; renderLesson(); }
    else finishLesson(current);
  };
  if (current.answered) {
    document.querySelectorAll('[data-answer]').forEach(button => { button.disabled = true; button.classList.toggle('correct',Number(button.dataset.answer)===q.answer); });
    $('#lesson-feedback').textContent = `Yes! ${q.explanation}`; $('#next-question').hidden = false;
    speak(q.explanation);
  } else speak(questionReadout(q));
}
function answerQuestion(current, answer, button) {
  if (lesson !== current || current.answered || current.profile !== selected || dialogKind !== 'lesson') return;
  const question = current.questions[current.index];
  if (answer !== question.answer) {
    button.classList.add('try-again'); button.disabled = true;
    const hint = getLessonHint(question.id);
    $('#lesson-feedback').textContent = `Let’s look again. ${hint} Choose another answer.`;
    speak(`Let’s look again. ${hint} Choose another answer.`); return;
  }
  current.answered = true; button.classList.add('correct');
  document.querySelectorAll('[data-answer]').forEach(b => b.disabled = true);
  progress = completeQuestion(progress, selected, question.id); persist();
  $('#lesson-feedback').textContent = `Yes! ${question.explanation}`; $('#next-question').hidden = false;
  speak(`Yes! ${question.explanation}`);
}
function finishLesson(current) {
  adventure?.recordSchoolLesson(current.destination);
  const newStamp = award(current.destination, false); lesson = null; lessonDrafts.delete(selected);
  openDialog('success', 'A little more learned', `<div class="success-body"><span class="success-emblem">${icon('book')}</span><h3>Three thoughtful answers!</h3><p>You completed your ${SUBJECTS.find(s => s.id === current.subject).label.toLowerCase()} lesson.${newStamp ? ' There’s a new stamp in your adventure passport.' : ' Practicing helps your understanding grow.'}</p><div class="button-row"><button id="lesson-recess" class="primary-btn">Go to recess</button><button id="another-lesson" class="secondary-btn">Choose another lesson</button><button id="lesson-done" class="secondary-btn">Keep exploring</button></div></div>`, 'LESSON COMPLETE');
  $('#lesson-recess').onclick = () => changeMode('recess');
  $('#another-lesson').onclick = () => { if (mode !== 'classroom') changeMode('classroom',{x:0,z:-7}); openSubjects(); };
  $('#lesson-done').onclick = closeDialog;
  say('You took your time and learned something new. Where shall we go next?');
  speak('You completed your lesson. Well done! You can keep learning or join me for recess.');
}

function startGarden() {
  activity = 'garden'; say('Tap a flower to walk beside it, then press Water. The garden has four plants to care for.', true); updateMission(); updateHUD();
}
function restartGarden() {
  watered.clear(); world.plants.forEach(plant => plant.bloom.scale.setScalar(1));
  travel('park');
}
function waterPlant(id) {
  if (watered.has(id)) return; const plant = world.plants.find(p => p.id === id); if (!plant) return;
  watered.add(id); plant.bloom.scale.setScalar(1.35);
  autoPath = []; autoPlant = null; walkMarker.visible = false;
  say(`That plant has a drink! ${watered.size} of 4 plants watered.`, true); updateMission(); updateHUD();
  if (watered.size === 4) {
    award('garden'); activity = ''; updateMission();
    openDialog('success','The garden is growing',`<div class="success-body"><span class="success-emblem">${icon('leaf')}</span><h3>Four plants cared for.</h3><p>Plants use water, light, and air to grow. You helped every plant in our garden.</p><div class="button-row"><button id="garden-done" class="primary-btn">Keep exploring</button><button id="garden-map" class="secondary-btn">Choose another place</button><button id="garden-again" class="secondary-btn">Grow the garden again</button></div></div>`,'GARDEN HELPER');
    $('#garden-done').onclick = closeDialog; $('#garden-map').onclick = openMap; $('#garden-again').onclick = restartGarden;
  }
}
function restartRings() { ringSet.clear(); world.rings.forEach(r => r.mesh.visible = true); closeDialog(); changeMode('recess'); say('The ring trail is ready again! Collect eight rings at your own pace. Remember to jump for the high ones.',true); }
function collectRings() {
  if (mode !== 'recess' || ride || dialog.open) return;
  for (const ring of world.rings) {
    if (ringSet.has(ring.id)) continue;
    // Pickups follow the child's reachable hand height; raised rings require a jump.
    if (Math.hypot(position.x-ring.x,position.z-ring.z) < 1.85 && Math.abs(jump.height + .95 - ring.y) < .82) {
      ringSet.add(ring.id); ring.mesh.visible = false; tone(600 + ringSet.size * 50); updateMission();
      if (ringSet.size < 8) say(`${ringSet.size} of 8 rings found. ${8-ringSet.size} more to discover!`);
      if (ringSet.size === 8) {
        adventure?.recordRecess();
        award('recess');
        openDialog('success','You found every ring!',`<div class="success-body"><span class="success-emblem">${icon('flag')}</span><h3>8 rings. A whole adventure.</h3><p>You explored the playground and jumped for the high rings. Your Playground Explorer stamp is in your passport.</p><div class="button-row"><button id="play-again" class="primary-btn">Play again</button><button id="free-play" class="secondary-btn">Stay for free play</button><button id="rings-school" class="secondary-btn">Return to school</button></div></div>`,'RECESS COMPLETE');
        $('#play-again').onclick = restartRings; $('#free-play').onclick = closeDialog; $('#rings-school').onclick = () => changeMode('hallway',{x:7,z:-12});
        speak('You found all eight rings! You can play again, try the slide or swing, or return to school.');
      }
    }
  }
}
let audioContext;
function tone(frequency) {
  if (!progress.soundEnabled) return;
  try {
    const Audio = window.AudioContext || window.webkitAudioContext; if (!Audio) return;
    audioContext ||= new Audio(); if (audioContext.state === 'suspended') audioContext.resume().catch(()=>{});
    const osc=audioContext.createOscillator(), gain=audioContext.createGain(); osc.type='sine';osc.frequency.value=frequency;gain.gain.setValueAtTime(.07,audioContext.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audioContext.currentTime+.2);osc.connect(gain);gain.connect(audioContext.destination);osc.start();osc.stop(audioContext.currentTime+.22);
  } catch { /* Audio must never interrupt a pickup. */ }
}
function startRide(type) {
  if (mode !== 'recess') changeMode('recess');
  resetInput(); jump = {height:0,velocity:0,grounded:true}; ride = {type,time:0};
  adventure?.recordRecess();
  position = type === 'slide' ? {x:-20,z:-19.1} : {x:20,z:-12}; cameraSnap = true;
  say(type === 'slide' ? 'Up the steps… then down we go! You’ll land on the soft mat.' : 'Hold on! A gentle swing back and forth. Press Stop whenever you want.', true);
  updateHUD();
}
function updateRide(dt) {
  if (!ride) return;
  ride.time += dt;
  if (ride.type === 'slide') {
    const t = ride.time;
    if (t < 1.6) { position={x:-20,z:-19.1+t/1.6*2.1}; jump.height=t/1.6*4.4; heading=Math.PI; }
    else if (t < 3.6) { const u=(t-1.6)/2; position={x:-20,z:-17+u*10}; jump.height=4.4*(1-u); heading=0; }
    else { position={x:-20,z:-6}; jump={height:0,velocity:0,grounded:true};ride=null;say('That was a good slide! The golden rings are waiting if you want another adventure.'); }
  } else {
    const angle=Math.sin(ride.time*1.6)*.3;ride.angle=angle;position={x:20,z:-12-Math.sin(angle)*4.1};jump.height=.35+(1-Math.cos(angle))*4.1;heading=0;
    if (ride.time>8) stopRide();
  }
}
function stopRide() { if(!ride)return; const type=ride.type;ride=null;position=type==='slide'?{x:-20,z:-6}:{x:20,z:-7};jump={height:0,velocity:0,grounded:true};resetInput();say('Back on the playground. What shall we try next?'); }

function act(action) {
  if(adventure?.contextualAction())return;
  if (ride) return stopRide();
  if(adventure?.handleAction(action))return;
  if (!action) return openExplore();
  if (action.startsWith('water:')) return waterPlant(action.slice(6));
  switch(action) {
    case 'enterSchool': markVisited('academy'); changeMode('hallway'); break;
    case 'enterClassroom': changeMode('classroom'); break;
    case 'enterRecess': changeMode('recess'); break;
    case 'exitSchool': changeMode('city',{x:70,z:-21}); break;
    case 'exitClassroom': changeMode('hallway',{x:0,z:-12}); break;
    case 'exitRecess': changeMode('hallway',{x:7,z:-12}); break;
    case 'teacher': openSubjects(); break;
    case 'garden': markVisited('park'); if(watered.size===4){openDialog('garden','Your garden is growing',`<p class="dialog-copy">You have cared for all four plants. You can enjoy the flowers or grow the garden again.</p><div class="button-row"><button id="garden-again" class="primary-btn">Grow the garden again</button><button id="garden-leave" class="secondary-btn">Keep exploring</button></div>`,'DISCOVERY PARK');$('#garden-again').onclick=restartGarden;$('#garden-leave').onclick=closeDialog;}else startGarden();break;
    case 'library': {
      markVisited('library'); const draft=lessonDrafts.get(selected);
      if(draft?.destination==='library'){lesson=draft;renderLesson();}else beginLesson('reading','library');
      break;
    }
    case 'riverside':
      markVisited('riverside'); award('riverside');
      openDialog('river','A river connects the city',`<p class="dialog-copy">A river is flowing water in a natural channel. Wonder City has three bridges so people can cross from one neighborhood to the next.</p><div class="help-grid"><p><b>Look for the bridges</b>Follow the riverside path. The wide gold paths cross the blue water.</p><p><b>Notice the river banks</b>The land beside a river is called its bank. Plants often grow there.</p></div><div class="button-row"><button id="river-walk" class="primary-btn">Explore the river path</button><button id="river-learn" class="secondary-btn">Try an Our World lesson</button></div>`,'RIVER WALK');
      $('#river-walk').onclick=closeDialog;$('#river-learn').onclick=()=>beginLesson('geography','academy');
      speak('This is our river. A bridge helps people cross over the water. Follow the path and see if you can find the bridges.'); break;
    case 'slide': case 'swing': startRide(action); break;
  }
}
$('#action-btn').onclick = () => act(nearest?.action);
$('#jump-btn').onclick = () => { if(started&&!dialog.open&&!ride)input.jump=true; };
document.querySelectorAll('[data-move]').forEach(button => {
  let held=false, pressedAt=0, tapTimer=0;
  const release=()=>{input[button.dataset.move]=false;button.classList.remove('held');};
  button.addEventListener('pointerdown',event=>{
    if(!started||dialog.open||ride||adventure?.beforeManualInput()===false)return;
    event.preventDefault();clearTimeout(tapTimer);held=true;pressedAt=performance.now();
    autoPath=[];autoRing=null;autoPlant=null;walkMarker.visible=false;
    input[button.dataset.move]=true;button.classList.add('held');
    try{button.setPointerCapture(event.pointerId);}catch{}
  });
  button.addEventListener('pointerup',()=>{
    if(!held)return;held=false;
    if(adventure?.age<=5&&performance.now()-pressedAt<180&&started&&!dialog.open){tapTimer=setTimeout(release,190);}
    else release();
  });
  for(const type of ['pointercancel','lostpointercapture'])button.addEventListener(type,()=>{if(held){held=false;clearTimeout(tapTimer);release();}});
  button.addEventListener('click',event=>{
    if(event.detail===0&&started&&!dialog.open&&!ride&&adventure?.beforeManualInput()!==false){
      clearTimeout(tapTimer);input[button.dataset.move]=true;autoPath=[];autoRing=null;autoPlant=null;walkMarker.visible=false;tapTimer=setTimeout(release,190);
    }
  });
  button.addEventListener('contextmenu',event=>event.preventDefault());
});
const keyMap={arrowup:'up',w:'up',arrowdown:'down',s:'down',arrowleft:'left',a:'left',arrowright:'right',d:'right'};
addEventListener('keydown',event=>{
  if(!started||['SELECT','INPUT','TEXTAREA'].includes(document.activeElement?.tagName))return;
  const key=event.key.toLowerCase();
  if(dialog.open)return;
  // Space/Enter must still activate a keyboard-focused interface button.
  if ((key===' '||key==='enter') && ['BUTTON','A'].includes(document.activeElement?.tagName)) return;
  if(keyMap[key]){event.preventDefault();if(adventure?.beforeManualInput()===false)return;autoPath=[];autoRing=null;autoPlant=null;walkMarker.visible=false;input[keyMap[key]]=true;}
  else if(key===' '){event.preventDefault();if(!event.repeat&&!ride)input.jump=true;}
  else if(!event.repeat&&key==='e'){event.preventDefault();act(nearest?.action);}
  else if(!event.repeat&&key==='m'){event.preventDefault();openMap();}
  else if(!event.repeat&&(key==='h'||key==='?')){event.preventDefault();openHelp();}
  else if(!event.repeat&&key==='escape'){event.preventDefault();openPause();}
});
addEventListener('keyup',event=>{const key=event.key.toLowerCase();if(keyMap[key])input[keyMap[key]]=false;});
addEventListener('blur',()=>{resetInput();stopSpeech();cityAudio.stop();});
document.addEventListener('visibilitychange',()=>{resetInput();stopSpeech();lastTime=performance.now();if(document.hidden){adventure?.onPageHidden();if(started&&!dialog.open)openPause();}});
document.addEventListener('pointerdown',()=>{if(progress.soundEnabled)cityAudio.unlock();},{passive:true});

// Tap a visible patch of ground and find a safe walking route around buildings.
// Direction buttons always take over immediately; opening a panel cancels walking.
const groundPlane = new THREE.Plane(new THREE.Vector3(0,1,0),-.3);
const walkRay = new THREE.Raycaster(); let pointerStart = null;
function walkTo(destination, { ring = null, plant = null } = {}) {
  resetInput();
  if(Math.hypot(destination.x-position.x,destination.z-position.z)<.6){
    if(ring&&ring.y>2&&!ringSet.has(ring.id))say('You’re under a high ring. Press Jump to reach it!',true);
    else if(plant&&!watered.has(plant.id))say('You are beside the flower. Press Water to help it grow.',true);
    return 'arrived';
  }
  const route = findPath(position,destination,world.colliders[mode],world.bounds[mode],.8);
  if (!route.length) { toast('Choose an open path, or use the map to travel.'); return false; }
  autoPath=route; autoRing=ring; autoPlant=plant;
  const last=route[route.length-1]; walkMarker.position.set(last.x,.36,last.z);walkMarker.visible=true;
  return true;
}
function guideRing() {
  const ring = world.rings.filter(r=>!ringSet.has(r.id)).sort((a,b)=>Math.hypot(position.x-a.x,position.z-a.z)-Math.hypot(position.x-b.x,position.z-b.z))[0];
  if (ring && walkTo(ring,{ring}) === true) say(ring.y>2?'Let’s walk under this ring. Then press Jump to reach it.':'Let’s walk to the next golden ring.',true);
}
function guidePlant() {
  const plant = world.plants.filter(p=>!watered.has(p.id)).sort((a,b)=>Math.hypot(position.x-a.x,position.z-a.z)-Math.hypot(position.x-b.x,position.z-b.z))[0];
  if (plant && walkTo(plant.approach,{plant}) === true) say('Let’s walk beside the next flower. Press Water when we arrive.',true);
}
engine.canvas.addEventListener('pointerdown',event=>{pointerStart={x:event.clientX,y:event.clientY};});
engine.canvas.addEventListener('pointercancel',()=>pointerStart=null);
engine.canvas.addEventListener('pointerup',event=>{
  if(!started||dialog.open||ride||!pointerStart)return;
  if(Math.hypot(event.clientX-pointerStart.x,event.clientY-pointerStart.y)>12){pointerStart=null;return;}
  pointerStart=null;
  if(adventure?.beforeManualInput()===false)return;
  const rect=engine.canvas.getBoundingClientRect();const x=event.clientX-rect.left,y=event.clientY-rect.top;
  walkRay.setFromCamera(new THREE.Vector2(x/rect.width*2-1,1-y/rect.height*2),camera);
  const point=walkRay.ray.intersectPlane(groundPlane,new THREE.Vector3());if(!point)return;
  let destination={x:point.x,z:point.z}, ringTarget=null, plantTarget=null, interactionTarget=null;
  if(mode==='recess'){
    let closest=34;
    for(const ring of world.rings){if(ringSet.has(ring.id))continue;const p=ring.mesh.getWorldPosition(new THREE.Vector3()).project(camera);const d=Math.hypot((p.x*.5+.5)*rect.width-x,(.5-p.y*.5)*rect.height-y);if(d<closest){closest=d;destination={x:ring.x,z:ring.z};ringTarget=ring;}}
  }
  if(mode==='city'){
    let closest=42;
    for(const plant of world.plants){if(watered.has(plant.id))continue;const p=plant.bloom.getWorldPosition(new THREE.Vector3()).project(camera);const d=Math.hypot((p.x*.5+.5)*rect.width-x,(.5-p.y*.5)*rect.height-y);if(d<closest){closest=d;destination=plant.approach;plantTarget=plant;}}
    if(plantTarget){activity='garden';updateMission();}
  }
  if(!ringTarget&&!plantTarget){
    let closest=42;
    for(const candidate of world.interactables){if(candidate.mode!==mode)continue;const p=new THREE.Vector3(candidate.x,3,candidate.z).project(camera);const d=Math.hypot((p.x*.5+.5)*rect.width-x,(.5-p.y*.5)*rect.height-y);if(d<closest){closest=d;destination={x:candidate.x,z:candidate.z};interactionTarget=candidate;}}
  }
  const result=walkTo(destination,{ring:ringTarget,plant:plantTarget});
  if(interactionTarget){if(result==='arrived')act(interactionTarget.action);else if(result)adventure.queueInteraction(interactionTarget);}
});

function updateMission() {
  const cityMission=adventure?.mission();
  if(cityMission){$('#mission-title').textContent=cityMission.title;$('#mission-description').textContent=cityMission.description;$('#mission-btn').textContent=cityMission.button;$('#mission-progress').innerHTML=Array.from({length:cityMission.total},(_,i)=>`<i class="${i<cityMission.count?'done':''}"></i>`).join('');$('#mission-progress').setAttribute('aria-label',`${cityMission.count} of ${cityMission.total} complete`);return;}
  let title,description,count=0,total=1;
  if(mode==='recess'){title=ringSet.size===8?'Play your own way':'Follow the golden rings';description=ringSet.size===8?'Try the slide, ride the swing, or play the ring trail again.':'Find eight rings around the playground. Jump for the two high ones.';count=ringSet.size;total=8;}
  else if(activity==='garden'){title='Help the garden grow';description='Walk up to each plant and press Water.';count=watered.size;total=4;}
  else if(mode==='hallway'){title='Your school adventure';description='The classroom is ahead. Recess is through the door on the right.';count=profile().stamps.includes('academy')?1:0;total=2;}
  else if(mode==='classroom'){title='Learn with Judah';description='Look at a picture, listen to the choices, and try a short lesson.';count=profile().stamps.includes('academy')?1:0;}
  else {
    const next=stamps.find(s=>!profile().stamps.includes(s.id));
    const tasks={academy:['Meet your teacher','Find Wonder Academy and complete your first lesson.'],recess:['Time for recess','Visit the school playground and find eight golden rings.'],garden:['A little garden care','Discovery Park has four growing plants that need a drink.'],library:['A story awaits','Visit the Story Library for a short reading adventure.'],riverside:['Discover the river','Find River Walk and explore the bridges.'],explorer:['See the whole city','Visit all five places on the map to earn your city stamp.']};
    [title,description]=next?tasks[next.id]:['Keep discovering','Your passport is full of discoveries. Learn more, play again, or explore the city.'];count=profile().stamps.length;total=6;
  }
  $('#mission-title').textContent=title;$('#mission-description').textContent=description;
  $('#mission-progress').innerHTML=Array.from({length:total},(_,i)=>`<i class="${i<count?'done':''}"></i>`).join('');
  $('#mission-progress').setAttribute('aria-label',`${count} of ${total} complete`);
  let buttonLabel='Choose an activity ↗';
  if(mode==='classroom')buttonLabel=lessonDrafts.has(selected)?'Continue learning ↗':'Choose a lesson ↗';
  if(mode==='city'){
    const next=stamps.find(s=>!profile().stamps.includes(s.id));
    buttonLabel=activity==='garden'?'Find the next plant ↗':({academy:'Go to Wonder Academy ↗',recess:'Go to the playground ↗',garden:'Visit the garden ↗',library:'Visit the library ↗',riverside:'Visit the river ↗'}[next?.id]||'Choose a place ↗');
  }
  $('#mission-btn').textContent=buttonLabel;
}
function updateHUD() {
  if(!started)return;
  nearest=null;let best=6.3;
  for(const point of world.interactables){if(point.mode!==mode)continue;const distance=Math.hypot(position.x-point.x,position.z-point.z);if(distance<best&&distance<(point.radius||6.3)){best=distance;nearest=point;}}
  if(mode==='city'&&activity==='garden')for(const plant of world.plants){if(watered.has(plant.id))continue;const distance=Math.hypot(position.x-plant.x,position.z-plant.z);if(distance<4.4){nearest={action:'water:'+plant.id,label:'Water plant'};break;}}
  const labels={enterSchool:'Enter school',enterClassroom:'Classroom',enterRecess:'Recess',exitSchool:'City',exitClassroom:'Hallway',exitRecess:'School',teacher:'Talk',garden:'Garden',library:'Read',riverside:'Discover',slide:'Slide',swing:'Swing'};
  $('#action-label').textContent=ride?'Stop':adventure?.actionLabel(nearest?.action)||(nearest?(nearest.action.startsWith('water:')?'Water':labels[nearest.action]||'Look'):'Explore');
  $('#action-btn').classList.toggle('near',Boolean(nearest)||Boolean(ride));$('#jump-btn').disabled=Boolean(ride);
  let locationName=world.venueInfo?.[mode]?.label||{hallway:'School Hallway',classroom:'Wonder Classroom',recess:'Recess Playground'}[mode];
  if(mode==='city'){
    const closest=world.landmarks.reduce((a,b)=>Math.hypot(position.x-a.x,position.z-a.z)<Math.hypot(position.x-b.x,position.z-b.z)?a:b);
    const distance=Math.hypot(position.x-closest.x,position.z-closest.z);
    locationName=distance<42?closest.label:position.z<-125?'Skyline District':position.x>122?'Riverside District':position.z>115?'Garden Neighborhood':'City Streets';
    if(distance<14)markVisited(closest.id);
    $('#mini-map-label').textContent=locationName.toUpperCase();drawMap($('#minimap'));
  }
  $('#place-name').textContent=locationName;
  const status=$('#activity-status');status.hidden=mode!=='recess'&&activity!=='garden';status.textContent=mode==='recess'?`${ringSet.size} / 8 rings${ride?' · '+(ride.type==='slide'?'Slide ride':'Swing ride'):''}`:`${watered.size} / 4 plants watered`;
  if(adventure?.status){status.hidden=false;status.textContent=adventure.status;}
  $('#star-count').textContent=profile().stars+(adventure?.starBonus||0);
  $('#world').setAttribute('aria-label',`${selected} exploring ${locationName}. ${nearest?nearest.label+'.':''}`);
  $('#world').dataset.position=`${position.x.toFixed(2)},${position.z.toFixed(2)}`;
}
function drawMap(canvas,large=false){
  if(!canvas)return;const ctx=canvas.getContext('2d');if(!ctx)return;
  const size=canvas.width, scale=size/(large?590:185), center=large?{x:0,z:0}:position;
  ctx.clearRect(0,0,size,size);ctx.fillStyle='#dce6c9';ctx.fillRect(0,0,size,size);
  const px=x=>size/2+(x-center.x)*scale,pz=z=>size/2+(z-center.z)*scale;
  for(const f of world.mapFeatures){ctx.fillStyle=f.color;ctx.fillRect(px(f.x-f.w/2),pz(f.z-f.d/2),f.w*scale,f.d*scale);}
  for(const p of world.landmarks){const x=px(p.x),z=pz(p.z);if(x<-12||z<-12||x>size+12||z>size+12)continue;ctx.fillStyle='#fff9e7';ctx.beginPath();ctx.arc(x,z,large?10:7,0,Math.PI*2);ctx.fill();ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(x,z,large?6:4,0,Math.PI*2);ctx.fill();if(large){ctx.fillStyle='#284e43';ctx.font='bold 13px sans-serif';ctx.textAlign='center';ctx.fillText(p.label,x,z+24);}}
  if(mode==='city'){ctx.save();ctx.translate(px(position.x),pz(position.z));ctx.rotate(-heading);ctx.fillStyle='#194f44';ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,large?10:8);ctx.lineTo(-6,-6);ctx.lineTo(0,-3);ctx.lineTo(6,-6);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();}
  if(large){ctx.fillStyle='#456d59';ctx.font='bold 14px sans-serif';ctx.textAlign='left';ctx.fillText('N ↑',20,28);}
}

function updateCamera(dt) {
  if(!started){target.set(18,1,-15);desiredCamera.set(70,73,85);}
  else {target.set(position.x,2.2,position.z);desiredCamera.copy(target).add(isIndoor()?new THREE.Vector3(0,29,34):new THREE.Vector3(18,31,37));}
  const blend=cameraSnap?1:1-Math.exp(-dt*(reduceMotion?14:6));cameraTarget.lerp(target,blend);camera.position.lerp(desiredCamera,blend);camera.lookAt(cameraTarget);camera.updateMatrixWorld();cameraSnap=false;
  // Test the actual camera position; smoothing cannot carry it behind an opaque building.
  if(mode==='city'){
    // Orthographic sight lines are parallel, even while the camera target eases.
    const dir=camera.getWorldDirection(new THREE.Vector3()).negate();
    for(const [group,mats] of fadeMaterials){let blocked=false;
      if(started)for(const height of [.9,2.2,4.2]){
        const origin=new THREE.Vector3(position.x,jump.height+height,position.z);
        ray.set(origin,dir);ray.far=camera.position.clone().sub(origin).dot(dir);
        if(ray.intersectObjects(group.children,true).some(hit=>hit.distance>.3&&hit.distance<ray.far)){blocked=true;break;}
      }
      for(const material of mats){material.opacity=blocked?.14:material.opacity+(1-material.opacity)*Math.min(1,dt*13);material.depthWrite=material.opacity>.97;}}
  }
}
function animateFrame(now) {
  requestAnimationFrame(animateFrame);
  const dt=Math.min(.12,Math.max(0,(now-(lastTime||now))/1000));lastTime=now;
  if(document.hidden)return;
  const paused=dialog.open||!started;elapsed+=dt;
  let moving=false;
  if(started&&!paused){
    if(ride)updateRide(dt);
    else if(!adventure?.isTraveling&&!adventure?.isPlaying&&!adventure?.isSleeping){
      const axis=normalizeMovement((input.right?1:0)-(input.left?1:0),(input.down?1:0)-(input.up?1:0));
      const indoor=isIndoor();
      let dx=indoor?axis.x:axis.x*.899+axis.z*.438,dz=indoor?axis.z:axis.z*.899-axis.x*.438;
      const speed=mode==='city'?13:mode==='recess'?10:8;
      let distance=speed*dt;
      if(autoPath.length){
        const nextPoint=autoPath[0];const gap=Math.hypot(nextPoint.x-position.x,nextPoint.z-position.z);
        if(gap<.15){
          autoPath.shift();
          if(!autoPath.length){
            walkMarker.visible=false;
            if(autoRing&&autoRing.y>2&&!ringSet.has(autoRing.id))say('You’re under a high ring. Press Jump to reach it!',true);
            if(autoPlant&&!watered.has(autoPlant.id))say('Here is a thirsty flower. Press Water to help it grow.',true);
            autoRing=null;autoPlant=null;
          }
        }
        if(autoPath.length){const p=autoPath[0],length=Math.hypot(p.x-position.x,p.z-position.z);dx=(p.x-position.x)/length;dz=(p.z-position.z)/length;distance=Math.min(distance,length);}
      }
      const next=moveWithCollisions(position,dx*distance,dz*distance,world.colliders[mode],world.bounds[mode],.8);
      moving=Math.hypot(next.x-position.x,next.z-position.z)>.001;position=next;
      if(moving){const desired=Math.atan2(dx,dz);heading+=Math.atan2(Math.sin(desired-heading),Math.cos(desired-heading))*Math.min(1,dt*12);}
      // Substeps keep the jump arc consistent on slower compatibility devices.
      const jumpSteps=Math.max(1,Math.ceil(dt/.04));
      for(let step=0;step<jumpSteps;step++)jump=stepJump(jump,dt/jumpSteps,step===0&&input.jump);
      input.jump=false;collectRings();
    }
    if(adventure?.isPlaying){jump=stepJump(jump,Math.min(dt,.04),input.jump);input.jump=false;}
  }
  adventure?.update(dt,paused);
  if(!started)position={x:0,z:18};
  player.root.visible=!adventure?.isPassenger;axel.root.visible=!adventure?.isPassenger;
  player.root.position.set(position.x,jump.height+characterLift+.26,position.z);player.root.rotation.y=heading;player.root.rotation.x=adventure?.isSleeping?-Math.PI/2:0;
  const ridingSeated = adventure?.isSeated||ride?.type==='swing'||(ride?.type==='slide'&&ride.time>1.6);
  if(ride?.type==='slide'&&ride.time>1.6)player.root.position.y=Math.max(.26,player.root.position.y-.8);
  player.animate({time:elapsed,dt,moving:!paused&&moving,jumping:!ride&&jump.height>.1,speaking:false,seated:ridingSeated});
  const follow=new THREE.Vector3(position.x+2.3, .9,position.z+2);axel.root.position.lerp(follow, cameraSnap?1:1-Math.exp(-dt*5));axel.root.position.y=.9+Math.sin(elapsed*3)*.07;axel.root.rotation.y=heading;
  axel.animate(elapsed,dt,moving);
  playerShadow.position.set(position.x,.31,position.z);playerShadow.scale.setScalar(Math.max(.55,1-jump.height*.12));axelShadow.position.set(axel.root.position.x,.3,axel.root.position.z);
  teacher.animate({time:elapsed,dt,speaking:mode==='classroom'&&now<speakingUntil});children.forEach((child,i)=>child.animate({time:elapsed+i,dt,seated:true}));hallFriend.animate({time:elapsed,dt});
  population.update(dt,elapsed,{mode,position,paused:dialog.open||!started});
  $('#scene-wash').classList.toggle('night-time',Boolean(adventure?.isSleeping));
  world.animations.forEach(fn=>fn(elapsed,dt));
  if(ride?.type==='swing'&&world.swingSeats) world.swingSeats[0].rotation.x=ride.angle||0;
  sun.position.set(position.x-45,80,position.z+40);sun.target.position.set(position.x,0,position.z);
  world.root.updateMatrixWorld();updateCamera(dt);
  if(now-lastHUD>120){updateHUD();lastHUD=now;}
  const interval=engine.kind==='compatibility'?1000/24:0;
  if(now-lastDraw>=interval){engine.render(scene,camera);lastDraw=now;$('#world').dataset.renderMs=engine.stats.frameMs.toFixed(1);}
}

adventure=createAdventure({
  world,population,audio:cityAudio,storage:progressStorage,preview:testing,
  getState:()=>({mode,position,selected,started,activity,ride}),
  openDialog,closeDialog,say,speak,toast,changeMode,travel,walkTo,openSubjects,
  stopWalking:resetInput,
  setPosition:(point,rotation=heading,height=0)=>{const distance=Math.hypot(point.x-position.x,point.z-position.z);position={x:point.x,z:point.z};heading=rotation;characterLift=height;jump={height:0,velocity:0,grounded:true};if(distance>30)cameraSnap=true;},
  jump:()=>{input.jump=true;},
  refresh:()=>{if(started){updateMission();updateHUD();}},
  completedQuestions:()=>profile().completedQuestions,
  onEarlyQuestion:id=>{progress=completeQuestion(progress,selected,id);persist();},
  onEarlyLessonComplete:destination=>award(destination,false),
});
renderProfiles();

// Readiness follows a successful render, not merely completion of character selection.
updateCamera(1);engine.render(scene,camera);ready=true;window.__wonderBooted=true;$('#startup-error').hidden=true;
$('#loading-status').innerHTML=`<span class="tiny-leaf"></span>Ready when you are. Choose your explorer.`;
$('#renderer-note').textContent=engine.kind==='compatibility'?'Compatibility view · all activities available':'';
$('#world').dataset.renderer=engine.kind;$('#world').dataset.version=VERSION;
syncSound();requestAnimationFrame(animateFrame);
if(queuedProfile)startGame(queuedProfile);
engine.canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();resetInput();openDialog('graphics','The graphics need a moment',`<p class="dialog-copy">Your progress has been saved. Reopen the game in compatibility view to keep playing on this device.</p><div class="button-row"><button class="primary-btn" id="compatibility-reload">Keep playing</button></div>`);persist();$('#compatibility-reload').onclick=()=>{const url=new URL(location.href);url.searchParams.set('view','compatibility');location.href=url.href;};});
