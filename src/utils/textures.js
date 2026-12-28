import * as THREE from 'three';
import { fbm2D } from './noise.js';

const textureCache = new Map();

function configureRepeat(tex, repeatX, repeatY, isColor = true) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Micro-détail de roche et neige sans assombrir les couleurs de sommets
export function createTerrainDetailTextures() {
  if (textureCache.has('terrainDetail')) return textureCache.get('terrainDetail');

  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');
  const aImg = aCtx.createImageData(size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Échantillonnage périodique via projection torique simple (mélange sans couture)
      const u = x / size;
      const v = y / size;
      const nx = Math.cos(u * Math.PI * 2) * 2.2;
      const ny = Math.sin(u * Math.PI * 2) * 2.2;
      const nz = Math.cos(v * Math.PI * 2) * 2.2;
      const nw = Math.sin(v * Math.PI * 2) * 2.2;

      const coarse = fbm2D(nx + nz * 0.7, ny + nw * 0.7, 4);
      const fine = fbm2D(nx * 3.1 - nw * 1.4, ny * 3.1 + nz * 1.4, 3);
      const h = 0.5 + coarse * 0.28 + fine * 0.16;

      // Albedo neutre lumineux (~234..255) sans stries pour éviter l'étirement sur les falaises
      const lum = Math.max(226, Math.min(255, Math.round(240 + (h - 0.5) * 34)));
      const bVal = Math.max(0, Math.min(255, Math.round(h * 255)));
      const idx = (y * size + x) * 4;

      aImg.data[idx] = lum;
      aImg.data[idx + 1] = lum;
      aImg.data[idx + 2] = Math.min(255, lum + 2);
      aImg.data[idx + 3] = 255;

      bImg.data[idx] = bVal;
      bImg.data[idx + 1] = bVal;
      bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = configureRepeat(new THREE.CanvasTexture(albedoCanvas), 48, 48, true);
  const bumpMap = configureRepeat(new THREE.CanvasTexture(bumpCanvas), 48, 48, false);
  const result = { map, bumpMap };
  textureCache.set('terrainDetail', result);
  return result;
}

// Nuage cumulus volumétrique doux
export function createCloudTexture() {
  if (textureCache.has('cloud')) return textureCache.get('cloud');

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const puffs = [
    { x: 128, y: 122, r: 78, a: 0.58 },
    { x: 86, y: 138, r: 58, a: 0.52 },
    { x: 170, y: 136, r: 62, a: 0.54 },
    { x: 112, y: 98, r: 56, a: 0.50 },
    { x: 152, y: 102, r: 50, a: 0.46 },
    { x: 66, y: 150, r: 42, a: 0.36 },
    { x: 192, y: 148, r: 42, a: 0.34 },
  ];

  for (const p of puffs) {
    const grad = ctx.createRadialGradient(p.x, p.y - p.r * 0.18, p.r * 0.08, p.x, p.y, p.r);
    grad.addColorStop(0.0, `rgba(255, 255, 255, ${p.a})`);
    grad.addColorStop(0.55, `rgba(232, 240, 248, ${p.a * 0.58})`);
    grad.addColorStop(1.0, 'rgba(190, 206, 224, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtile ombre bleutée à la base du cumulus
  const baseGrad = ctx.createLinearGradient(0, 118, 0, 210);
  baseGrad.addColorStop(0, 'rgba(130, 152, 178, 0)');
  baseGrad.addColorStop(1, 'rgba(120, 145, 176, 0.28)');
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 118, size, 95);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set('cloud', tex);
  return tex;
}

// Texture normale/bump d'eau glaciaire en vagues fines
export function createWaterNormalTexture() {
  if (textureCache.has('waterNormal')) return textureCache.get('waterNormal');

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);

  const heightAt = (u, v) => {
    const a = u * Math.PI * 2;
    const b = v * Math.PI * 2;
    return (
      Math.sin(a * 3 + b * 2) * 0.35 +
      Math.sin(a * 7 - b * 5) * 0.22 +
      Math.cos(a * 11 + b * 9) * 0.14 +
      Math.sin(a * 2 - b * 8) * 0.2 +
      fbm2D(Math.cos(a) * 1.5 + 3.2, Math.sin(b) * 1.5 + 1.8, 3) * 0.25
    );
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const e = 1 / size;
      const dx = (heightAt(u + e, v) - heightAt(u - e, v)) * 2.4;
      const dy = (heightAt(u, v + e) - heightAt(u, v - e)) * 2.4;
      const len = Math.hypot(dx, dy, 1);
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = configureRepeat(new THREE.CanvasTexture(canvas), 6, 6, false);
  textureCache.set('waterNormal', tex);
  return tex;
}

// Bâche cible de précision d'atterrissage (DZ)
export function createTargetTexture() {
  if (textureCache.has('target')) return textureCache.get('target');

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);
  const rings = [
    { r: 248, color: '#0c2d48' },
    { r: 224, color: '#f8fafc' },
    { r: 176, color: '#0ea5e9' },
    { r: 132, color: '#f8fafc' },
    { r: 88, color: '#e85d26' },
    { r: 44, color: '#facc15' },
    { r: 16, color: '#ef4444' },
  ];
  for (const ring of rings) {
    ctx.fillStyle = ring.color;
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Réticule directionnel N/S/E/O
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 210, cy);
  ctx.lineTo(cx - 46, cy);
  ctx.moveTo(cx + 46, cy);
  ctx.lineTo(cx + 210, cy);
  ctx.moveTo(cx, cy - 210);
  ctx.lineTo(cx, cy - 46);
  ctx.moveTo(cx, cy + 46);
  ctx.lineTo(cx, cy + 210);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DZ ALPES', cx, cy - 154);
  ctx.fillText('N', cx, cy - 234);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  textureCache.set('target', tex);
  return tex;
}

// Tissu ripstop nylon réaliste pour aile de parachute 9 caissons
export function createCanopyTexture(
  primary = '#e85d26',
  secondary = '#f8fafc',
  accent = '#0284c7'
) {
  const key = `canopy:${primary}:${secondary}:${accent}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // 9 caissons répartis horizontalement
  const cells = 9;
  const cw = w / cells;
  for (let i = 0; i < cells; i++) {
    let color = secondary;
    if (i === 0 || i === 1 || i === 7 || i === 8) color = primary;
    else if (i === 4) color = accent;
    else if (i === 3 || i === 5) color = secondary;
    else color = accent;
    ctx.fillStyle = color;
    ctx.fillRect(i * cw, 0, cw + 1, h);

    // Bande sportive diagonale / bord d'attaque
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(15,23,42,0.14)';
    ctx.fillRect(i * cw, 0, cw + 1, h * 0.16);
    ctx.fillRect(i * cw, h * 0.84, cw + 1, h * 0.16);

    // Coutures / nervures entre caissons
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(i * cw, 0);
    ctx.lineTo(i * cw, h);
    ctx.stroke();
  }

  // Trame ripstop subtile
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Lettrage sportif discret au centre
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ALPES-9', w / 2, h / 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

// Texture de fumée pour fumigène orange de DZ et traînées de course
export function createSmokeTexture() {
  if (textureCache.has('smoke')) return textureCache.get('smoke');

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.92)');
  grad.addColorStop(0.45, 'rgba(245, 245, 245, 0.55)');
  grad.addColorStop(1.0, 'rgba(235, 235, 235, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set('smoke', tex);
  return tex;
}
