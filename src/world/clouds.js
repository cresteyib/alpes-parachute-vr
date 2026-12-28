import * as THREE from 'three';
import { createCloudTexture } from '../utils/textures.js';
import { seededRandom, clamp } from '../utils/noise.js';

export function createClouds(scene) {
  const rand = seededRandom(8842);
  const cloudTex = createCloudTexture();

  // 45 formations nuageuses volumétriques entourant les sommets alpins
  const formations = [];
  const puffMat = new THREE.MeshBasicMaterial({
    map: cloudTex,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const group = new THREE.Group();
  group.name = 'alpine-clouds';

  const puffGeo = new THREE.PlaneGeometry(1, 1);
  const puffEntries = [];

  for (let i = 0; i < 46; i++) {
    const angle = (i / 46) * Math.PI * 2 + (rand() - 0.5) * 0.45;
    // Anneau proche des sommets + quelques bancs au-dessus de la vallée pour traversée immersive
    const isValleyCloud = i < 12;
    const radius = isValleyCloud ? 240 + rand() * 680 : 1280 + rand() * 2050;
    const cx = Math.cos(angle) * radius;
    const cz = Math.sin(angle) * radius;
    const cy = isValleyCloud ? 980 + rand() * 560 : 1220 + rand() * 680;
    const baseScale = isValleyCloud ? 150 + rand() * 130 : 250 + rand() * 220;

    formations.push({
      x: cx,
      y: cy,
      z: cz,
      rx: baseScale * 1.1,
      ry: baseScale * 0.42,
      rz: baseScale * 0.95,
      driftFactor: 0.55 + rand() * 0.85,
      subPuffs: [],
    });

    const fIdx = formations.length - 1;
    const subCount = isValleyCloud ? 4 : 5;
    for (let j = 0; j < subCount; j++) {
      const ox = (rand() - 0.5) * baseScale * 1.2;
      const oy = (rand() - 0.5) * baseScale * 0.24;
      const oz = (rand() - 0.5) * baseScale * 0.85;
      const s = baseScale * (0.72 + rand() * 0.55);

      const m = new THREE.Mesh(puffGeo, puffMat);
      m.position.set(cx + ox, cy + oy, cz + oz);
      m.scale.set(s * 1.45, s * 0.82, 1);
      group.add(m);
      puffEntries.push({ mesh: m, formationIdx: fIdx, ox, oy, oz });
    }
  }

  // Fine couche de cirrus d'altitude
  const cirrusMat = new THREE.MeshBasicMaterial({
    map: cloudTex,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const cirrusMeshes = [];
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(puffGeo, cirrusMat);
    const x = (rand() - 0.5) * 6500;
    const z = (rand() - 0.5) * 6500;
    m.position.set(x, 3150 + rand() * 550, z);
    m.rotation.x = Math.PI / 2;
    m.rotation.z = rand() * Math.PI;
    const w = 1300 + rand() * 900;
    m.scale.set(w, w * 0.42, 1);
    group.add(m);
    cirrusMeshes.push(m);
  }

  scene.add(group);

  const tmpCamPos = new THREE.Vector3();

  return {
    update(dt, windVec, camera, weatherState) {
      if (camera) camera.getWorldPosition(tmpCamPos);

      // Dérive douce avec le vent
      const wrap = 3600;
      for (let i = 0; i < formations.length; i++) {
        const f = formations[i];
        f.x += windVec.x * dt * 1.4 * f.driftFactor;
        f.z += windVec.z * dt * 1.4 * f.driftFactor;
        if (f.x > wrap) f.x = -wrap;
        else if (f.x < -wrap) f.x = wrap;
        if (f.z > wrap) f.z = -wrap;
        else if (f.z < -wrap) f.z = wrap;
      }

      // Orientation billboard douce vers la caméra
      for (let i = 0; i < puffEntries.length; i++) {
        const e = puffEntries[i];
        const f = formations[e.formationIdx];
        e.mesh.position.set(f.x + e.ox, f.y + e.oy, f.z + e.oz);
        if (camera) e.mesh.lookAt(tmpCamPos);
      }

      if (weatherState) {
        puffMat.opacity = weatherState.cloudOpacity;
        puffMat.color.copy(weatherState.cloudTint);
        cirrusMat.color.copy(weatherState.cloudTint);
      }
    },

    // Densité 0..1 lorsqu'on traverse un nuage en chute libre ou sous voile
    getCloudDensityAt(pos) {
      let density = 0;
      for (let i = 0; i < formations.length; i++) {
        const f = formations[i];
        const dx = (pos.x - f.x) / f.rx;
        const dy = (pos.y - f.y) / f.ry;
        const dz = (pos.z - f.z) / f.rz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < 1.0) {
          const contrib = (1.0 - Math.sqrt(d2)) * 1.35;
          if (contrib > density) density = contrib;
        }
      }
      return clamp(density, 0, 1);
    },
  };
}
