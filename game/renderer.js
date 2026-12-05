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
  let width = 1, height = 1, pixelRatio = 1;
  const geometryCache = new WeakMap(), colorCache = new Map();
  const projectionView = new THREE.Matrix4(), mvp = new THREE.Matrix4(), modelView = new THREE.Matrix4();
  const normalMatrix = new THREE.Matrix3(), frustum = new THREE.Frustum(), sphere = new THREE.Sphere();
  const center = new THREE.Vector3(), light = new THREE.Vector3(-.4, .8, .6).normalize();
  const background = new THREE.Color('#cde5e9');
  let items = [], labels = [], bgRGB = [205, 229, 233];
  const projected = new Float32Array(3);

  function projectPoint(x, y, z, matrix, out = projected) {
    const e = matrix.elements;
    const w = e[3] * x + e[7] * y + e[11] * z + e[15];
    const inv = w === 0 ? 1 : 1 / w;
    out[0] = ((e[0] * x + e[4] * y + e[8] * z + e[12]) * inv * .5 + .5) * width;
    out[1] = (.5 - (e[1] * x + e[5] * y + e[9] * z + e[13]) * inv * .5) * height;
    out[2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * inv;
    return out;
  }

  function sourceFor(geometry) {
    let data = geometryCache.get(geometry);
    if (data) return data;
    const position = geometry.attributes.position;
    if (!position) return null;
    const points = position.array;
    const indices = geometry.index?.array || null;
    const count = indices ? indices.length : position.count;
    const faces = new Float32Array(Math.floor(count / 3) * 3);
    for (let i = 0, f = 0; i + 2 < count; i += 3, f += 3) {
      const ia = (indices ? indices[i] : i) * 3, ib = (indices ? indices[i + 1] : i + 1) * 3, ic = (indices ? indices[i + 2] : i + 2) * 3;
      const ax = points[ib] - points[ia], ay = points[ib + 1] - points[ia + 1], az = points[ib + 2] - points[ia + 2];
      const bx = points[ic] - points[ia], by = points[ic + 1] - points[ia + 1], bz = points[ic + 2] - points[ia + 2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const n = Math.hypot(nx, ny, nz) || 1; faces[f] = nx / n; faces[f + 1] = ny / n; faces[f + 2] = nz / n;
    }
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const params = geometry.parameters;
    const fullSphere = geometry.type === 'IcosahedronGeometry' || (geometry.type === 'SphereGeometry' && (params?.thetaLength ?? Math.PI) > Math.PI - .01 && (params?.phiLength ?? Math.PI * 2) > Math.PI * 2 - .01);
    data = { points, indices, count, faces, screen: new Float32Array(position.count * 3), worldY: new Float32Array(position.count), fullSphere, radius: params?.radius || 1 };
    geometryCache.set(geometry, data); return data;
  }

  function rgbHex(hex) { return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255]; }
  function shaded(hex, intensity, fog) {
    const shade = Math.round(intensity * 24), haze = Math.round(fog * 12);
    const key = hex + ':' + shade + ':' + haze;
    let color = colorCache.get(key);
    if (!color) {
      const rgb = rgbHex(hex), amount = haze / 12;
      const r = Math.round(rgb[0] * shade / 24 * (1 - amount) + bgRGB[0] * amount);
      const g = Math.round(rgb[1] * shade / 24 * (1 - amount) + bgRGB[1] * amount);
      const b = Math.round(rgb[2] * shade / 24 * (1 - amount) + bgRGB[2] * amount);
      color = `rgb(${Math.min(255, r)},${Math.min(255, g)},${Math.min(255, b)})`;
      colorCache.set(key, color);
    }
    return color;
  }

  function collect(mesh, camera, scene) {
    if (!mesh.isMesh || mesh.userData.softwareSkip || !mesh.geometry || !mesh.material) return;
    const surface = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (!surface || surface.visible === false || surface.opacity < .02) return;
    const data = sourceFor(mesh.geometry); if (!data) return;
    if (mesh.frustumCulled !== false && mesh.geometry.boundingSphere) {
      sphere.copy(mesh.geometry.boundingSphere).applyMatrix4(mesh.matrixWorld);
      if (!frustum.intersectsSphere(sphere)) return;
    }
    mvp.multiplyMatrices(projectionView, mesh.matrixWorld);
    modelView.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
    const e = mvp.elements, world = mesh.matrixWorld.elements;
    const hex = surface.color ? surface.color.getHex(THREE.SRGBColorSpace) : 0xffffff;
    const opacity = surface.opacity ?? 1;
    const distance = Math.max(0, -modelView.elements[14]);
    let fog = 0;
    if (scene.fog?.isFogExp2) fog = Math.min(.5, 1 - Math.exp(-(scene.fog.density ** 2) * distance ** 2));
    else if (scene.fog) fog = Math.min(.5, Math.max(0, (distance - scene.fog.near) / Math.max(1, scene.fog.far - scene.fog.near)));
    if (data.fullSphere) {
      const p = projectPoint(0, 0, 0, mvp);
      const r = data.radius;
      // The projected covariance of a scaled sphere is an ellipse, including
      // the flattening used for cheeks, ears, eyes and foliage.
      const ax = e[0] * r * width / 2, ay = -e[1] * r * height / 2;
      const bx = e[4] * r * width / 2, by = -e[5] * r * height / 2;
      const cx = e[8] * r * width / 2, cy = -e[9] * r * height / 2;
      const xx = ax * ax + bx * bx + cx * cx, yy = ay * ay + by * by + cy * cy, xy = ax * ay + bx * by + cx * cy;
      const delta = Math.sqrt(Math.max(0, (xx - yy) ** 2 + 4 * xy * xy));
      const rx = Math.sqrt(Math.max(.04, (xx + yy + delta) / 2)), ry = Math.sqrt(Math.max(.04, (xx + yy - delta) / 2));
      if (p[2] < -1.05 || p[2] > 1.05 || p[0] + rx < 0 || p[0] - rx > width || p[1] + rx < 0 || p[1] - rx > height) return;
      items.push({ kind: 'ellipse', x: p[0], y: p[1], rx, ry, angle: .5 * Math.atan2(2 * xy, xx - yy), depth: p[2], layer: 1, opacity, color: shaded(hex, .97, fog), edge: shaded(hex, .72, fog) });
      stats.calls++; stats.triangles += 2; return;
    }
    const { points, indices, screen, worldY, count, faces } = data;
    for (let i = 0; i < points.length; i += 3) {
      const x = points[i], y = points[i + 1], z = points[i + 2];
      const w = e[3] * x + e[7] * y + e[11] * z + e[15], inv = w === 0 ? 1 : 1 / w;
      screen[i] = ((e[0] * x + e[4] * y + e[8] * z + e[12]) * inv * .5 + .5) * width;
      screen[i + 1] = (.5 - (e[1] * x + e[5] * y + e[9] * z + e[13]) * inv * .5) * height;
      screen[i + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * inv;
      worldY[i / 3] = world[1] * x + world[5] * y + world[9] * z + world[13];
    }
    normalMatrix.getNormalMatrix(mesh.matrixWorld); const n = normalMatrix.elements;
    const unlit = surface.isMeshBasicMaterial;
    let isActor = false;
    for (let parent = mesh; parent; parent = parent.parent) if (/explorer|teacher|axel/i.test(parent.name)) { isActor = true; break; }
    for (let i = 0, f = 0; i + 2 < count; i += 3, f += 3) {
      const a = indices ? indices[i] : i, b = indices ? indices[i + 1] : i + 1, c = indices ? indices[i + 2] : i + 2;
      const ia = a * 3, ib = b * 3, ic = c * 3;
      const x1 = screen[ia], y1 = screen[ia + 1], x2 = screen[ib], y2 = screen[ib + 1], x3 = screen[ic], y3 = screen[ic + 1];
      const area = (x2 - x1) * (y3 - y1) - (y2 - y1) * (x3 - x1);
      if (Math.abs(area) < .08 || (surface.side === THREE.FrontSide && area >= 0) || (surface.side === THREE.BackSide && area <= 0)) continue;
      if ((x1 < 0 && x2 < 0 && x3 < 0) || (x1 > width && x2 > width && x3 > width) || (y1 < 0 && y2 < 0 && y3 < 0) || (y1 > height && y2 > height && y3 > height)) continue;
      if ((screen[ia + 2] < -1 && screen[ib + 2] < -1 && screen[ic + 2] < -1) || (screen[ia + 2] > 1 && screen[ib + 2] > 1 && screen[ic + 2] > 1)) continue;
      const nx = faces[f], ny = faces[f + 1], nz = faces[f + 2];
      const wx = n[0] * nx + n[3] * ny + n[6] * nz, wy = n[1] * nx + n[4] * ny + n[7] * nz, wz = n[2] * nx + n[5] * ny + n[8] * nz;
      const norm = Math.hypot(wx, wy, wz) || 1;
      const brightness = unlit ? 1 : .73 + .27 * Math.max(0, (wx * light.x + wy * light.y + wz * light.z) / norm);
      const maxY = Math.max(worldY[a], worldY[b], worldY[c]);
      const isGround = maxY < 1.01 && !isActor;
      items.push({ kind: 'triangle', x1, y1, x2, y2, x3, y3, depth: (screen[ia + 2] + screen[ib + 2] + screen[ic + 2]) / 3, layer: isGround ? 0 : 1,
        groundY: isGround ? (worldY[a] + worldY[b] + worldY[c]) / 3 : 0, opacity, color: shaded(hex, brightness, fog) });
      stats.triangles++;
    }
    stats.calls++;
    if (mesh.userData.label) {
      const p = projectPoint(0, 0, 0, mvp), b = mesh.geometry.boundingBox;
      const labelWidth = (b?.max.x - b?.min.x || 1) * Math.hypot(e[0] * width, e[1] * height) / 2;
      const labelHeight = (b?.max.y - b?.min.y || 1) * Math.hypot(e[4] * width, e[5] * height) / 2;
      if (labelWidth > 25 && labelHeight > 7 && p[0] > -labelWidth && p[0] < width + labelWidth && p[1] > 0 && p[1] < height) {
        labels.push({ text: mesh.userData.label, x: p[0], y: p[1], width: labelWidth * .92, size: Math.max(8, Math.min(27, labelHeight * .58)), opacity });
      }
    }
  }

  function drawItem(item) {
    ctx.globalAlpha = item.opacity;
    if (item.kind === 'ellipse') {
      ctx.save(); ctx.translate(item.x, item.y); ctx.rotate(item.angle);
      ctx.scale(item.rx, item.ry);
      const gradient = ctx.createRadialGradient(-.25, -.3, .1, 0, 0, 1.08);
      gradient.addColorStop(0, item.color); gradient.addColorStop(1, item.edge); ctx.fillStyle = gradient;
      ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    } else {
      ctx.fillStyle = item.color; ctx.beginPath();
      // Slight expansion covers antialias seams along shared triangle edges.
      const cx = (item.x1 + item.x2 + item.x3) / 3, cy = (item.y1 + item.y2 + item.y3) / 3;
      const expand = (x, y) => { const d = Math.hypot(x - cx, y - cy) || 1; return [x + (x - cx) * .22 / d, y + (y - cy) * .22 / d]; };
      const a = expand(item.x1, item.y1), b = expand(item.x2, item.y2), c = expand(item.x3, item.y3);
      ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); ctx.closePath(); ctx.fill();
    }
  }

  return {
    canvas, kind: 'compatibility', stats,
    setSize(w, h) {
      width = Math.max(1, Math.round(w)); height = Math.max(1, Math.round(h));
      pixelRatio = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.round(width * pixelRatio); canvas.height = Math.round(height * pixelRatio);
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    },
    render(scene, camera) {
      const start = performance.now(); stats.calls = 0; stats.triangles = 0;
      scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
      projectionView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(projectionView);
      background.copy(scene.background?.isColor ? scene.background : new THREE.Color('#cde5e9'));
      const nextRGB = rgbHex(background.getHex(THREE.SRGBColorSpace));
      if (nextRGB.some((v, i) => v !== bgRGB[i])) { bgRGB = nextRGB; colorCache.clear(); }
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0); ctx.globalAlpha = 1;
      ctx.fillStyle = background.getStyle(THREE.SRGBColorSpace); ctx.fillRect(0, 0, width, height);
      items = []; labels = [];
      scene.traverseVisible(object => collect(object, camera, scene));
      items.sort((a, b) => a.layer - b.layer || (a.layer === 0 ? a.groundY - b.groundY : b.depth - a.depth));
      for (const item of items) drawItem(item);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      // Labels remain legible in the simplified view and never cover controls.
      for (const label of labels) {
        ctx.globalAlpha = label.opacity; ctx.font = `800 ${label.size}px Arial, sans-serif`;
        ctx.lineWidth = Math.max(1, label.size * .11); ctx.strokeStyle = '#365970'; ctx.fillStyle = '#fff3cf';
        ctx.strokeText(label.text, label.x, label.y, label.width); ctx.fillText(label.text, label.x, label.y, label.width);
      }
      ctx.globalAlpha = 1; stats.frames++; stats.frameMs = performance.now() - start;
    },
    dispose() { colorCache.clear(); items = []; labels = []; canvas.remove(); }
  };
}
