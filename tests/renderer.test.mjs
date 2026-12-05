import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../game/vendor/three.module.min.js';
import { createRenderer } from '../game/renderer.js';

// Exercise the public renderer and inspect its finished pixels. This canvas
// adapter supplies storage only; projection, visibility and shading stay real.
function setup(t) {
  const previousDocument = globalThis.document;
  const previousWindow = globalThis.window;
  let image;
  const context = {
    createImageData(width, height) {
      return { width, height, data: new Uint8ClampedArray(width * height * 4) };
    },
    putImageData(value) { image = value; },
    strokeText() {},
    fillText() {}
  };
  globalThis.window = { devicePixelRatio: 1 };
  globalThis.document = {
    createElement() {
      return {
        style: {},
        setAttribute() {},
        getContext(type) { return type === '2d' ? context : null; },
        remove() {}
      };
    }
  };
  const renderer = createRenderer({ appendChild() {} }, { forceCompatibility: true });
  renderer.setSize(200, 200);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, .1, 100);
  camera.position.set(0, 0, 10);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  const resources = [];
  const mesh = (geometry, color, options = {}) => {
    const material = new THREE.MeshBasicMaterial({ color, ...options });
    resources.push(geometry, material);
    return new THREE.Mesh(geometry, material);
  };
  t.after(() => {
    renderer.dispose();
    resources.forEach(resource => resource.dispose());
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  });
  return {
    scene, mesh,
    render() { renderer.render(scene, camera); },
    pixel(x, y) {
      assert.ok(image, 'a finished frame must be presented');
      const offset = (y * image.width + x) * 4;
      return Array.from(image.data.slice(offset, offset + 3));
    }
  };
}

test('a small front feature remains visible regardless of mesh submission order', t => {
  const view = setup(t);
  const feature = view.mesh(new THREE.BoxGeometry(2, 2, .2), '#00ff00');
  feature.position.z = .5;
  const wall = view.mesh(new THREE.BoxGeometry(8, 8, .2), '#ff0000');
  view.scene.add(feature, wall);
  view.render();
  assert.deepEqual(view.pixel(100, 100), [0, 255, 0]);
  assert.deepEqual(view.pixel(50, 50), [255, 0, 0]);

  view.scene.remove(feature);
  view.scene.add(feature);
  view.render();
  assert.deepEqual(view.pixel(100, 100), [0, 255, 0]);
  assert.deepEqual(view.pixel(50, 50), [255, 0, 0]);
});

test('intersecting surfaces resolve depth per pixel rather than per triangle', t => {
  const view = setup(t);
  const plane = view.mesh(new THREE.PlaneGeometry(8, 8), '#0000ff');
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -4, -4, -2,
     4, -4,  2,
     0,  4,  0
  ], 3));
  const crossing = view.mesh(geometry, '#ff0000');
  view.scene.add(crossing, plane);
  view.render();
  assert.deepEqual(view.pixel(80, 110), [0, 0, 255], 'left side is behind the blue plane');
  assert.deepEqual(view.pixel(120, 110), [255, 0, 0], 'right side is in front of the blue plane');
});

test('head, eye and pupil use their actual curved surface depth', t => {
  const view = setup(t);
  const head = view.mesh(new THREE.SphereGeometry(2, 12, 8), '#bb8855');
  const eye = view.mesh(new THREE.SphereGeometry(.2, 12, 8), '#ffffff');
  eye.position.set(.7, .5, 1.95);
  const pupil = view.mesh(new THREE.SphereGeometry(.07, 12, 8), '#000000');
  pupil.position.set(.7, .5, 2.13);
  view.scene.add(pupil, eye, head);
  view.render();
  assert.deepEqual(view.pixel(114, 90), [0, 0, 0], 'pupil remains in front');
  assert.deepEqual(view.pixel(116, 90), [255, 255, 255], 'visible white of the eye is not covered by the head');
});

test('a faded foreground surface blends without hiding the opaque scene behind it', t => {
  const view = setup(t);
  const wall = view.mesh(new THREE.BoxGeometry(8, 8, .2), '#00ff00');
  const glass = view.mesh(new THREE.PlaneGeometry(3, 3), '#0000ff', { transparent: true, opacity: .25 });
  glass.position.z = 1;
  view.scene.add(glass, wall);
  view.render();
  const pixel = view.pixel(100, 100);
  assert.equal(pixel[0], 0);
  assert.ok(Math.abs(pixel[1] - 191) <= 1, 'green background remains visible');
  assert.ok(Math.abs(pixel[2] - 64) <= 1, 'blue foreground blends at its requested opacity');
});
