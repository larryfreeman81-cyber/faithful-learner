import * as THREE from './vendor/three.module.min.js';

/** One renderer interface for both GPU and software devices. A missing graphics
 * context changes presentation, never whether a child can enter the game. */
export function createRenderer(container, { onFallback, forceCompatibility = false, onContextLost } = {}) {
  let canvas = document.createElement('canvas');
  canvas.className = 'game-canvas';
  canvas.setAttribute('aria-label', 'Wonder City game world');
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;';
  let gpu = null;
  if (!forceCompatibility) {
    try {
      const options = { alpha: false, antialias: true, powerPreference: 'high-performance' };
      const context = canvas.getContext('webgl2', options) || canvas.getContext('webgl', options);
      if (context) {
        gpu = new THREE.WebGLRenderer({ canvas, context, antialias: true, alpha: false });
        gpu.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        gpu.shadowMap.enabled = true;
        gpu.shadowMap.type = THREE.PCFSoftShadowMap;
        gpu.outputColorSpace = THREE.SRGBColorSpace;
        gpu.toneMapping = THREE.ACESFilmicToneMapping;
        gpu.toneMappingExposure = 1.1;
      }
    } catch {
      gpu?.dispose(); gpu = null;
    }
  }
  const stats = { calls: 0, triangles: 0, frames: 0, frameMs: 0 };
  if (gpu) {
    container.appendChild(canvas);
    const lost = event => { event.preventDefault(); if (onContextLost) onContextLost(); else onFallback?.('context-lost'); };
    canvas.addEventListener('webglcontextlost', lost);
    return {
      canvas, kind: 'webgl', stats,
      setSize(w, h) { gpu.setSize(Math.max(1, w), Math.max(1, h), false); },
      render(scene, camera) {
        const start = performance.now(); gpu.render(scene, camera);
        stats.calls = gpu.info.render.calls; stats.triangles = gpu.info.render.triangles; stats.frames++; stats.frameMs = performance.now() - start;
      },
      dispose() { canvas.removeEventListener('webglcontextlost', lost); gpu.dispose(); canvas.remove(); }
    };
  }
  // A canvas whose WebGL context was created cannot be reused for 2D drawing.
  canvas = document.createElement('canvas');
  canvas.className = 'game-canvas';
  canvas.setAttribute('aria-label', 'Wonder City game world, compatibility view');
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;';
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('This browser could not create a drawing surface.');
  container.appendChild(canvas);
  onFallback?.(forceCompatibility ? 'requested' : 'graphics-unavailable');
  return createSoftwareRenderer(canvas, ctx, stats);
}

function createSoftwareRenderer(canvas, ctx, stats) {
  let width = 1, height = 1, frame = null, pixels = null, depths = null;
  const geometryCache = new WeakMap(), colorCache = new Map();
  const vp = new THREE.Matrix4(), mvp = new THREE.Matrix4(), modelView = new THREE.Matrix4(), inverse = new THREE.Matrix4();
  const normalMatrix = new THREE.Matrix3(), frustum = new THREE.Frustum(), boundSphere = new THREE.Sphere();
  const light = new THREE.Vector3(-.4, .8, .6).normalize();
  let background = [205, 229, 233], opaque = [], transparent = [], labels = [];
  const projected = new Float64Array(3);

  function project(x, y, z, matrix) {
    const e = matrix.elements, divisor = e[3] * x + e[7] * y + e[11] * z + e[15], inv = divisor === 0 ? 1 : 1 / divisor;
    projected[0] = ((e[0] * x + e[4] * y + e[8] * z + e[12]) * inv * .5 + .5) * width;
    projected[1] = (.5 - (e[1] * x + e[5] * y + e[9] * z + e[13]) * inv * .5) * height;
    projected[2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * inv;
    return projected;
  }
  const rgbHex = hex => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  function shade(hex, brightness, fog) {
    const s = Math.round(brightness * 28), f = Math.round(fog * 16), key = hex + ':' + s + ':' + f;
    if (!colorCache.has(key)) {
      const rgb = rgbHex(hex), haze = f / 16;
      colorCache.set(key, rgb.map((v, i) => Math.min(255, Math.round(v * s / 28 * (1 - haze) + background[i] * haze))));
    }
    return colorCache.get(key);
  }
  function sourceFor(geometry) {
    if (geometryCache.has(geometry)) return geometryCache.get(geometry);
    const position = geometry.attributes.position;
    if (!position) return null;
    const points = position.array, indices = geometry.index?.array || null, count = indices ? indices.length : position.count;
    const normals = new Float32Array(Math.floor(count / 3) * 3);
    for (let i = 0, f = 0; i + 2 < count; i += 3, f += 3) {
      const a = (indices ? indices[i] : i) * 3, b = (indices ? indices[i + 1] : i + 1) * 3, c = (indices ? indices[i + 2] : i + 2) * 3;
      const ax = points[b] - points[a], ay = points[b + 1] - points[a + 1], az = points[b + 2] - points[a + 2];
      const bx = points[c] - points[a], by = points[c + 1] - points[a + 1], bz = points[c + 2] - points[a + 2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, length = Math.hypot(nx, ny, nz) || 1;
      normals[f] = nx / length; normals[f + 1] = ny / length; normals[f + 2] = nz / length;
    }
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const p = geometry.parameters;
    const ellipsoid = geometry.type === 'IcosahedronGeometry' || (geometry.type === 'SphereGeometry' && (p?.thetaLength ?? Math.PI) >= Math.PI - .01 && (p?.phiLength ?? Math.PI * 2) >= Math.PI * 2 - .01);
    const data = { points, indices, count, normals, screen: new Float64Array(position.count * 3), ellipsoid, radius: p?.radius || 1 };
    geometryCache.set(geometry, data); return data;
  }
  function collect(mesh, camera, scene) {
    if (!mesh.isMesh || mesh.userData.softwareSkip || !mesh.geometry || !mesh.material) return;
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (!material || material.visible === false || material.opacity < .02) return;
    const data = sourceFor(mesh.geometry); if (!data) return;
    if (mesh.frustumCulled !== false && mesh.geometry.boundingSphere) {
      boundSphere.copy(mesh.geometry.boundingSphere).applyMatrix4(mesh.matrixWorld);
      if (!frustum.intersectsSphere(boundSphere)) return;
    }
    mvp.multiplyMatrices(vp, mesh.matrixWorld); modelView.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
    normalMatrix.getNormalMatrix(mesh.matrixWorld);
    const e = mvp.elements, n = normalMatrix.elements, opacity = material.opacity ?? 1;
    const list = opacity < .995 ? transparent : opaque;
    const hex = material.color?.getHex(THREE.SRGBColorSpace) ?? 0xffffff;
    const distance = Math.max(0, -modelView.elements[14]);
    let fog = 0;
    if (scene.fog?.isFogExp2) fog = Math.min(.5, 1 - Math.exp(-(scene.fog.density ** 2) * distance ** 2));
    else if (scene.fog) fog = Math.min(.5, Math.max(0, (distance - scene.fog.near) / Math.max(1, scene.fog.far - scene.fog.near)));
    if (data.ellipsoid) {
      const center = project(0, 0, 0, mvp), radius = data.radius;
      const rx = radius * Math.hypot(e[0], e[4], e[8]) * width / 2;
      const ry = radius * Math.hypot(e[1], e[5], e[9]) * height / 2;
      if (center[0] + rx < 0 || center[0] - rx > width || center[1] + ry < 0 || center[1] - ry > height) return;
      inverse.copy(mvp).invert();
      list.push({ kind: 'sphere', minX: Math.max(0, Math.floor(center[0] - rx)), maxX: Math.min(width - 1, Math.ceil(center[0] + rx)), minY: Math.max(0, Math.floor(center[1] - ry)), maxY: Math.min(height - 1, Math.ceil(center[1] + ry)), inverse: inverse.elements.slice(), normal: n.slice(), radius, colors: Array.from({ length: 29 }, (_, i) => shade(hex, i / 28, fog)), opacity, depth: center[2], unlit: material.isMeshBasicMaterial });
      stats.calls++; stats.triangles += 2; return;
    }
    const { points, screen, indices, count, normals } = data;
    for (let i = 0; i < points.length; i += 3) {
      const x = points[i], y = points[i + 1], z = points[i + 2], w = e[3] * x + e[7] * y + e[11] * z + e[15], inv = w === 0 ? 1 : 1 / w;
      screen[i] = ((e[0] * x + e[4] * y + e[8] * z + e[12]) * inv * .5 + .5) * width;
      screen[i + 1] = (.5 - (e[1] * x + e[5] * y + e[9] * z + e[13]) * inv * .5) * height;
      screen[i + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * inv;
    }
    for (let i = 0, f = 0; i + 2 < count; i += 3, f += 3) {
      const ia = (indices ? indices[i] : i) * 3, ib = (indices ? indices[i + 1] : i + 1) * 3, ic = (indices ? indices[i + 2] : i + 2) * 3;
      const x0 = screen[ia], y0 = screen[ia + 1], z0 = screen[ia + 2], x1 = screen[ib], y1 = screen[ib + 1], z1 = screen[ib + 2], x2 = screen[ic], y2 = screen[ic + 1], z2 = screen[ic + 2];
      const area = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
      if (Math.abs(area) < .035 || (material.side === THREE.FrontSide && area >= 0) || (material.side === THREE.BackSide && area <= 0)) continue;
      if ((x0 < 0 && x1 < 0 && x2 < 0) || (x0 >= width && x1 >= width && x2 >= width) || (y0 < 0 && y1 < 0 && y2 < 0) || (y0 >= height && y1 >= height && y2 >= height) || (z0 < -1 && z1 < -1 && z2 < -1) || (z0 > 1 && z1 > 1 && z2 > 1)) continue;
      const nx = normals[f], ny = normals[f + 1], nz = normals[f + 2];
      const wx = n[0] * nx + n[3] * ny + n[6] * nz, wy = n[1] * nx + n[4] * ny + n[7] * nz, wz = n[2] * nx + n[5] * ny + n[8] * nz, length = Math.hypot(wx, wy, wz) || 1;
      const brightness = material.isMeshBasicMaterial ? 1 : .73 + .27 * Math.max(0, (wx * light.x + wy * light.y + wz * light.z) / length);
      list.push({ kind: 'triangle', x0, y0, z0, x1, y1, z1, x2, y2, z2, area, color: shade(hex, brightness, fog), opacity, depth: (z0 + z1 + z2) / 3 }); stats.triangles++;
    }
    stats.calls++;
    if (mesh.userData.label) {
      const b = mesh.geometry.boundingBox, p = project(0, 0, (b?.max.z || .5) + .01, mvp);
      const labelWidth = (b?.max.x - b?.min.x || 1) * Math.hypot(e[0] * width, e[1] * height) / 2;
      const labelHeight = (b?.max.y - b?.min.y || 1) * Math.hypot(e[4] * width, e[5] * height) / 2;
      if (labelWidth > 20 && labelHeight > 5 && p[0] > 0 && p[0] < width && p[1] > 0 && p[1] < height) labels.push({ text: mesh.userData.label, x: p[0], y: p[1], depth: p[2], width: labelWidth * .92, size: Math.max(7, Math.min(25, labelHeight * .58)), opacity });
    }
  }
  function writePixel(index, z, color, alpha, depthWrite) {
    if (z < -1 || z > 1 || z > depths[index] + 1e-7) return;
    const i = index * 4;
    if (alpha >= .995) { pixels[i] = color[0]; pixels[i + 1] = color[1]; pixels[i + 2] = color[2]; }
    else { const inverse = 1 - alpha; pixels[i] = pixels[i] * inverse + color[0] * alpha; pixels[i + 1] = pixels[i + 1] * inverse + color[1] * alpha; pixels[i + 2] = pixels[i + 2] * inverse + color[2] * alpha; }
    if (depthWrite) depths[index] = z;
  }
  function triangle(t, depthWrite) {
    const minY = Math.max(0, Math.ceil(Math.min(t.y0, t.y1, t.y2) - .5)), maxY = Math.min(height - 1, Math.floor(Math.max(t.y0, t.y1, t.y2) - .5));
    const inv = 1 / t.area, adx = (t.y1 - t.y2) * inv, bdx = (t.y2 - t.y0) * inv;
    const za = t.z0 - t.z2, zb = t.z1 - t.z2, zdx = adx * za + bdx * zb;
    const points = [[t.x0, t.y0], [t.x1, t.y1], [t.x2, t.y2]];
    for (let y = minY; y <= maxY; y++) {
      const py = y + .5; let left = Infinity, right = -Infinity;
      for (let edge = 0; edge < 3; edge++) {
        const a = points[edge], b = points[(edge + 1) % 3];
        if (Math.abs(b[1] - a[1]) < 1e-10 || py < Math.min(a[1], b[1]) || py >= Math.max(a[1], b[1])) continue;
        const x = a[0] + (py - a[1]) * (b[0] - a[0]) / (b[1] - a[1]); left = Math.min(left, x); right = Math.max(right, x);
      }
      const start = Math.max(0, Math.ceil(left - .5)), end = Math.min(width - 1, Math.floor(right - .5));
      if (start > end) continue;
      const px = start + .5;
      const a = ((t.x1 - px) * (t.y2 - py) - (t.y1 - py) * (t.x2 - px)) * inv;
      const b = ((t.x2 - px) * (t.y0 - py) - (t.y2 - py) * (t.x0 - px)) * inv;
      let z = a * za + b * zb + t.z2, index = y * width + start;
      for (let x = start; x <= end; x++, index++, z += zdx) writePixel(index, z, t.color, t.opacity, depthWrite);
    }
  }
  function ellipsoid(s, depthWrite) {
    const e = s.inverse, n = s.normal, r2 = s.radius * s.radius;
    const dx = e[8] * 2, dy = e[9] * 2, dz = e[10] * 2, a = dx * dx + dy * dy + dz * dz;
    if (a < 1e-15) return;
    const xstep = 2 / width, ystep = -2 / height;
    const oxstep = e[0] * xstep, oystep = e[1] * xstep, ozstep = e[2] * xstep;
    const sx = (s.minX + .5) * xstep - 1, sy = 1 - (s.minY + .5) * 2 / height;
    let rowX = e[0] * sx + e[4] * sy - e[8] + e[12], rowY = e[1] * sx + e[5] * sy - e[9] + e[13], rowZ = e[2] * sx + e[6] * sy - e[10] + e[14];
    for (let y = s.minY; y <= s.maxY; y++, rowX += e[4] * ystep, rowY += e[5] * ystep, rowZ += e[6] * ystep) {
      let ox = rowX, oy = rowY, oz = rowZ, index = y * width + s.minX;
      for (let x = s.minX; x <= s.maxX; x++, index++, ox += oxstep, oy += oystep, oz += ozstep) {
        const b = ox * dx + oy * dy + oz * dz, c = ox * ox + oy * oy + oz * oz - r2, discriminant = b * b - a * c;
        if (discriminant < 0) continue;
        const t = (-b - Math.sqrt(discriminant)) / a, z = -1 + 2 * t;
        if (z > depths[index] + 1e-7 || z < -1 || z > 1) continue;
        const lx = ox + dx * t, ly = oy + dy * t, lz = oz + dz * t;
        const nx = n[0] * lx + n[3] * ly + n[6] * lz, ny = n[1] * lx + n[4] * ly + n[7] * lz, nz = n[2] * lx + n[5] * ly + n[8] * lz;
        const length = Math.hypot(nx, ny, nz) || 1;
        const brightness = s.unlit ? 1 : .73 + .27 * Math.max(0, (nx * light.x + ny * light.y + nz * light.z) / length);
        writePixel(index, z, s.colors[Math.min(28, Math.max(0, Math.round(brightness * 28)))], s.opacity, depthWrite);
      }
    }
  }
  function draw(item, depthWrite) { if (item.kind === 'triangle') triangle(item, depthWrite); else ellipsoid(item, depthWrite); }
  return {
    canvas, kind: 'compatibility', stats,
    setSize(w, h) {
      const ratio = Math.min(1, 960 / Math.max(1, w), 660 / Math.max(1, h));
      width = Math.max(1, Math.round(w * ratio)); height = Math.max(1, Math.round(h * ratio));
      canvas.width = width; canvas.height = height;
      frame = ctx.createImageData(width, height); pixels = frame.data; depths = new Float32Array(width * height);
      stats.width = width; stats.height = height;
    },
    render(scene, camera) {
      const start = performance.now(); if (!frame) this.setSize(canvas.clientWidth || 800, canvas.clientHeight || 600);
      stats.calls = 0; stats.triangles = 0;
      scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(vp);
      const rgb = rgbHex(scene.background?.isColor ? scene.background.getHex(THREE.SRGBColorSpace) : 0xcde5e9);
      if (rgb.some((v, i) => v !== background[i])) { background = rgb; colorCache.clear(); }
      depths.fill(Infinity);
      for (let i = 0; i < pixels.length; i += 4) { pixels[i] = rgb[0]; pixels[i + 1] = rgb[1]; pixels[i + 2] = rgb[2]; pixels[i + 3] = 255; }
      opaque = []; transparent = []; labels = [];
      scene.traverseVisible(object => collect(object, camera, scene));
      for (const item of opaque) draw(item, true);
      transparent.sort((a, b) => b.depth - a.depth);
      for (const item of transparent) draw(item, false);
      ctx.putImageData(frame, 0, 0);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const label of labels) {
        const index = Math.min(height - 1, Math.max(0, Math.floor(label.y))) * width + Math.min(width - 1, Math.max(0, Math.floor(label.x)));
        if (label.depth > depths[index] + .0015 && label.opacity > .8) continue;
        ctx.globalAlpha = label.opacity; ctx.font = `800 ${label.size}px Arial, sans-serif`; ctx.lineWidth = Math.max(1, label.size * .11);
        ctx.strokeStyle = '#365970'; ctx.fillStyle = '#fff3cf'; ctx.strokeText(label.text, label.x, label.y, label.width); ctx.fillText(label.text, label.x, label.y, label.width);
      }
      ctx.globalAlpha = 1; stats.frames++; stats.frameMs = performance.now() - start;
    },
    dispose() { colorCache.clear(); opaque = []; transparent = []; labels = []; frame = null; pixels = null; depths = null; canvas.remove(); }
  };
}
