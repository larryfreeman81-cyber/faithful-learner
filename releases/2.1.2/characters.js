import * as THREE from './vendor/three.module.min.js';

// All figures face +Z. Their root transform belongs to the game, not animation.
// Shared low-poly geometry keeps a classroom of children inexpensive to draw.
const geometryCache = new Map();
const materialCache = new Map();
let characterNumber = 0;

function material(color, roughness = 0.88) {
  const key = `${color}:${roughness}`;
  if (!materialCache.has(key)) materialCache.set(key, new THREE.MeshStandardMaterial({ color, roughness }));
  return materialCache.get(key);
}

function geometry(key, create) {
  if (!geometryCache.has(key)) geometryCache.set(key, create());
  return geometryCache.get(key);
}

const sphere = geometry('sphere', () => new THREE.SphereGeometry(1, 10, 7));
const faceSphere = geometry('face', () => new THREE.SphereGeometry(1, 16, 12));
const box = geometry('box', () => new THREE.BoxGeometry(1, 1, 1));
const smileGeometry = geometry('smile', () => new THREE.TorusGeometry(1, 0.13, 4, 12, Math.PI));

function mesh(parent, shape, surface, position, scale = [1, 1, 1]) {
  const item = new THREE.Mesh(shape, surface);
  item.position.set(...position);
  item.scale.set(...scale);
  item.castShadow = true;
  item.receiveShadow = true;
  parent.add(item);
  return item;
}

function ellipsoid(parent, surface, x, y, z, sx, sy, sz, detailed = false) {
  return mesh(parent, detailed ? faceSphere : sphere, surface, [x, y, z], [sx, sy, sz]);
}

function capsule(parent, surface, radius, length, x, y, z, sx = 1, sz = 1) {
  const shape = geometry(`capsule:${radius}:${length}`, () => new THREE.CapsuleGeometry(radius, length, 3, 10));
  return mesh(parent, shape, surface, [x, y, z], [sx, 1, sz]);
}

function segment(parent, surface, from, to, radius) {
  const start = new THREE.Vector3(...from);
  const end = new THREE.Vector3(...to);
  const delta = end.clone().sub(start);
  const shape = geometry('branch', () => new THREE.CylinderGeometry(0.7, 1, 1, 7));
  const item = mesh(parent, shape, surface, start.clone().add(end).multiplyScalar(0.5).toArray(), [radius, delta.length(), radius]);
  item.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  return item;
}

function group(parent, x = 0, y = 0, z = 0) {
  const item = new THREE.Group();
  item.position.set(x, y, z);
  parent.add(item);
  return item;
}

function ease(current, desired, dt, speed = 12) {
  return current + (desired - current) * (1 - Math.exp(-speed * dt));
}

function makePerson({ shirt = '#efad55', skin = '#b87a50', hair = '#302d34', scale = 1, adult = false, lion = false } = {}) {
  const root = new THREE.Group();
  root.name = lion ? 'Judah the Lion teacher' : adult ? 'Wonder Academy teacher' : 'Wonder City explorer';
  if (lion) { root.userData.characterId = 'judah'; root.userData.species = 'lion'; }
  root.scale.setScalar(scale);
  const pose = group(root);
  const skinMat = material(skin);
  const hairMat = material(hair);
  // The shirt is owned by this figure so changing profiles never recolors classmates.
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.86 });
  const trousers = material(adult ? '#3d5865' : '#3d648a');
  const shoes = material(adult ? '#564843' : '#eae4d4');
  const sole = material('#526779');
  const eyeWhite = material('#fffef4', 0.5);
  const eyeDark = material('#302a35', 0.5);
  const rosy = material('#d48b78');
  const mouthMat = material('#703f47');
  const bagMat = material('#4d9993');

  capsule(pose, trousers, 0.31, 0.24, 0, 1.7, 0, 1.95, 1.1);
  const torso = capsule(pose, shirtMat, 0.51, 0.33, 0, 2.28, 0, 1.19, 0.74);
  capsule(pose, skinMat, 0.18, 0.18, 0, 2.99, 0.03);
  ellipsoid(pose, material('#fff4d5'), 0, 2.85, 0.23, 0.23, 0.09, 0.17);
  mesh(pose, box, material('#f5e7b5'), [0, 2.37, 0.383], [0.055, 0.6, 0.025]);
  ellipsoid(pose, material('#fff2c3'), 0.25, 2.51, 0.37, 0.105, 0.105, 0.035);

  const head = group(pose, 0, 3.67, 0.01);
  head.name = lion ? 'Judah expressive face' : 'Explorer expressive face';
  ellipsoid(head, skinMat, 0, 0, 0.035, 0.71, 0.75, 0.63, true);
  if (lion) {
    const maneColors = [material('#966137'), material('#ab7040')];
    for (let i = 0; i < 8; i++) {
      const angle = i / 8 * Math.PI * 2;
      const lock = ellipsoid(head, maneColors[i % 2], Math.cos(angle) * 0.66, Math.sin(angle) * 0.78 - 0.02, -0.1,
        0.37, 0.4, 0.34);
      lock.rotation.z = angle - Math.PI / 2;
    }
  } else {
    const hairCap = geometry('hair-cap', () => new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.49));
    mesh(head, hairCap, hairMat, [0, 0.07, -0.025], [0.735, 0.76, 0.665]);
    // Rounded locks make the silhouette readable even at a wide camera distance.
    for (let i = 0; i < 4; i++) {
      const lock = ellipsoid(head, hairMat, -0.43 + i * 0.26, 0.45 + (i === 1 ? 0.05 : 0), 0.43, 0.21, 0.19, 0.2);
      lock.rotation.z = -0.22 + i * 0.08;
    }
  }

  const eyes = [];
  const brows = [];
  for (const side of [-1, 1]) {
    ellipsoid(head, skinMat, side * (lion ? 0.65 : 0.69), lion ? 0.51 : -0.015, lion ? 0.07 : 0, lion ? 0.21 : 0.17, 0.23, 0.14);
    ellipsoid(head, lion ? material('#eec78c') : rosy, side * (lion ? 0.65 : 0.755), lion ? 0.52 : -0.025, lion ? 0.19 : 0.075, lion ? 0.12 : 0.07, lion ? 0.14 : 0.11, 0.05);
    const eye = group(head, side * (lion ? 0.28 : 0.255), 0.075, lion ? 0.66 : 0.58);
    ellipsoid(eye, eyeWhite, 0, 0, 0, 0.2, 0.235, 0.115);
    ellipsoid(eye, eyeDark, -side * 0.012, -0.015, 0.099, 0.092, 0.119, 0.045);
    ellipsoid(eye, eyeWhite, -0.023, 0.035, 0.138, 0.026, 0.032, 0.016);
    eyes.push(eye);
    const brow = capsule(head, hairMat, 0.045, 0.21, side * (lion ? 0.285 : 0.26), 0.37, lion ? 0.67 : 0.595);
    brow.rotation.z = side * 1.44;
    brows.push(brow);
    if (!lion) ellipsoid(head, rosy, side * 0.41, -0.22, 0.53, 0.12, 0.06, 0.025);
  }
  if (lion) {
    const muzzle = material('#f6dca4'), nose = material('#493a37');
    ellipsoid(head, muzzle, 0, -0.38, 0.55, 0.29, 0.2, 0.21);
    for (const side of [-1, 1]) {
      ellipsoid(head, muzzle, side * 0.19, -0.2, 0.66, 0.25, 0.19, 0.23);
      for (let i = 0; i < 3; i++) {
        mesh(head, box, material('#9d794e'), [side * (0.24 + i * 0.055), -0.16 - (i % 2) * 0.075, 0.865], [0.027, 0.027, 0.015]);
      }
    }
    ellipsoid(head, nose, 0, -0.07, 0.884, 0.135, 0.095, 0.075);
    segment(head, nose, [0, -0.12, 0.89], [0, -0.265, 0.87], 0.02);
    // A plain cloth wrap rests across Judah's forehead, with a small side knot.
    const wrap = group(head); wrap.name = 'Judah forehead wrap';
    const cloth = material('#f7e8c7'), fold = material('#decba4');
    const wrapBand = geometry('judah-wrap', () => new THREE.CylinderGeometry(0.7, 0.75, 0.25, 16, 1, true));
    mesh(wrap, wrapBand, cloth, [0, 0.55, 0.025], [1, 1, 0.94]);
    const wrapFold = geometry('judah-wrap-fold', () => new THREE.CylinderGeometry(0.738, 0.741, 0.024, 16, 1, true));
    mesh(wrap, wrapFold, fold, [0, 0.49, 0.026], [1, 1, 0.94]);
    mesh(wrap, wrapFold, fold, [0, 0.59, 0.026], [0.98, 1, 0.94]);
    ellipsoid(wrap, cloth, 0.75, 0.48, -0.04, 0.145, 0.14, 0.12);
    const tie = capsule(wrap, cloth, 0.09, 0.35, 0.82, 0.2, -0.07, 1.3, 0.55);
    tie.rotation.z = 0.17;
  } else ellipsoid(head, skinMat, 0, -0.115, 0.66, 0.13, 0.155, 0.16);
  const smile = mesh(head, smileGeometry, mouthMat, [0, lion ? -0.28 : -0.265, lion ? 0.865 : 0.59], [0.17, 0.17, 0.14]);
  smile.rotation.z = Math.PI;
  const speakingMouth = ellipsoid(head, mouthMat, 0, -0.35, lion ? 0.875 : 0.59, 0.145, 0.1, 0.025);
  speakingMouth.visible = false;

  const arms = [];
  const legs = [];
  for (const side of [-1, 1]) {
    const shoulder = group(pose, side * 0.72, 2.69, 0);
    ellipsoid(shoulder, shirtMat, 0, -0.07, 0, 0.235, 0.28, 0.24);
    capsule(shoulder, shirtMat, 0.17, 0.38, 0, -0.38, 0);
    const elbow = group(shoulder, 0, -0.77, 0);
    ellipsoid(elbow, skinMat, 0, 0, 0, 0.155, 0.155, 0.15);
    capsule(elbow, skinMat, 0.137, 0.34, 0, -0.28, 0);
    const hand = group(elbow, 0, -0.66, 0.015);
    ellipsoid(hand, skinMat, 0, 0, 0, 0.18, 0.21, 0.13);
    ellipsoid(hand, skinMat, side * 0.155, 0.035, 0.085, 0.085, 0.115, 0.075);
    for (let f = 0; f < 3; f++) ellipsoid(hand, skinMat, -0.095 + f * 0.09, -0.16, 0.015, 0.048, 0.1, 0.06);
    arms.push({ shoulder, elbow, hand, side });

    const hip = group(pose, side * 0.29, 1.63, 0);
    capsule(hip, trousers, 0.215, 0.42, 0, -0.38, 0);
    const knee = group(hip, 0, -0.77, 0);
    ellipsoid(knee, trousers, 0, 0, 0, 0.18, 0.18, 0.18);
    capsule(knee, trousers, 0.165, 0.31, 0, -0.3, 0);
    const shoe = group(knee, 0, -0.69, 0.12);
    ellipsoid(shoe, shoes, 0, 0.015, 0.03, 0.235, 0.17, 0.39);
    ellipsoid(shoe, sole, 0, -0.11, 0.03, 0.24, 0.065, 0.395);
    mesh(shoe, box, eyeWhite, [0, 0.15, 0.12], [0.27, 0.03, 0.07]);
    legs.push({ hip, knee, shoe, side });
  }

  let tail = null;
  if (lion) {
    tail = group(pose, 0, 1.5, -0.4);
    segment(tail, skinMat, [0, 0, 0], [0.5, -0.28, -0.55], 0.085);
    segment(tail, skinMat, [0.5, -0.28, -0.55], [0.73, 0.02, -0.75], 0.075);
    ellipsoid(tail, hairMat, 0.73, 0.06, -0.75, 0.15, 0.21, 0.14);
  }
  if (adult) {
    if (!lion) {
      const glassesMat = material('#495463');
      const glassRing = geometry('glasses', () => new THREE.TorusGeometry(1, 0.095, 4, 12));
      for (const side of [-1, 1]) {
        mesh(head, glassRing, glassesMat, [side * 0.255, 0.075, 0.725], [0.218, 0.25, 0.18]);
        segment(head, glassesMat, [side * 0.46, 0.11, 0.69], [side * 0.69, 0.1, 0.01], 0.024);
      }
      segment(head, glassesMat, [-0.04, 0.11, 0.72], [0.04, 0.11, 0.72], 0.026);
    }
    const vest = material('#e7c38a');
    for (const side of [-1, 1]) {
      const panel = ellipsoid(pose, vest, side * 0.29, 2.32, 0.305, 0.24, 0.48, 0.12);
      panel.rotation.z = side * -0.09;
    }
    const book = group(arms[1].hand, 0, -0.015, 0.12);
    mesh(book, box, material('#e8edd7'), [0, 0, 0], [0.37, 0.53, 0.1]);
    for (const z of [-0.065, 0.065]) mesh(book, box, material('#cf755e'), [0, 0, z], [0.41, 0.57, 0.035]);
    mesh(book, box, material('#cf755e'), [-0.195, 0, 0], [0.045, 0.57, 0.15]);
  } else {
    ellipsoid(pose, bagMat, 0, 2.26, -0.48, 0.5, 0.59, 0.26);
    ellipsoid(pose, material('#f1c175'), 0, 2.09, -0.705, 0.34, 0.27, 0.075);
    for (const side of [-1, 1]) {
      mesh(pose, box, bagMat, [side * 0.37, 2.49, 0.33], [0.1, 0.64, 0.07]);
      capsule(pose, bagMat, 0.055, 0.22, side * 0.37, 2.91, 0.03).rotation.x = Math.PI / 2;
    }
  }

  const blinkOffset = (characterNumber++ * 0.73) % 4.6;
  let gait = 0;
  let internalTime = 0;
  let energy = 0;
  function animate({ time, dt = 1 / 60, moving = false, jumping = false, speaking = false, seated = false } = {}) {
    dt = Number.isFinite(dt) ? Math.min(0.1, Math.max(0, dt)) : 1 / 60;
    internalTime = Number.isFinite(time) ? time : internalTime + dt;
    const t = internalTime;
    const activity = typeof moving === 'number' ? Math.min(1, Math.abs(moving)) : moving ? 1 : 0;
    energy = ease(energy, activity, dt, 10);
    gait += dt * (activity ? 10.8 : 1.5);
    const swing = Math.sin(gait) * 0.64 * energy;
    const talk = !!speaking;

    pose.position.y = ease(pose.position.y, seated ? -0.58 : Math.abs(Math.sin(gait)) * 0.055 * energy, dt);
    torso.rotation.z = Math.sin(gait) * 0.025 * energy;
    head.rotation.y = Math.sin(t * 0.6 + blinkOffset) * (energy > 0.2 ? 0.025 : 0.055);
    head.rotation.z = talk ? Math.sin(t * 2.6) * 0.025 : Math.sin(t * 0.8) * 0.012;
    if (tail) tail.rotation.y = Math.sin(t * 1.4) * 0.13;

    for (let i = 0; i < 2; i++) {
      const side = legs[i].side;
      const walking = swing * side;
      let hipAngle = walking;
      let kneeAngle = Math.max(0, -walking) * 1.05;
      let shoulderAngle = -walking * 0.82;
      let elbowAngle = -0.16 - Math.max(0, walking) * 0.3;
      let shoulderLean = -side * (0.075 + Math.sin(t * 1.6) * 0.015);
      if (seated) {
        hipAngle = -1.48;
        kneeAngle = 1.48;
        shoulderAngle = -0.31;
        elbowAngle = -1.06;
      } else if (jumping) {
        hipAngle = -0.24;
        kneeAngle = 0.7;
        shoulderAngle = -1.08;
        elbowAngle = -0.55;
        shoulderLean = -side * 0.24;
      } else if (talk && activity === 0) {
        shoulderAngle = i === 0 ? -0.5 - Math.sin(t * 3.6) * 0.12 : -0.15;
        elbowAngle = i === 0 ? -0.9 + Math.sin(t * 2.3) * 0.13 : -0.45;
        shoulderLean = -side * (i === 0 ? 0.22 : 0.1);
      }
      legs[i].hip.rotation.x = ease(legs[i].hip.rotation.x, hipAngle, dt);
      legs[i].knee.rotation.x = ease(legs[i].knee.rotation.x, kneeAngle, dt);
      arms[i].shoulder.rotation.x = ease(arms[i].shoulder.rotation.x, shoulderAngle, dt);
      arms[i].shoulder.rotation.z = ease(arms[i].shoulder.rotation.z, shoulderLean, dt);
      arms[i].elbow.rotation.x = ease(arms[i].elbow.rotation.x, elbowAngle, dt);
      arms[i].hand.rotation.z = talk && i === 0 ? Math.sin(t * 2.8) * 0.09 : 0;
    }
    const blinkCycle = (t + blinkOffset) % 4.6;
    const blink = blinkCycle > 4.42 ? Math.max(0.07, Math.abs(blinkCycle - 4.51) / 0.09) : 1;
    eyes.forEach(eye => { eye.scale.y = blink; });
    brows.forEach((brow, i) => { brow.position.y = 0.37 + (talk ? (0.018 + Math.sin(t * 2.1 + i) * 0.014) : 0); });
    smile.visible = !talk;
    speakingMouth.visible = talk;
    speakingMouth.scale.y = 0.05 + Math.abs(Math.sin(t * 11.5)) * 0.07;
  }

  return {
    root,
    animate,
    setShirt(color) { shirtMat.color.set(color); },
  };
}

export function createChild(options = {}) {
  return makePerson(options);
}

export function createTeacher() {
  return makePerson({ shirt: '#4d8587', skin: '#daa657', hair: '#8d5d34', scale: 1.08, adult: true, lion: true });
}

export function createAxel() {
  const root = new THREE.Group();
  root.name = 'Axel the axolotl';
  const pose = group(root);
  const pink = material('#f2b6c4');
  const pale = material('#ffe0dc');
  const gillMat = material('#d96595');
  const gillTip = material('#ee8ead');
  const ink = material('#453c51');
  const white = material('#fffaf0');
  ellipsoid(pose, pink, 0, 0.48, -0.47, 0.5, 0.34, 0.96);
  ellipsoid(pose, pale, 0, 0.38, -0.3, 0.41, 0.22, 0.74);
  ellipsoid(pose, pink, 0, 0.62, 0.34, 0.64, 0.43, 0.54, true);
  ellipsoid(pose, pale, 0, 0.44, 0.64, 0.43, 0.2, 0.18);
  for (const side of [-1, 1]) {
    ellipsoid(pose, ink, side * 0.25, 0.75, 0.79, 0.08, 0.1, 0.045);
    ellipsoid(pose, white, side * 0.25 - 0.019, 0.78, 0.832, 0.024, 0.027, 0.015);
    ellipsoid(pose, gillTip, side * 0.37, 0.57, 0.76, 0.11, 0.045, 0.035);
  }
  const smile = mesh(pose, smileGeometry, ink, [0, 0.55, 0.85], [0.135, 0.13, 0.1]);
  smile.rotation.z = Math.PI;

  const gills = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const branch = group(pose, side * 0.49, 0.67, 0.28);
      const end = [side * [0.36, 0.57, 0.46][i], [0.46, 0.16, -0.18][i], [-0.23, 0.03, 0.29][i]];
      segment(branch, gillMat, [0, 0, 0], end, 0.065);
      ellipsoid(branch, gillTip, ...end, 0.075, 0.075, 0.075);
      for (const distance of [0.45, 0.73]) {
        for (const direction of [-1, 1]) {
          const origin = end.map(value => value * distance);
          const tip = [origin[0] + side * 0.11, origin[1] + direction * 0.09, origin[2] + direction * 0.12];
          segment(branch, gillTip, origin, tip, 0.037);
        }
      }
      gills.push({ branch, side, index: i });
    }
  }
  const limbs = [];
  for (const side of [-1, 1]) {
    for (const z of [-0.98, 0.01]) {
      const limb = group(pose, side * 0.39, 0.34, z);
      segment(limb, pink, [0, 0, 0], [side * 0.23, -0.2, 0.07], 0.085);
      ellipsoid(limb, pale, side * 0.25, -0.22, 0.08, 0.15, 0.08, 0.15);
      for (let toe = -1; toe <= 1; toe++) ellipsoid(limb, pale, side * 0.25 + toe * 0.075, -0.22, 0.19, 0.04, 0.045, 0.09);
      limbs.push({ limb, side, back: z < 0 });
    }
  }
  const tail = group(pose, 0, 0.49, -1.15);
  ellipsoid(tail, pink, 0, 0, -0.41, 0.22, 0.22, 0.66);
  const finOutline = new THREE.Shape();
  finOutline.moveTo(0, -0.14);
  finOutline.quadraticCurveTo(0.35, 0.35, 0.83, 0.27);
  finOutline.quadraticCurveTo(1.2, 0.21, 1.43, -0.02);
  finOutline.quadraticCurveTo(0.73, -0.31, 0.25, -0.24);
  finOutline.closePath();
  const finGeometry = geometry('axel-fin', () => new THREE.ExtrudeGeometry(finOutline, { depth: 0.055, bevelEnabled: false, curveSegments: 5 }));
  const fin = mesh(tail, finGeometry, gillTip, [-0.027, 0.05, 0]);
  fin.rotation.y = Math.PI / 2;
  let elapsed = 0;
  return {
    root,
    animate(time, dt = 1 / 60, moving = false) {
      elapsed = Number.isFinite(time) ? time : elapsed + Math.min(0.1, Math.max(0, dt));
      const t = elapsed;
      const active = !!moving;
      pose.position.y = Math.sin(t * (active ? 10 : 2.4)) * (active ? 0.045 : 0.025);
      tail.rotation.y = Math.sin(t * (active ? 6 : 2.3)) * (active ? 0.3 : 0.16);
      gills.forEach(({ branch, side, index }) => {
        branch.rotation.x = Math.sin(t * 2.8 + index) * 0.09;
        branch.rotation.z = Math.sin(t * 2 + index) * 0.04 * side;
      });
      limbs.forEach(({ limb, side, back }) => {
        limb.rotation.x = active ? Math.sin(t * 10 + (back ? Math.PI : 0) + side) * 0.4 : 0;
      });
    },
  };
}
