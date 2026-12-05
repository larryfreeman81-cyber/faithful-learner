import * as THREE from './vendor/three.module.min.js';

/** Small, deliberate districts share one geometry cache. Interiors are separate
 * scene groups so there is no exterior wall or collision leaking into a room. */
export function createWorld() {
  const root = new THREE.Group();
  const scenes = Object.fromEntries(['city', 'hallway', 'classroom', 'recess'].map(name => {
    const group = new THREE.Group(); group.name = name; group.visible = name === 'city'; root.add(group); return [name, group];
  }));
  const colliders = { city: [], hallway: [], classroom: [], recess: [] };
  const bounds = {
    city: { minX: -278, maxX: 278, minZ: -278, maxZ: 278 },
    hallway: { minX: -12.5, maxX: 12.5, minZ: -19, maxZ: 20 },
    classroom: { minX: -15, maxX: 15, minZ: -16.5, maxZ: 17 },
    recess: { minX: -29, maxX: 29, minZ: -29, maxZ: 29 }
  };
  const spawns = { city: { x: 0, z: 18 }, hallway: { x: 0, z: 18 }, classroom: { x: 0, z: 12 }, recess: { x: 0, z: 18 } };
  const landmarks = [
    { id: 'square', label: 'Town Square', x: 0, z: 18, color: '#e9bb60' },
    { id: 'academy', label: 'Wonder Academy', x: 70, z: -22, color: '#eaa96f' },
    { id: 'park', label: 'Discovery Park', x: -65, z: -38, color: '#69a981' },
    { id: 'library', label: 'Story Library', x: -80, z: 84, color: '#9c8fc2' },
    { id: 'riverside', label: 'River Walk', x: 138, z: 20, color: '#67b9cf' }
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
    [42,-83,24,19,21,'#98b8b5','ART'],[82,-86,24,19,18,'#d69bb2','FLOWERS'],[-21,-66,19,22,25,'#9eaed1','CAFE'],[-134,-45,24,29,25,'#d6b98c',''],
    [-174,-55,24,24,20,'#8fb4ad',''],[-174,-89,26,20,17,'#dcb59e',''],[-139,45,25,24,29,'#a0b6cc',''],[-178,45,27,26,20,'#db9c89',''],
    [-140,84,25,20,18,'#b3c399',''],[-176,84,26,20,22,'#c7add1',''],[42,146,24,24,26,'#d6ad86',''],[79,154,23,28,35,'#98b4c8',''],
    [-46,151,30,28,34,'#aabeb0',''],[-84,159,23,23,25,'#d0a0ba',''],[-141,160,29,28,32,'#c2b98f',''],[-181,151,26,25,23,'#b9aac9',''],
    [43,-153,27,29,29,'#c3a2b9',''],[81,-154,24,27,34,'#b8bc93',''],[-50,-156,28,24,30,'#b2c1cf',''],[-90,-158,25,24,24,'#dda993',''],
    [-149,-156,27,28,40,'#b7b9ca',''],[-185,-162,23,23,29,'#a4c4b5',''],[245,-42,27,29,36,'#b6b4c9',''],[247,51,25,27,28,'#d6b290','']
  ];
  cityBuildings.forEach(args => building(...args));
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
  fence(recess,0,-32,64); fence(recess,-32,0,64,Math.PI/2); fence(recess,32,0,64,Math.PI/2);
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
  // Batched static geometry keeps a full city practical on ordinary devices.
  // Recurse first so each tree or building can still be independently culled.
  const staticGroups=[];root.traverse(o=>{if(o.isGroup)staticGroups.push(o);});
  for(const g of staticGroups.reverse())batchStatics(g);
  // Keep every group's materials private for reliable per-building occlusion.
  for(const g of occluders){
    const copies=new Map();g.traverse(o=>{if(o.isMesh){const original=o.material;if(!copies.has(original)){const copy=original.clone();copies.set(original,copy);materials.set('occlusion-'+o.id,copy);}o.material=copies.get(original);}});
  }
  root.updateMatrixWorld(true);
  return {root,scenes,colliders,bounds,spawns,landmarks,interactables,rings,plants,animations,occluders,mapFeatures,swingSeats,
    dispose(){root.traverse(o=>{if(o.isMesh&&o.material&&!Array.isArray(o.material))o.material.dispose();});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());}
  };
}
