import * as THREE from './vendor/three.module.min.js';

/** Small, deliberate districts share one geometry cache. Interiors are separate
 * scene groups so there is no exterior wall or collision leaking into a room. */
export function createWorld() {
  const root = new THREE.Group();
  const venueDefinitions = [
    { id:'museum', label:'Wonder Museum', x:-149, z:-136, color:'#c7a9ca', icon:'museum', description:'Fossils, space, inventions, art, Earth, and history.', halfX:30, halfZ:34, arrivalZ:30 },
    { id:'cityhall', label:'City Hall', x:-46, z:171, color:'#d8be8e', icon:'building', description:'Discover how a community makes choices and helps people.', halfX:18, halfZ:20, arrivalZ:17 },
    { id:'cafe', label:'Corner Cafe', x:-21, z:-49, color:'#dca38b', icon:'cup', description:'A quiet study corner and a place to make music.', halfX:18, halfZ:20, arrivalZ:17 },
    { id:'clinic', label:'Wonder Clinic', x:-139, z:63, color:'#96c4c6', icon:'heart', description:'Learn about your heart, lungs, and bones.', halfX:18, halfZ:20, arrivalZ:17 },
    { id:'police', label:'Community Police', x:-174, z:-37, color:'#8aaaca', icon:'shield', description:'Practice safe crossings and learn where to ask for help.', halfX:18, halfZ:20, arrivalZ:17 },
    { id:'fire', label:'Fire Station', x:43, z:-132, color:'#d98d7f', icon:'fire', description:'Explore firefighting equipment and a safe exit plan.', halfX:18, halfZ:20, arrivalZ:17 },
    { id:'zoo', label:'Wonder Zoo', x:-170, z:202, color:'#9fbd87', icon:'leaf', description:'Visit six habitats and observe remarkable animals.', halfX:39, halfZ:42, arrivalZ:38 },
    { id:'home', label:'Wonder Apartments', x:79, z:174, color:'#bbaccc', icon:'home', description:'Come home for homework, a story, and a restful bedroom.', halfX:17, halfZ:19, arrivalZ:16 }
  ];
  const sceneNames = ['city', 'hallway', 'classroom', 'recess', ...venueDefinitions.map(venue => venue.id)];
  const scenes = Object.fromEntries(sceneNames.map(name => {
    const group = new THREE.Group(); group.name = name; group.visible = name === 'city'; root.add(group); return [name, group];
  }));
  const colliders = Object.fromEntries(sceneNames.map(name => [name, []]));
  const bounds = {
    city: { minX: -278, maxX: 278, minZ: -278, maxZ: 278 },
    hallway: { minX: -12.5, maxX: 12.5, minZ: -19, maxZ: 20 },
    classroom: { minX: -15, maxX: 15, minZ: -16.5, maxZ: 17 },
    recess: { minX: -29, maxX: 66, minZ: -29, maxZ: 29 }
  };
  const spawns = { city: { x: 0, z: 18 }, hallway: { x: 0, z: 18 }, classroom: { x: 0, z: 12 }, recess: { x: 0, z: 18 } };
  const venueInfo = {};
  for (const venue of venueDefinitions) {
    bounds[venue.id] = { minX:-venue.halfX, maxX:venue.halfX, minZ:-venue.halfZ, maxZ:venue.halfZ };
    spawns[venue.id] = { x:0, z:venue.arrivalZ };
    venueInfo[venue.id] = { label:venue.label, description:venue.description, citySpawn:{x:venue.x,z:venue.z} };
  }
  const landmarks = [
    { id: 'square', label: 'Town Square', x: 0, z: 18, color: '#e9bb60', icon:'star', description:'The fountain, a discovery monument, and streets to explore.' },
    { id: 'academy', label: 'Wonder Academy', x: 70, z: -22, color: '#eaa96f', icon:'book', description:'Meet Judah, learn together, and play at recess.' },
    { id: 'park', label: 'Discovery Park', x: -65, z: -38, color: '#69a981', icon:'leaf', description:'Care for the garden and watch birds and pond wildlife.' },
    { id: 'library', label: 'Story Library', x: -80, z: 84, color: '#9c8fc2', icon:'book', description:'Read and discover stories at your own pace.' },
    { id: 'riverside', label: 'River Walk', x: 138, z: 20, color: '#67b9cf', icon:'globe', description:'Explore the river, bridges, and city skyline.' },
    ...venueDefinitions.map(({id,label,x,z,color,icon,description}) => ({id,label,x,z,color,icon,description}))
  ];
  const interactables = [
    { id: 'school-door', mode: 'city', x: 70, z: -22, label: 'Enter Wonder Academy', action: 'enterSchool' },
    { id: 'park-garden', mode: 'city', x: -65, z: -38, label: 'Help the garden grow', action: 'garden' },
    { id: 'library-door', mode: 'city', x: -80, z: 84, label: 'Visit the Story Library', action: 'library' },
    { id: 'riverside', mode: 'city', x: 138, z: 20, label: 'Discover River Walk', action: 'riverside' },
    { id: 'hall-classroom', mode: 'hallway', x: 0, z: -16, label: 'Enter the classroom', action: 'enterClassroom' },
    { id: 'hall-recess', mode: 'hallway', x: 10, z: -10, label: 'Go outside for recess', action: 'enterRecess' },
    { id: 'hall-exit', mode: 'hallway', x: 0, z: 19, label: 'Return to the city', action: 'exitSchool' },
    { id: 'teacher', mode: 'classroom', x: 0, z: -9, label: 'Learn with the teacher', action: 'teacher' },
    { id: 'class-exit', mode: 'classroom', x: 0, z: 16, label: 'Return to the hallway', action: 'exitClassroom' },
    { id: 'recess-exit', mode: 'recess', x: 0, z: 26, label: 'Return to school', action: 'exitRecess' },
    { id: 'slide', mode: 'recess', x: -20, z: -14, label: 'Ride the slide', action: 'slide' },
    { id: 'swing', mode: 'recess', x: 22, z: -12, label: 'Try the swing', action: 'swing' }
  ];
  const rings = [], plants = [], animations = [], occluders = [], mapFeatures = [];
  const busStops = [
    { id:'academy', label:'School bus stop', x:70, z:-12, vehicle:{x:70,z:-5} },
    { id:'home', label:'Apartment bus stop', x:79, z:208, vehicle:{x:79,z:215} }
  ];
  const populationSpots = [
    { id:'museum-guide', mode:'museum', x:0, z:8, role:'guide', label:'Museum guide' },
    { id:'cityhall-clerk', mode:'cityhall', x:-4, z:8, role:'clerk', label:'Community helper' },
    { id:'cafe-host', mode:'cafe', x:4, z:8, role:'host', label:'Cafe host' },
    { id:'clinic-nurse', mode:'clinic', x:-4, z:8, role:'nurse', label:'Clinic nurse' },
    { id:'police-officer', mode:'police', x:-4, z:8, role:'officer', label:'Community officer' },
    { id:'firefighter', mode:'fire', x:-4, z:8, role:'firefighter', label:'Firefighter' },
    { id:'zoo-keeper', mode:'zoo', x:0, z:26, role:'keeper', label:'Zoo keeper' },
    { id:'home-neighbor', mode:'home', x:0, z:7, role:'neighbor', label:'Friendly neighbor' }
  ];
  for (const venue of venueDefinitions) {
    interactables.push({ id:`${venue.id}-door`, mode:'city', x:venue.x, z:venue.z, label:`Enter ${venue.label}`, action:`venue:${venue.id}` });
    interactables.push({ id:`${venue.id}-exit`, mode:venue.id, ...spawns[venue.id], label:'Return to the city', action:'leaveVenue' });
  }
  const geometries = new Map(), materials = new Map(), textures = [];
  const palette = { grass: '#9fc88b', darkGrass: '#6fa779', path: '#eed9ae', curb: '#e9e5d3', road: '#657785', cream: '#fff2cc', teal: '#57a8a5', coral: '#df907e', navy: '#365970', wood: '#aa7553', leaves: '#62a67a', water: '#73c9df', gold: '#f4c967', shadow: '#4d7793' };
  const geometry = (key, make) => { if (!geometries.has(key)) geometries.set(key, make()); return geometries.get(key); };
  const material = (color, options = {}) => {
    const key = color + JSON.stringify(options);
    if (!materials.has(key)) materials.set(key, new THREE.MeshLambertMaterial({ color, ...options }));
    return materials.get(key);
  };
  function mesh(parent, geo, color, x, y, z, scale, options = {}) {
    const object = new THREE.Mesh(geo, typeof color === 'string' ? material(color, options) : color);
    object.position.set(x, y, z); if (scale) object.scale.set(...scale);
    object.castShadow = y > .5; object.receiveShadow = true; parent.add(object); return object;
  }
  const box = (parent, x, y, z, w, h, d, color, options) => mesh(parent, geometry('box', () => new THREE.BoxGeometry(1, 1, 1)), color, x, y, z, [w, h, d], options);
  const sphere = (parent, x, y, z, r, color, scale = [1, 1, 1]) => mesh(parent, geometry('sphere', () => new THREE.IcosahedronGeometry(1, 1)), color, x, y, z, scale.map(v => v * r));
  const cylinder = (parent, x, y, z, radius, height, color) => mesh(parent, geometry('cylinder', () => new THREE.CylinderGeometry(1, 1, 1, 10)), color, x, y, z, [radius, height, radius]);
  const cone = (parent, x, y, z, radius, height, color, sides = 4) => mesh(parent, geometry('cone' + sides, () => new THREE.ConeGeometry(1, 1, sides)), color, x, y, z, [radius, height, radius]);
  const collider = (mode, x, z, w, d) => colliders[mode].push({ x, z, w, d });
  const feature = (type, x, z, w, d, color) => mapFeatures.push({ type, x, z, w, d, color });
  function group(parent, x, z) { const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g); return g; }
  // Merge only static sibling meshes. Buildings stay independent for camera
  // fading; signs and animated objects retain their individual identities.
  function batchStatics(parent) {
    const batches = new Map();
    for (const child of parent.children) {
      if (!child.isMesh || child.userData.label || child.userData.dynamic || child.material.map) continue;
      const key = child.material.uuid + ':' + Boolean(child.userData.softwareSkip);
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key).push(child);
    }
    for (const objects of batches.values()) {
      if (objects.length < 3) continue;
      const positions = [], normals = [];
      for (const object of objects) {
        object.updateMatrix();
        const source = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
        source.applyMatrix4(object.matrix);
        positions.push(...source.attributes.position.array);
        normals.push(...source.attributes.normal.array);
        source.dispose(); parent.remove(object);
      }
      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      merged.computeBoundingSphere(); geometries.set('batch-' + merged.id, merged);
      const combined = new THREE.Mesh(merged, objects[0].material);
      combined.castShadow = objects.some(o => o.castShadow); combined.receiveShadow = true;
      combined.userData.softwareSkip = objects[0].userData.softwareSkip;
      parent.add(combined);
    }
  }
  function sign(parent, text, x, y, z, w, h, background = '#365970', foreground = '#fff2cc') {
    const backing = box(parent, x, y, z, w + .3, h + .3, .25, background);
    backing.userData.label = text;
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = Math.round(1024 * h / w);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = background; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = foreground; ctx.font = `800 ${Math.min(canvas.height * .58, 1024 / Math.max(1, text.length) * 1.4)}px Arial, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 512, canvas.height / 2, 965);
        const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; textures.push(texture);
        const labelMat = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
        materials.set('sign-' + textures.length, labelMat);
        const label = mesh(parent, geometry('plane', () => new THREE.PlaneGeometry(1, 1)), labelMat, x, y, z + .14, [w, h, 1]);
        label.userData.label = text; label.userData.softwareSkip = true;
      }
    }
    return backing;
  }
  function tree(parent, x, z, size = 1, color = palette.leaves) {
    const g = group(parent, x, z); cylinder(g, 0, 2.1 * size, 0, .38 * size, 4.2 * size, palette.wood);
    sphere(g, 0, 5.4 * size, 0, 2.65 * size, color, [.9, 1.1, .9]);
    sphere(g, 1.35 * size, 5 * size, .25 * size, 1.7 * size, color);
    return g;
  }
  function bench(parent, x, z, rotate = 0) {
    const g = group(parent, x, z); g.rotation.y = rotate;
    box(g, 0, 1.1, 0, 4.1, .3, 1.4, palette.wood); box(g, 0, 2, -.65, 4.1, 1.2, .3, palette.wood);
    for (const s of [-1, 1]) box(g, s * 1.5, .52, 0, .25, 1, 1.3, palette.navy);
    return g;
  }
  function lamp(parent, x, z) {
    cylinder(parent, x, 3.5, z, .14, 7, palette.navy);
    sphere(parent, x, 7.15, z, .65, '#fff0bf');
    cone(parent, x, 7.85, z, .9, .65, palette.navy, 4);
  }
  function fence(parent, x, z, length, rotation = 0, color = palette.cream) {
    const g = group(parent, x, z); g.rotation.y = rotation;
    box(g, 0, 1.3, 0, length, .3, .25, color); box(g, 0, 2, 0, length, .22, .25, color);
    for (let i = -length / 2; i <= length / 2 + .1; i += 4) box(g, i, 1.25, 0, .4, 2.5, .4, color);
    return g;
  }
  function beacon(parent, x, z, color = palette.gold) {
    const ring = mesh(parent, geometry('beacon', () => new THREE.TorusGeometry(2, .09, 5, 20)), color, x, .16, z);
    ring.rotation.x = -Math.PI / 2;
    const diamond = mesh(parent, geometry('diamond', () => new THREE.OctahedronGeometry(.65, 0)), color, x, 4.5, z);
    diamond.userData.dynamic = true;
    animations.push(t => { diamond.position.y = 4.5 + Math.sin(t * 2) * .25; diamond.rotation.y = t * .6; });
  }
  function building(x, z, w, d, h, color, label = '') {
    const g = group(scenes.city, x, z); g.userData.mode = 'city';
    // Each facade owns its materials because automatic camera fading is per building.
    const wall = new THREE.MeshLambertMaterial({ color }); materials.set(`wall-${x}-${z}`, wall);
    box(g, 0, h / 2, 0, w, h, d, wall);
    box(g, 0, .6, 0, w + .7, 1.2, d + .7, palette.cream);
    box(g, 0, h + .45, 0, w + 1.2, .9, d + 1.2, palette.navy);
    if (h < 25) { const roof = cone(g, 0, h + 2, 0, Math.max(w, d) * .72, 4, palette.coral); roof.rotation.y = Math.PI / 4; }
    else box(g, w * .15, h + 2.3, 0, w * .46, 3.5, d * .55, palette.navy);
    const cols = w > 18 ? 4 : 3;
    for (let row = 0; row < Math.min(4, Math.floor((h - 6) / 5)); row++) {
      for (let col = 0; col < cols; col++) {
        const wx = (col - (cols - 1) / 2) * (w / (cols + 1));
        box(g, wx, 7.2 + row * 4.8, d / 2 + .12, 2.1, 2.7, .18, '#b8e1e5').userData.softwareSkip = row > 1;
      }
    }
    box(g, 0, 2.1, d / 2 + .15, 2.4, 4.2, .25, palette.navy);
    for (const s of [-1, 1]) box(g, s * w * .31, 2.5, d / 2 + .15, w * .24, 3.3, .25, '#acd7df');
    if (label) {
      sign(g, label, 0, 5.7, d / 2 + .35, Math.min(18, w - 1), 2, palette.navy);
      const awning = box(g, 0, 4.4, d / 2 + 1.1, w * .9, .35, 2.4, color); awning.rotation.x = .13;
    }
    g.traverse(o => { if (o.isMesh && o.material === material(palette.navy)) { o.material = o.material.clone(); materials.set(`own-${o.id}`, o.material); } });
    collider('city', x, z, w + 1, d + 1); occluders.push(g); feature('building', x, z, w, d, color); return g;
  }

  // CITY: a walkable, connected street network with recognisable destinations.
  const city = scenes.city;
  box(city, 0, -.32, 0, 620, .5, 620, palette.grass);
  for (const n of [-220, -110, 0, 110, 220]) {
    box(city, n, -.015, 0, 25, .12, 580, palette.curb); box(city, n, .06, 0, 16, .13, 580, palette.road);
    box(city, 0, -.01, n, 580, .12, 25, palette.curb); box(city, 0, .07, n, 580, .13, 16, palette.road);
    feature('road', n, 0, 16, 580, palette.road); feature('road', 0, n, 580, 16, palette.road);
    for (const direction of [-1, 1]) {
      for (const cross of [-110, 0, 110]) for (let stripe = -5; stripe <= 5; stripe += 2.5) {
        box(city, n + direction * 13, .15, cross + stripe, 3.5, .05, 1.3, '#fff5d6');
      }
    }
  }
  // River and its two generous pedestrian bridges are deliberately easy to read.
  box(city, 166, .16, 0, 44, .25, 590, palette.water); feature('water', 166, 0, 44, 590, palette.water);
  for (const x of [140, 192]) box(city, x, .22, 0, 8, .3, 580, palette.path);
  for (const z of [-110, 0, 110]) {
    box(city, 166, .4, z, 56, .7, 21, palette.path);
    fence(city, 166, z - 10, 56, 0, palette.navy); fence(city, 166, z + 10, 56, 0, palette.navy);
  }
  for (const [z, d] of [[-200, 156], [-55, 86], [55, 86], [200, 156]]) collider('city', 166, z, 42, d);
  for (const z of [-240, -185, -70, 52, 175, 240]) { tree(city, 134, z, 1.2); bench(city, 136, z + 8, Math.PI / 2); }
  for (let i = 0; i < 8; i++) {
    const ripple = box(city, 154 + i % 3 * 12, .34, -250 + i * 70, 7, .03, .35, '#b8e9eb');
    ripple.userData.dynamic = true;
    animations.push(t => { ripple.position.x = 154 + i % 3 * 12 + Math.sin(t * .7 + i) * 2; });
  }
  sign(city, 'RIVER WALK', 138, 5.5, 15, 12, 2.2, palette.teal); beacon(city, 138, 20, '#75d5e0');

  // A broad, welcoming square leaves a clear first view around the player.
  box(city, 0, .16, 8, 62, .12, 68, palette.path); feature('park', 0, 8, 62, 68, palette.path);
  cylinder(city, 0, .55, -6, 8, .8, '#d8e4d8'); cylinder(city, 0, 1, -6, 6.9, .35, palette.water);
  cylinder(city, 0, 1.65, -6, 2.4, 1.2, '#e6debe'); cylinder(city, 0, 2.3, -6, 3.6, .5, '#f2e8cf');
  cylinder(city, 0, 2.65, -6, 3.1, .2, palette.water); cylinder(city, 0, 3.5, -6, .5, 1.8, '#e6debe');
  const fountainTop = sphere(city, 0, 4.45, -6, .8, palette.water, [.7, 1.35, .7]);
  fountainTop.userData.dynamic = true;
  animations.push(t => { fountainTop.scale.y = 1.1 + Math.sin(t * 3) * .08; });
  collider('city', 0, -6, 15, 15);
  for (const x of [-24, 24]) { tree(city, x, -16, 1.25); tree(city, x, 31, 1.25); lamp(city, x, 9); bench(city, x, 18, x < 0 ? Math.PI / 2 : -Math.PI / 2); }
  sign(city, 'WONDER CITY', 0, 5.3, -24, 22, 3, palette.teal); box(city, -7, 2.3, -24, .4, 4.5, .4, palette.wood); box(city, 7, 2.3, -24, .4, 4.5, .4, palette.wood);

  // School, with a readable facade sign, clock tower, entrance canopy and yard.
  box(city, 70, .18, -42, 66, .18, 66, palette.path); feature('park', 70, -42, 66, 66, palette.path);
  const school = group(city, 70, -45); school.userData.mode = 'city';
  box(school, 0, 7, 0, 42, 14, 25, '#ecc88e'); box(school, 0, 14.4, 0, 44, 1.2, 27, palette.teal);
  box(school, 0, 11, 0, 12, 22, 17, '#f5deac');
  const towerRoof = cone(school, 0, 24, 0, 9.5, 5, palette.coral, 4); towerRoof.rotation.y = Math.PI / 4;
  cylinder(school, 0, 29, 0, .13, 7, palette.navy); box(school, 1.4, 31, 0, 2.8, 1.4, .12, palette.gold);
  const clock = cylinder(school, 0, 19, 8.7, 2.1, .22, palette.cream); clock.rotation.x = Math.PI / 2;
  box(school, 0, 19.5, 8.9, .16, 1.2, .1, palette.navy); box(school, .55, 19, 8.9, 1.2, .16, .1, palette.navy);
  for (const x of [-16, -10, 10, 16]) { box(school, x, 8.8, 12.7, 3.4, 4.3, .22, '#9fcdd6'); box(school, x, 8.8, 12.85, .13, 4.3, .08, palette.cream); }
  box(school, 0, 3.4, 12.7, 6.2, 6.8, .35, palette.navy); box(school, 0, 4.3, 12.95, .15, 5, .1, palette.cream);
  for (const x of [-2.8, 2.8]) box(school, x, 4.4, 13, 2.3, 3.2, .1, '#9fcdd6');
  sign(school, 'WONDER ACADEMY', 0, 12.3, 14.5, 29, 3.1, palette.navy, palette.cream);
  box(school, 0, 8.1, 17, 12, .7, 7, palette.coral);
  for (const x of [-5.1, 5.1]) cylinder(school, x, 3.9, 19.5, .35, 7.8, palette.cream);
  collider('city', 70, -45, 44, 27); occluders.push(school); feature('building', 70, -45, 42, 25, '#ecc88e');
  for (const x of [44, 96]) { tree(city, x, -62, 1.05); tree(city, x, -24, 1.1); }
  beacon(city, 70, -22); sign(city, 'SCHOOL', 95, 4.2, -16, 8, 2, palette.teal);

  // Discovery park includes a living garden and pond with a clear walking route.
  box(city, -65, .18, -50, 70, .17, 70, '#77ad7b'); feature('park', -65, -50, 70, 70, '#77ad7b');
  box(city, -65, .29, -42, 8, .08, 46, palette.path); box(city, -65, .3, -28, 56, .08, 6, palette.path);
  cylinder(city, -83, .4, -65, 9, .3, '#bed7ab'); cylinder(city, -83, .58, -65, 7.5, .12, palette.water);
  collider('city', -83, -65, 15, 15);
  for (const [x, z, s] of [[-92,-79,1.1],[-39,-76,1.4],[-94,-37,1],[-40,-48,1.25],[-43,-23,.9],[-76,-81,1]]) tree(city, x, z, s);
  sign(city, 'DISCOVERY PARK', -65, 5.2, -19, 24, 2.7, '#38715b');
  for (const [i, x, z] of [[0,-72,-45],[1,-58,-45],[2,-72,-55],[3,-58,-55]]) {
    const p = group(city, x, z);
    const pot = cylinder(p, 0, .65, 0, 1.55, 1.1, '#c58e65');
    cylinder(p, 0, 1.22, 0, 1.35, .08, '#775a43');
    cylinder(p, 0, 1.3, 0, .16, 1.2, '#55835c');
    sphere(p, -.4, 1.65, 0, .6, '#83b976', [1.3,.5,.6]); sphere(p, .4, 1.95, 0, .6, '#71a965', [1.3,.5,.6]);
    // Watering grows only the flower. Its planter and collision footprint remain
    // fixed, so the child can stand beside it without being swallowed by it.
    const bloom = group(p, 0, 0); bloom.position.y = 2.35;
    const petalColor = ['#ecc56d','#d98587','#b99dcf','#f2dfb2'][i];
    for (let petal = 0; petal < 5; petal++) {
      const angle = petal * Math.PI * 2 / 5;
      sphere(bloom, Math.cos(angle) * .42, Math.sin(angle) * .42, 0, .34, petalColor, [1,1,.65]);
    }
    sphere(bloom, 0, 0, .2, .27, '#f3cf6c');
    collider('city', x, z, 3.3, 3.3);
    const approach = { x, z: z + 3.1 };
    p.userData.bloom = bloom;
    plants.push({ mesh:p, bloom, pot, approach, x, z, id:'plant-'+i });
  }
  bench(city, -86, -27); beacon(city, -65, -38, '#b1e792');

  // Story library and its outdoor reading terrace.
  box(city, -80, .17, 67, 54, .2, 53, palette.path);
  const library = building(-80, 65, 33, 24, 13, '#b6a3c9');
  sign(library, 'STORY LIBRARY', 0, 11.2, 13.2, 27, 2.8, '#655d8d');
  for (const x of [-12, -6, 6, 12]) cylinder(library, x, 3.5, 14, .38, 7, palette.cream);
  box(library, 0, 7.1, 14, 30, .55, 4, palette.cream);
  bench(city, -99, 86); tree(city, -101, 51, 1.2); tree(city, -58, 52, 1.2); beacon(city, -80, 84, '#c9aff1');

  // Neighbourhood shops, row houses, and distant skyline use distinct silhouettes.
  const cityBuildings = [
    [-58,31,23,21,17,'#df9d85','BAKERY'],[-26,58,21,22,20,'#91b9b1','MARKET'],[44,55,25,25,23,'#e1c17b','MUSIC'],[79,67,22,28,29,'#9db7cc','BOOKS'],
    [42,-83,24,19,21,'#98b8b5','ART'],[82,-86,24,19,18,'#d69bb2','FLOWERS'],[-21,-66,19,22,25,'#dca38b','CORNER CAFE'],[-134,-45,24,29,25,'#d6b98c',''],
    [-174,-55,24,24,20,'#8aaaca','COMMUNITY POLICE'],[-174,-89,26,20,17,'#dcb59e',''],[-139,45,25,24,29,'#96c4c6','WONDER CLINIC'],[-178,45,27,26,20,'#db9c89',''],
    [-140,84,25,20,18,'#b3c399',''],[-176,84,26,20,22,'#c7add1',''],[42,146,24,24,26,'#d6ad86',''],[79,154,23,28,35,'#bbaccc','APARTMENTS'],
    [-46,151,30,28,34,'#d8be8e','CITY HALL'],[-84,159,23,23,25,'#d0a0ba',''],[-141,160,29,28,32,'#c2b98f',''],[-181,151,26,25,23,'#b9aac9',''],
    [43,-153,27,29,29,'#d98d7f','FIRE STATION'],[81,-154,24,27,34,'#b8bc93',''],[-50,-156,28,24,30,'#b2c1cf',''],[-90,-158,25,24,24,'#dda993',''],
    [-149,-156,27,28,40,'#c7a9ca','WONDER MUSEUM'],[-185,-162,23,23,29,'#a4c4b5',''],[245,-42,27,29,65,'#a4bed2','SKYLINE'],[247,51,25,27,78,'#9bbbc8','SKYVIEW']
  ];
  const cityStructures = new Map();
  cityBuildings.forEach(args => cityStructures.set(args[0]+','+args[1], building(...args)));
  const municipal = cityStructures.get('-46,151');
  sphere(municipal,0,37.5,0,6.3,'#74a6a0',[1,.72,1]);
  for(const x of [-11,-6,6,11]) cylinder(municipal,x,4.3,15.4,.48,8.6,palette.cream);
  const museumFront=cityStructures.get('-149,-156');
  for(const x of [-10,-5,5,10]) cylinder(museumFront,x,4.4,15.2,.5,8.8,palette.cream);
  box(museumFront,0,8.8,15,25,.5,3.5,palette.cream);
  const clinicFront=cityStructures.get('-139,45');
  box(clinicFront,0,18.5,12.3,1.5,6,.3,'#fff4e5');box(clinicFront,0,18.5,12.5,5.5,1.5,.3,'#fff4e5');
  const fireFront=cityStructures.get('43,-153');
  for(const x of [-7,7]) box(fireFront,x,3.2,14.7,8,6.4,.4,'#8f554d');
  const zooGate=building(-170,188,36,16,8,'#9fbd87','WONDER ZOO');
  sign(zooGate,'WONDER ZOO',0,9.3,9,30,3,'#47714d');
  for(const venue of venueDefinitions) beacon(city,venue.x,venue.z,venue.color);
  // Clear shelters sit beside the street; the population module owns vehicles.
  for(const stop of busStops){
    const shelter=group(city,stop.x,stop.z);
    box(shelter,0,.2,-2,10,.25,5,palette.path);
    box(shelter,0,5.3,-2,10,.4,5,palette.teal);
    for(const x of [-4.5,4.5])cylinder(shelter,x,2.6,-3.5,.15,5.2,palette.navy);
    bench(shelter,0,-2.5);sign(shelter,'SCHOOL BUS',0,4.6,.5,9,1.4,palette.navy);
    interactables.push({id:'bus-stop-'+stop.id,mode:'city',x:stop.x,z:stop.z,label:'Ride between school and home',action:'transport'});
  }
  // A small civic landmark gives the square another tangible discovery.
  const monument=group(city,25,-37);
  cylinder(monument,0,.5,0,4.2,.8,'#d6c9ac');box(monument,0,2,0,4.7,2.6,4.7,'#e9dec5');
  box(monument,0,4.7,0,1.9,3.2,1.2,'#86a4a1');sphere(monument,0,6.9,0,1,'#86a4a1');
  const arm=box(monument,1.3,6.1,0,.55,3,.55,'#86a4a1');arm.rotation.z=-.55;
  const discoveryStar=mesh(monument,geometry('monument-star',()=>new THREE.OctahedronGeometry(1,0)),palette.gold,2.1,7.5,0);
  discoveryStar.userData.dynamic=true;animations.push(t=>discoveryStar.rotation.y=t*.25);
  sign(monument,'DISCOVERY',0,2.2,2.5,4.3,1.1,palette.navy);collider('city',25,-37,8,8);
  interactables.push({id:'monument',mode:'city',x:25,z:-30,label:'Discover the city monument',action:'discover:monument'});
  for (let i = 0; i < 9; i++) {
    const x = -240 + i * 60, z = -258;
    if (x > 140 && x < 195) continue;
    const h = 32 + (i * 17 % 38); building(x, z, 26, 23, h, ['#a4bac8','#c9b3c1','#b9c6b1'][i % 3]);
  }
  for (const [x,z] of [[-125,-94],[-125,20],[-125,126],[-18,122],[18,88],[96,122],[125,-88],[125,58],[-205,-205],[-205,205],[205,205],[206,-206]]) lamp(city,x,z);
  for (const [x,z,s] of [[25,90,1.3],[-40,91,1],[-96,15,1.1],[98,25,1.1],[-130,-20,.9],[-194,20,1.1],[-198,122,1.3],[-105,195,1.3],[24,196,1.3],[100,-193,1.1],[-24,-197,1.1],[240,174,1.25],[244,-170,1.3]]) tree(city,x,z,s);

  // Interior: actual hall with an open front for an unobstructed camera.
  const hall = scenes.hallway;
  box(hall, 0, -.18, 0, 28, .3, 44, '#e9d8b8');
  box(hall, 0, .02, 0, 5, .08, 44, '#b7d5c8');
  box(hall, 0, 5, -22, 28, 10, .6, '#f2e3c7');
  for (const x of [-14, 14]) { box(hall, x, 4, 0, .6, 8, 44, '#f2e3c7'); box(hall, x, 2.2, 0, .7, .4, 44, '#75aaa3'); }
  box(hall, 0, 3.6, -21.5, 7, 7.2, .4, '#4e8e99');
  sign(hall, 'CLASSROOM', 0, 8.3, -20.9, 10, 1.8);
  sign(hall, 'WONDER ACADEMY', 0, 10.5, -21, 22, 2.1, '#447e84');
  for (const x of [-11, 11]) for (const z of [-12,-7,-2,3,8]) {
    box(hall, x, 2.5, z, 3, 5, 3, x < 0 ? '#dab184' : '#88b9b4');
    box(hall, x + (x < 0 ? 1.56 : -1.56), 2.8, z, .12, .6, .12, palette.gold);
    collider('hallway', x, z, 3, 3);
  }
  sign(hall, 'RECESS →', 8.8, 6.7, -13, 7, 1.5, '#57946e');
  sign(hall, '← CITY', -8, 4.4, 16, 6, 1.5, palette.navy);
  beacon(hall, 0, -16); beacon(hall, 7, -16, '#b3dc8e');
  // Keep the recess action outside the lockers' collision footprint.
  interactables.find(i => i.id === 'hall-recess').x = 7;
  interactables.find(i => i.id === 'hall-recess').z = -16;
  for (const x of [-8, 8]) { cylinder(hall, x, 1, 17, 1.2, 1.8, '#c9946a'); sphere(hall, x, 3.1, 17, 1.6, palette.leaves, [.8,1.3,.8]); }

  // Classroom: centre aisle, seated classmates can be added at each desk.
  const classroom = scenes.classroom;
  box(classroom, 0, -.18, 0, 34, .3, 38, '#d9b88c');
  box(classroom, 0, 5, -19, 34, 10, .6, '#f2e2c3');
  for (const x of [-17, 17]) box(classroom, x, 4.5, 0, .5, 9, 38, '#f2e2c3');
  box(classroom, 0, 6, -18.5, 19, 5.8, .5, palette.wood); box(classroom, 0, 6, -18.15, 17.7, 4.7, .15, '#397c70');
  sign(classroom, 'JUDAH’S CLASSROOM', 0, 6, -17.98, 16.5, 2.3, '#397c70');
  for (const x of [-13, 13]) { box(classroom, x, 6.2, -18.5, 4, 5, .3, '#a9d8e3'); box(classroom, x, 6.2, -18.28, .15, 5, .1, '#fff5dd'); }
  box(classroom, 0, .1, -13.8, 23, .3, 5.5, '#7aafa1');
  for (const z of [-4, 3, 10]) for (const x of [-10, -5, 5, 10]) {
    box(classroom, x, 2.5, z, 3.7, .35, 2.5, '#dfae75');
    for (const side of [-1, 1]) box(classroom, x + side * 1.4, 1.2, z, .2, 2.4, 1.9, '#6b8392');
    box(classroom, x, 1.25, z + 2.4, 2.2, .3, 2.1, '#789fa5'); box(classroom, x, 2.25, z + 3.3, 2.2, 1.7, .3, '#789fa5');
    box(classroom, x, 2.75, z, 1.1, .12, .8, ['#9e91bb','#6da2b2','#d39078'][Math.round((z+4)/7)]);
    collider('classroom', x, z, 3.7, 2.5);
    collider('classroom', x, z + 2.4, 2.2, 2.1);
  }
  box(classroom, 10, 2.65, -12, 5.3, .4, 3.1, '#d5a773'); box(classroom, 10, 1.2, -12, 4.3, 2.4, 2.5, '#bb8b63');
  collider('classroom', 10, -12, 5.3, 3.1); beacon(classroom, 0, -9);

  // Recess is its own outdoor space: safe ring course, slide and swing station.
  const recess = scenes.recess;
  box(recess, 0, -.22, 0, 68, .4, 68, '#8fc28b');
  box(recess, 0, .04, 0, 19, .12, 44, '#81b9bb');
  box(recess, 0, .12, 0, .18, .03, 42, '#eff3d2');
  for (const x of [-9, 9]) box(recess, x, .12, 0, .18, .03, 42, '#eff3d2');
  for (const z of [-21,21]) box(recess, 0, .12, z, 18, .03, .18, '#eff3d2');
  const courtCircle = mesh(recess, geometry('court-circle', () => new THREE.TorusGeometry(4.4,.08,4,28)), '#eff3d2', 0, .16, 0); courtCircle.rotation.x = -Math.PI/2;
  fence(recess,0,-32,64); fence(recess,-32,0,64,Math.PI/2);
  fence(recess,32,-22,20,Math.PI/2); fence(recess,32,22,20,Math.PI/2);
  collider('recess',32,-22,.4,20);collider('recess',32,22,.4,20);
  fence(recess,-19,32,26); fence(recess,19,32,26);
  for (const [x,z,s] of [[-27,-25,1.1],[27,-25,1.1],[-27,22,.95],[27,22,.95]]) tree(recess,x,z,s);
  sign(recess, 'WONDER RECESS', 0, 7, -31, 25, 3, '#477f79');
  sign(recess, 'BACK TO SCHOOL', 0, 4.6, 31, 12, 1.9, palette.navy);
  bench(recess,-24,9,Math.PI/2); bench(recess,24,9,-Math.PI/2);
  // Slide's ride animation is controlled by the game, with these visible start/end markers.
  const slide = group(recess,-20,-14);
  box(slide,0,4.3,-3,4,.35,4,palette.gold);
  for(const x of [-1.6,1.6]){box(slide,x,2,-3,.25,4,3,palette.teal);box(slide,x,5,-3,.16,1.5,4,palette.teal);}
  const chute=box(slide,0,2.4,2.2,3,.25,10,'#dc8d72'); chute.rotation.x=.4;
  for(const x of [-1.6,1.6]){const rail=box(slide,x,2.7,2.2,.2,.7,10,palette.gold);rail.rotation.x=.4;}
  for(let i=0;i<5;i++)box(slide,0,.6+i*.8,-5.1,2.5,.15,.35,palette.teal);
  box(slide,0,.12,7,5,.15,3,'#e6cc91');
  const swings=group(recess,22,-12); const swingSeats=[];
  box(swings,0,5.8,0,10,.4,.4,palette.coral);
  for(const x of [-4.4,4.4])for(const z of [-1.5,1.5]){const pole=box(swings,x,2.9,z,.3,5.9,.3,palette.teal);pole.rotation.x=z>0?-.22:.22;}
  for(const x of [-2,2]){
    const assembly=new THREE.Group(); assembly.position.set(x,5.6,0);swings.add(assembly);
    for(const s of [-1,1])cylinder(assembly,s*.7,-2,0,.045,4,palette.navy);
    box(assembly,0,-4.1,0,2,.18,1.1,palette.gold);swingSeats.push(assembly);
  }
  animations.push(t=>swingSeats.forEach((seat,i)=>{seat.rotation.x=Math.sin(t*1.6+i)*.2;}));
  // Two broad stepping mats make the raised rings a readable jump challenge.
  for(const [x,z] of [[-8,-9],[10,7]]){box(recess,x,.28,z,3.5,.5,3.5,'#f1c56e');}
  const ringLocations=[[-10,17,1.25],[-16,7,1.25],[-8,-9,2.4],[0,-20,1.25],[12,-17,1.25],[15,-2,1.25],[10,7,2.4],[0,14,1.25]];
  ringLocations.forEach(([x,z,y],i)=>{
    const pickup=group(recess,x,z);pickup.position.y=y;
    const gold=mesh(pickup,geometry('pickup-ring',()=>new THREE.TorusGeometry(.9,.19,6,16)),palette.gold,0,0,0);
    gold.castShadow=false; const center=mesh(pickup,geometry('pickup-star',()=>new THREE.OctahedronGeometry(.33,0)),'#fff3b8',0,0,0);
    rings.push({mesh:pickup,x,z,y,id:'ring-'+i});
    animations.push(t=>{pickup.rotation.y=t*.9+i*.4;pickup.position.y=y+Math.sin(t*2+i)*.09;});
  });
  beacon(recess,0,26,'#bfe4d3');
  // The court is an east-side playground annex. It leaves the established ring
  // route, slide, swings, and school exit in their original positions.
  box(recess,49,-.22,0,38,.4,68,'#8fc28b');
  box(recess,34,.08,0,12,.12,9,palette.path);
  box(recess,49,.05,0,28,.15,44,'#bb8b72');
  for(const x of [35,63])box(recess,x,.16,0,.16,.03,44,'#fff4d8');
  for(const z of [-22,22])box(recess,49,.16,z,28,.03,.16,'#fff4d8');
  for(const z of [-12,12])box(recess,49,.17,z,10,.03,.15,'#fff4d8');
  for(const x of [44,54])box(recess,x,.17,-17,.15,.03,10,'#fff4d8');
  const centreCircle=mesh(recess,geometry('basket-court-circle',()=>new THREE.TorusGeometry(4.1,.07,4,24)),'#fff4d8',49,.18,0);centreCircle.rotation.x=-Math.PI/2;
  cylinder(recess,49,3.7,-20,.22,7.4,palette.navy);
  box(recess,49,7.1,-19.6,8,4.4,.25,'#fff3de');box(recess,49,6.6,-19.4,3.8,2.4,.1,palette.coral);
  box(recess,49,6.2,-17.9,.25,.3,3.2,palette.navy);
  const rim=mesh(recess,geometry('basket-rim',()=>new THREE.TorusGeometry(1.25,.12,6,24)),palette.coral,49,6.2,-16);rim.rotation.x=-Math.PI/2;
  for(let i=0;i<8;i++){const a=i*Math.PI/4;const net=cylinder(recess,49+Math.cos(a)*.98,5.45,-16+Math.sin(a)*.98,.028,1.4,'#fff5de');net.rotation.z=Math.cos(a)*.14;net.rotation.x=-Math.sin(a)*.14;}
  const ball=group(recess,49,10);ball.position.y=1.1;ball.name='Playable basketball';
  sphere(ball,0,0,0,.62,'#d68b49');
  const seamGeometry=geometry('basket-seam',()=>new THREE.TorusGeometry(.62,.016,4,24));
  for(const axis of ['x','y','z']){const seam=mesh(ball,seamGeometry,'#624c3b',0,0,0);seam.rotation[axis]=Math.PI/2;}
  const basketball={ball,hoop:{x:49,y:6.2,z:-16},launch:{x:49,z:10},court:{x:49,z:0,w:28,d:44}};
  interactables.push({id:'basketball-court',mode:'recess',x:49,z:10,label:'Play basketball',action:'basketball'});
  fence(recess,68,0,64,Math.PI/2);fence(recess,50,-32,36);fence(recess,50,32,36);
  sign(recess,'BASKETBALL',49,5.5,28,18,2.3,palette.navy);beacon(recess,49,10,palette.gold);

  const exhibits=[];
  const seats={
    cafe:{x:-10,y:.7,z:-1,rotation:Math.PI,exit:{x:-10,z:2}},
    home:{x:-10,y:.7,z:3,rotation:0,exit:{x:-10,z:9}}
  };
  const sleepSpot={x:10,y:2.15,z:-9.8,rotation:0,exit:{x:10,z:-6}};
  function link(parent,from,to,radius,color){
    const a=new THREE.Vector3(...from),b=new THREE.Vector3(...to),delta=b.clone().sub(a);
    const part=cylinder(parent,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,radius,delta.length(),color);
    part.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return part;
  }
  function eyes(parent,x,y,z,spread=.35,size=.11){
    for(const side of [-1,1]){sphere(parent,x+side*spread,y,z,size,'#fff8e9');sphere(parent,x+side*spread,y,z+size*.8,size*.48,'#33434b');}
  }
  function roomShell(id,floorColor='#e7d5b6',wallColor='#f0e3cb'){
    const g=scenes[id],b=bounds[id],w=b.maxX*2+3,d=b.maxZ*2+3;
    box(g,0,-.2,0,w,.35,d,floorColor);
    box(g,0,5.4,-b.maxZ-1,w,10.8,.5,wallColor);
    for(const x of [-b.maxX-1,b.maxX+1])box(g,x,3.3,0,.5,6.6,d,wallColor);
    box(g,0,.02,0,5,.05,d,'#d5ded0');
    sign(g,venueInfo[id].label.toUpperCase(),0,9.2,-b.maxZ-.6,Math.min(w-6,30),2.1,palette.navy);
    sign(g,'RETURN TO CITY',0,3.4,b.maxZ+.4,12,1.6,palette.navy);
    beacon(g,spawns[id].x,spawns[id].z,'#b5d6bb');return g;
  }
  function station(mode,id,label,x,z,w=10,d=7,approach={x,z:z+d/2+2.5}){
    const g=group(scenes[mode],x,z);g.name=id;g.userData.exhibitId=id;
    box(g,0,.2,0,w,.4,d,'#d3c6ad');
    sign(g,label,0,6.7,-d/2-.3,w,1.4,palette.navy);
    collider(mode,x,z,w,d);
    interactables.push({id,mode,x:approach.x,z:approach.z,label,action:'discover:'+id});
    exhibits.push({id,mode,label,object:g,approach});beacon(scenes[mode],approach.x,approach.z,'#e9c977');return g;
  }
  function desk(parent,x,z,color=palette.wood){
    box(parent,x,2.45,z,5,.3,3.4,color);
    for(const sx of [-1,1])for(const sz of [-1,1])box(parent,x+sx*2,1.15,z+sz*1.25,.22,2.3,.22,palette.navy);
  }
  function openBook(parent,x,y,z,color='#c49c91'){
    const left=box(parent,x-.48,y,z,.92,.12,1.3,'#fff0d3');left.rotation.z=.12;
    const right=box(parent,x+.48,y,z,.92,.12,1.3,'#fff0d3');right.rotation.z=-.12;
    box(parent,x,y-.12,z,2,.1,1.4,color);
  }

  // Museum: six walkable galleries around a broad central aisle.
  roomShell('museum','#d6c3ad','#eee3cf');
  const fossils=station('museum','museum-fossils','FOSSILS',-19,-24,13,9);
  const ivory='#eee2bd';
  link(fossils,[-3,3.7,0],[2.8,4.5,0],.22,ivory);
  for(let i=0;i<7;i++){
    const x=-3+i*.85,y=3.7+i*.11;sphere(fossils,x,y,0,.28,ivory);
    if(i<6)for(const side of [-1,1])link(fossils,[x,y,0],[x-.15,y-1.25,side*.9],.09,ivory);
  }
  link(fossils,[-3,3.7,0],[-5.5,2.3,0],.12,ivory);
  for(const x of [-1.8,1.8])for(const side of [-1,1]){link(fossils,[x,3.9,side*.6],[x-.3,1.8,side*1.3],.14,ivory);link(fossils,[x-.3,1.8,side*1.3],[x+.4,.7,side*1.4],.12,ivory);}
  sphere(fossils,3.5,4.6,0,.9,ivory,[1.3,.8,.7]);box(fossils,4.1,4.15,.25,1.5,.25,.75,ivory);
  sphere(fossils,3.8,4.8,.55,.15,'#8b7d69');
  const space=station('museum','museum-space','SPACE',19,-24,13,9);
  cylinder(space,0,2.6,0,1.2,4.4,'#eae8dc');cone(space,0,5.7,0,1.2,2,'#dc927a',10);
  cylinder(space,0,.5,0,.7,.6,palette.gold);sphere(space,0,3.4,1.12,.5,'#70adbc',[1,1,.2]);
  for(const side of [-1,1]){const fin=box(space,side*1.3,1.2,0,.65,2.2,1.4,palette.coral);fin.rotation.z=-side*.25;}
  const planetOrbit=group(space,0,0);planetOrbit.position.y=4.7;
  sphere(planetOrbit,-4,0,0,.9,'#b78eaf');sphere(planetOrbit,3.8,.6,0,.55,'#e5b861');
  animations.push(t=>planetOrbit.rotation.y=t*.13);
  const inventions=station('museum','museum-inventions','INVENTIONS',-19,-4,13,9);
  box(inventions,0,1,0,7,1.5,4,'#86aba8');
  for(const x of [-2,2]){const gear=mesh(inventions,geometry('invention-wheel',()=>new THREE.TorusGeometry(1.2,.24,6,12)),palette.gold,x,2.9,2.1);gear.userData.dynamic=true;animations.push(t=>gear.rotation.z=t*(x<0?.3:-.3));}
  cylinder(inventions,0,3.8,-.6,.2,5.5,palette.navy);
  const rotor=group(inventions,0,-.5);rotor.position.y=6;
  for(let i=0;i<3;i++){const blade=box(rotor,0,1.1,0,.45,2.3,.18,'#e9dbc0');blade.rotation.z=i*Math.PI*2/3;blade.position.set(Math.sin(i*Math.PI*2/3)*1.1,Math.cos(i*Math.PI*2/3)*1.1,0);}
  animations.push(t=>rotor.rotation.z=t*.7);
  const art=station('museum','museum-art','ART & COLOR',19,-4,13,9);
  for(const [i,x] of [[0,-4],[1,0],[2,4]]){
    box(art,x,3.5,-.5,3.4,4.5,.3,palette.wood);box(art,x,3.5,-.3,2.9,4,.14,'#f8edce');
    sphere(art,x+.3,4.2,-.1,.8,['#dc927a','#86afab','#c4a4ce'][i],[1,1,.1]);
    const shape=box(art,x-.35,2.9,-.04,1.7,1.4,.12,['#86afab','#c4a4ce','#e4bc6f'][i]);shape.rotation.z=.35;
  }
  const earth=station('museum','museum-earth','OUR EARTH',-19,16,13,9);
  cylinder(earth,0,1.1,0,.8,1.7,palette.navy);const globe=group(earth,0,0);globe.position.y=3.7;
  sphere(globe,0,0,0,2.6,'#83bed2');sphere(globe,-.9,.8,2.2,.9,'#86b881',[.8,1.4,.15]);sphere(globe,.8,-.8,2.2,.85,'#86b881',[1.2,.8,.15]);sphere(globe,.2,2.1,.9,.6,'#dce6d4',[1,.35,1]);
  animations.push(t=>globe.rotation.y=t*.12);
  const history=station('museum','museum-history','HISTORY',19,16,13,9);
  for(const x of [-3,3])cylinder(history,x,2.8,0,.55,5.2,'#e7d3aa');box(history,0,5.3,0,7.5,.65,2.3,'#e7d3aa');
  box(history,0,1.1,1,4,1.5,2.5,palette.wood);openBook(history,0,2,1,'#9c7187');
  box(history,0,3.4,-.7,2.8,2.2,.3,'#b9b390');

  // City hall: civic choices, services, and a comfortable listening circle.
  roomShell('cityhall','#d9ccab');
  const vote=station('cityhall','cityhall-vote','MAKE A CHOICE',-10,-10,9,7);
  box(vote,0,2.1,0,3.3,3.5,3,palette.teal);box(vote,0,3.9,0,3.6,.3,3.3,palette.cream);box(vote,0,4.08,0,1.5,.05,.22,palette.navy);
  const ballot=box(vote,.1,4.8,0,1,.8,.07,'#fff4d7');ballot.rotation.z=-.3;
  const services=station('cityhall','cityhall-services','CITY SERVICES',10,-10,9,7);
  for(const [i,x] of [[0,-2.6],[1,0],[2,2.6]]){box(services,x,1.4,0,2,2.3,2,['#8ebbc7','#b8b57f','#c299b4'][i]);cone(services,x,3,0,1.5,1.2,palette.coral,4).rotation.y=Math.PI/4;}
  const listening=station('cityhall','cityhall-listening','LISTEN TOGETHER',0,3,7,5);
  for(const side of [-1,1])bench(listening,side*2,0,side*Math.PI/2);

  // Cafe: a reading desk and a real instrument corner rather than a blank room.
  const cafe=roomShell('cafe','#d5bda0','#f0ddc5');
  box(cafe,0,2,-17,26,3.8,3,'#bb8c68');collider('cafe',0,-17,26,3);
  for(const x of [-8,-3,3,8]){cylinder(cafe,x,4.2,-17,.5,.8,'#fff0d0');cylinder(cafe,x,4.65,-17,.36,.06,'#805e49');}
  const study=station('cafe','cafe-study','STUDY CORNER',-10,-5,8,7,{x:-10,z:2});desk(study,0,0);openBook(study,0,2.68,0);bench(study,0,4,Math.PI);
  const music=station('cafe','cafe-music','MUSIC CORNER',10,-5,8,7,{x:10,z:2});
  box(music,-1,2,0,4.7,3.7,1.8,'#665f67');box(music,-1,2.8,1.3,4.6,.15,1.2,'#fff0d8');
  for(let i=0;i<10;i++)box(music,-3+i*.44,2.91,1.1,.2,.08,.6,'#3e4550');
  sphere(music,2.5,1.65,1,1,'#cc9861',[.8,1.2,.3]);sphere(music,2.5,1.9,1.3,.3,'#70513b',[1,1,.1]);box(music,2.5,3.6,1,.3,3.1,.2,palette.wood);

  // Clinic: clear body models are objects children can stand beside and inspect.
  roomShell('clinic','#c9d8d3','#e8efdf');
  const heart=station('clinic','clinic-heart','YOUR HEART',-10,-10,8,7);
  cylinder(heart,0,.9,0,2,.8,'#e4d6bd');sphere(heart,-.7,3.3,0,1.2,'#d78785');sphere(heart,.7,3.3,0,1.2,'#d78785');
  const heartTip=cone(heart,0,2,0,1.6,2.6,'#d78785',6);heartTip.rotation.z=Math.PI;
  const lungs=station('clinic','clinic-lungs','YOUR LUNGS',10,-10,8,7);
  cylinder(lungs,0,4.5,0,.23,3.2,'#c69284');for(const side of [-1,1]){sphere(lungs,side*1.2,2.8,0,1.2,'#dfaaa6',[.9,1.65,.6]);link(lungs,[0,4,0],[side*1.1,3.3,.7],.12,'#b97e76');}
  const bones=station('clinic','clinic-bones','YOUR BONES',10,3,8,7);
  sphere(bones,0,5,0,.75,'#eee5c9');link(bones,[0,4.2,0],[0,2,0],.19,ivory);
  for(const side of [-1,1]){link(bones,[0,3.8,0],[side*1.6,2.5,0],.13,ivory);link(bones,[0,2,0],[side*.8,.6,0],.16,ivory);}
  for(let i=0;i<4;i++)box(bones,0,3.5-i*.38,0,2.1-i*.12,.12,.5,ivory);
  box(scenes.clinic,-10,1.8,4,7,.7,3.5,'#f0e9d6');box(scenes.clinic,-12.2,2.3,4,1.4,.35,3,'#b4cdd3');collider('clinic',-10,4,7,3.5);

  roomShell('police','#c6d1d5','#e5e8dc');
  const crossing=station('police','police-crossing','CROSS SAFELY',-10,-10,9,8);
  box(crossing,0,.45,0,8,.16,7,palette.road);for(let z=-2.5;z<=2.5;z+=1.25)box(crossing,0,.55,z,6,.05,.6,'#fff1cf');
  cylinder(crossing,3.4,2.7,-2.7,.15,5,palette.navy);box(crossing,3.4,4.5,-2.7,1.25,2.8,.8,palette.navy);
  for(const [y,c]of[[5.25,'#cf8274'],[4.5,'#d6bc70'],[3.75,'#82ba93']])sphere(crossing,3.4,y,-2.2,.3,c,[1,1,.25]);
  const help=station('police','police-help','ASK FOR HELP',10,-10,9,8);desk(help,0,0,'#8faab4');
  box(help,0,3.4,-.5,2.7,1.5,.3,palette.navy);box(help,0,3.5,-.28,2.2,.9,.1,'#9ec5c7');openBook(help,1.4,2.7,1);

  roomShell('fire','#d4bda6','#f0dfc6');
  const equipment=station('fire','fire-equipment','FIRE EQUIPMENT',-10,-10,9,8);
  cylinder(equipment,-2,1.9,0,.85,2.7,palette.coral);sphere(equipment,-2,3.3,0,.86,palette.coral,[1,.45,1]);
  for(const x of [-3.1,-.9]){const nozzle=cylinder(equipment,x,2.3,0,.38,.7,palette.navy);nozzle.rotation.z=Math.PI/2;}
  const hose=mesh(equipment,geometry('fire-hose',()=>new THREE.TorusGeometry(1.25,.22,6,16)),palette.gold,1.5,1.6,1);hose.rotation.x=.2;
  sphere(equipment,1.2,4.1,0,1.1,palette.gold,[1,.65,.9]);box(equipment,1.2,3.6,.2,2.7,.18,2,palette.gold);
  const exit=station('fire','fire-exit','PLAN A SAFE EXIT',10,-10,9,8);
  box(exit,0,2.7,0,5.8,4.8,.6,'#e8ddbf');box(exit,0,1.8,.4,1.8,3,.4,'#78a995');
  for(const x of [-1.9,1.9])box(exit,x,3.5,.4,1.3,1.3,.2,'#9ecbd4');
  sign(exit,'EXIT',0,5.4,.4,4.5,1.2,'#4e866c');

  // A complete apartment uses distinct sleeping, reading and homework spaces.
  const home=roomShell('home','#d6bd9e','#eee0c8');
  box(home,-10,2,-14,10,3.8,3,'#a4b5aa');box(home,-10,4,-14,10,.3,3.4,'#e5ddc7');collider('home',-10,-14,10,3.4);
  box(home,-13.5,5.9,-14,2.9,7.5,2.9,'#e3e6d8');
  const homework=station('home','home-homework','HOMEWORK DESK',10,3,8,7,{x:10,z:9});desk(homework,0,0);openBook(homework,0,2.65,0);
  cylinder(homework,1.9,3.2,-.5,.14,1.2,palette.navy);cone(homework,1.9,3.9,-.5,.8,.7,palette.gold,8);
  const story=station('home','home-story','STORY SOFA',-10,3,8,7,{x:-10,z:9});
  box(story,0,1.1,0,6.5,1.4,2.7,'#99b5b0');box(story,0,2.2,-1.2,6.5,2.1,.5,'#99b5b0');for(const x of [-3,3])box(story,x,1.8,0,.7,1.7,2.8,'#8ca6a3');
  box(story,1.6,2.1,-.5,1.2,1.1,.5,'#e0ba79');openBook(story,-.8,1.85,.3);
  const bed=station('home','home-bed','RESTFUL BEDROOM',10,-12,8,7,{x:10,z:-6});
  box(bed,0,1.1,0,6.4,1.5,5.5,'#a4b6cd');box(bed,0,2.2,-2.5,6.4,2.6,.5,palette.wood);box(bed,0,2.05,-1.7,4.8,.5,1.5,'#eee7d3');box(bed,0,1.95,1,6.1,.2,3.4,'#c9abc5');

  // Zoo habitats share an open central path; barriers keep animal spaces separate.
  const zoo=scenes.zoo;box(zoo,0,-.2,0,84,.35,90,'#a4c78c');box(zoo,0,.04,0,20,.1,88,palette.path);
  for(const z of [-14,14])box(zoo,0,.06,z,82,.1,6,palette.path);
  fence(zoo,0,-44,82);fence(zoo,-41,0,88,Math.PI/2);fence(zoo,41,0,88,Math.PI/2);
  sign(zoo,'WONDER ZOO',0,8,-43,25,3,'#4b7956');sign(zoo,'RETURN TO CITY',0,4.8,43,14,1.8,palette.navy);beacon(zoo,0,38,'#b5d6bb');
  const animals=[];
  function habitat(id,label,x,z,color){
    const g=group(zoo,x,z);g.name=id;box(g,0,.03,0,24,.16,20,color);collider('zoo',x,z,24,20);
    fence(g,0,-10,24,0,'#8a795e');fence(g,0,10,24,0,'#8a795e');fence(g,-12,0,20,Math.PI/2,'#8a795e');fence(g,12,0,20,Math.PI/2,'#8a795e');
    sign(g,label,0,3.7,10.2,16,1.7,'#52735b');
    const approach={x:x<0?-11:11,z};interactables.push({id,mode:'zoo',...approach,label,action:'discover:'+id});exhibits.push({id,mode:'zoo',label,object:g,approach});beacon(zoo,approach.x,z,palette.gold);return g;
  }
  const elephant=habitat('zoo-elephant','ELEPHANT',-25,-27,'#b8bd91');
  const elephantBody=group(elephant,0,0);sphere(elephantBody,0,4.1,-1,3,'#a1a8ac',[1.35,1,1.5]);sphere(elephantBody,0,5,3,2,'#a1a8ac',[1,1,.85]);
  for(const side of [-1,1]){sphere(elephantBody,side*2,5,2.5,1.6,'#a8afb1',[1.1,1.15,.25]);for(const z of [-3,1])cylinder(elephantBody,side*2,1.9,z,.68,3.4,'#969fa4');}
  const trunk=group(elephantBody,0,4.8);trunk.position.y=4.5;link(trunk,[0,0,0],[.1,-1.8,.5],.46,'#a1a8ac');link(trunk,[.1,-1.8,.5],[.8,-2.9,.8],.35,'#a1a8ac');eyes(elephantBody,0,5.4,4.4,.75,.16);
  animations.push(t=>trunk.rotation.x=Math.sin(t*.7)*.1);animals.push({id:'elephant',mode:'zoo',object:elephantBody});
  const giraffe=habitat('zoo-giraffe','GIRAFFE',25,-27,'#b5c48b');
  const giraffeBody=group(giraffe,0,0);sphere(giraffeBody,0,4.1,0,2.2,'#d8bc78',[1,1,1.5]);
  for(const side of [-1,1])for(const z of [-1.8,1.8])cylinder(giraffeBody,side*1.3,2,z,.24,4,'#d8bc78');
  const neck=link(giraffeBody,[0,4.6,1.4],[0,9.5,2.2],.65,'#d8bc78');sphere(giraffeBody,0,9.8,2.8,1,'#d8bc78',[.7,.8,1.4]);eyes(giraffeBody,0,10,3.9,.4,.13);
  for(const side of [-1,1]){link(giraffeBody,[side*.35,10.3,2.5],[side*.45,11.2,2.6],.09,'#aa8657');sphere(giraffeBody,side*.45,11.25,2.6,.17,'#947452');sphere(giraffeBody,side*.8,10.1,2.5,.35,'#d8bc78',[1.3,.5,.55]);}
  for(const [x,y,z]of[[-1.7,4.3,.8],[1.7,4.5,.1],[0,5.5,2.05],[0,7,2.35],[0,8.4,2.55],[-.7,4.7,2.5]])sphere(giraffeBody,x,y,z,.35,'#ae8957',[1,.9,.2]);animals.push({id:'giraffe',mode:'zoo',object:giraffeBody});
  const penguins=habitat('zoo-penguin','PENGUINS',-25,0,'#cee1da');cylinder(penguins,0,.27,-3,6,.3,palette.water);
  for(let i=0;i<3;i++){const p=group(penguins,-5+i*4,3+(i%2));sphere(p,0,1.8,0,1.1,'#405364',[.8,1.5,.7]);sphere(p,0,1.65,.6,.9,'#f0ead6',[.72,1.35,.2]);sphere(p,0,3.1,0,.7,'#405364');eyes(p,0,3.2,.6,.25,.12);const beak=cone(p,0,2.95,.85,.25,.6,'#e1ad57',6);beak.rotation.x=Math.PI/2;for(const side of [-1,1]){sphere(p,side*.42,.42,.5,.35,'#e1ad57',[1,.35,1.4]);const wing=sphere(p,side*.9,1.9,0,.5,'#405364',[.28,1.8,.5]);wing.rotation.z=-side*.3;}animations.push(t=>p.rotation.z=Math.sin(t*1.4+i)*.04);animals.push({id:'penguin-'+i,mode:'zoo',object:p});}
  const tiger=habitat('zoo-tiger','TIGER',25,0,'#91b181');tree(tiger,-8,-6,.65);
  const tigerBody=group(tiger,0,0);sphere(tigerBody,0,2.5,0,1.8,'#d7a05f',[1.05,1,1.8]);sphere(tigerBody,0,3.1,2.7,1.2,'#d7a05f');sphere(tigerBody,0,2.75,3.65,.65,'#f0d8a4',[1,.65,.35]);eyes(tigerBody,0,3.35,3.65,.42,.14);
  for(const side of [-1,1]){sphere(tigerBody,side*.83,4.1,2.5,.4,'#c28c51');for(const z of [-1.8,1.6])cylinder(tigerBody,side*1.1,1.2,z,.4,2.1,'#d7a05f');for(const z of [-1.5,-.5,.6,1.5])box(tigerBody,side*1.65,2.7,z,.13,1.5,.28,'#68553f');}
  const tail=group(tigerBody,0,-2.7);link(tail,[0,2.6,0],[1.3,3.3,-2.7],.14,'#d7a05f');animations.push(t=>tail.rotation.y=Math.sin(t*.9)*.25);animals.push({id:'tiger',mode:'zoo',object:tigerBody});
  const tortoise=habitat('zoo-tortoise','TORTOISE',-25,27,'#b9c395');
  const tortoiseBody=group(tortoise,0,0);sphere(tortoiseBody,0,1.5,0,2.7,'#778e5c',[1,.65,1.3]);sphere(tortoiseBody,0,1.5,3.25,.7,'#a9ac74',[.8,.7,1.2]);eyes(tortoiseBody,0,1.7,3.9,.28,.1);
  for(const side of [-1,1])for(const z of [-2,2])sphere(tortoiseBody,side*2,.65,z,.7,'#a9ac74',[.8,.65,1]);
  for(const x of [-1,0,1])box(tortoiseBody,x,3,0,.07,.06,3.5,'#aabb80');animals.push({id:'tortoise',mode:'zoo',object:tortoiseBody});
  const habitats=habitat('zoo-habitats','HABITATS',25,27,'#c7c39b');
  tree(habitats,-5,-2,.9);cylinder(habitats,4,.3,1,4,.3,palette.water);for(const [x,z]of[[0,-5],[5,-5],[-2,4]])sphere(habitats,x,.9,z,1.4,'#a7b2a4',[1.3,.75,1]);

  // Park birds, pond ducks, and a rabbit are visible wildlife, independent of NPCs.
  const wildlife=[];
  function bird(parent,x,z,color,duck=false){
    const g=group(parent,x,z);sphere(g,0,.7,0,.5,color,[1.15,.8,1.4]);sphere(g,0,1.25,.45,.34,color);
    const beak=cone(g,0,1.18,.85,.17,.43,'#dda957',6);beak.rotation.x=Math.PI/2;eyes(g,0,1.3,.7,.14,.065);
    for(const side of [-1,1])sphere(g,side*.42,.8,0,.34,color,[.3,.7,1.1]);
    if(!duck)for(const side of [-1,1])link(g,[side*.18,.45,0],[side*.18,.14,.12],.04,'#a87a4d');
    wildlife.push(g);return g;
  }
  for(let i=0;i<3;i++){const duck=bird(city,-83+i*2,-65+i%2,'#e3c993',true);animations.push(t=>{duck.position.x=-83+i*2+Math.sin(t*.3+i)*1.2;duck.position.z=-65+i%2+Math.cos(t*.3+i)*1.1;duck.rotation.y=-t*.3-i;});}
  const robin=bird(city,-48,-61,'#bd8c76');const bluebird=bird(city,-52,-63,'#88acc1');
  animations.push(t=>{robin.position.y=Math.max(0,Math.sin(t*1.6))*.22;bluebird.rotation.y=Math.sin(t*.8)*.4;});
  const rabbit=group(city,-88,-41);sphere(rabbit,0,.65,0,.65,'#d9cbb2',[.8,.9,1.1]);sphere(rabbit,0,1.25,.55,.45,'#d9cbb2');for(const side of [-1,1])sphere(rabbit,side*.22,1.95,.4,.35,'#d9cbb2',[.4,1.65,.5]);eyes(rabbit,0,1.35,.9,.17,.07);wildlife.push(rabbit);
  interactables.push({id:'park-birds',mode:'city',x:-48,z:-58,label:'Observe the park wildlife',action:'discover:park-birds'});

  // Batched static geometry keeps a full city practical on ordinary devices.
  // Recurse first so each tree or building can still be independently culled.
  const staticGroups=[];root.traverse(o=>{if(o.isGroup)staticGroups.push(o);});
  for(const g of staticGroups.reverse())batchStatics(g);
  // Keep every group's materials private for reliable per-building occlusion.
  for(const g of occluders){
    const copies=new Map();g.traverse(o=>{if(o.isMesh){const original=o.material;if(!copies.has(original)){const copy=original.clone();copies.set(original,copy);materials.set('occlusion-'+o.id,copy);}o.material=copies.get(original);}});
  }
  root.updateMatrixWorld(true);
  return {root,scenes,colliders,bounds,spawns,landmarks,interactables,rings,plants,animations,occluders,mapFeatures,swingSeats,venueInfo,basketball,busStops,populationSpots,exhibits,animals,wildlife,seats,sleepSpot,
    dispose(){root.traverse(o=>{if(o.isMesh&&o.material&&!Array.isArray(o.material))o.material.dispose();});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());}
  };
}
