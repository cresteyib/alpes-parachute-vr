import * as THREE from 'three';
import { DROPZONE_LIST, RACE_GATES, THERMAL_COLUMNS, WORLD_CONFIG } from '../config.js';
import { getTerrainHeight } from './terrain.js';
import { createTargetTexture, createSmokeTexture } from '../utils/textures.js';

export function createLandmarks(scene) {
  const targetTex = createTargetTexture();
  const smokeTex = createSmokeTexture();

  const dzObjects = {};
  const windsocks = [];
  const smokePuffs = [];

  // 1. Zones d'atterrissage (cible DZ + manche à air animée + fumigène orange)
  for (const dz of DROPZONE_LIST) {
    const group = new THREE.Group();
    const gy = getTerrainHeight(dz.x, dz.z);
    group.position.set(dz.x, gy, dz.z);

    // Tapis cible haute visibilité
    const padGeo = new THREE.CircleGeometry(dz.radius, 48);
    padGeo.rotateX(-Math.PI / 2);
    const padMat = new THREE.MeshStandardMaterial({
      map: targetTex,
      roughness: 0.78,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.y = 0.28;
    pad.receiveShadow = true;
    group.add(pad);

    // Anneau lumineux de repérage actif
    const ringGeo = new THREE.RingGeometry(dz.radius + 1.2, dz.radius + 4.4, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xff6b2b,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const activeRing = new THREE.Mesh(ringGeo, ringMat);
    activeRing.position.y = 0.42;
    group.add(activeRing);

    // Fanions orange de périmètre
    const flagGeo = new THREE.BoxGeometry(0.25, 3.2, 0.25);
    const flagClothGeo = new THREE.PlaneGeometry(2.2, 1.3);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xecf0f1, roughness: 0.5 });
    const clothMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      side: THREE.DoubleSide,
      roughness: 0.75,
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const fx = Math.cos(a) * (dz.radius + 6);
      const fz = Math.sin(a) * (dz.radius + 6);
      const pole = new THREE.Mesh(flagGeo, poleMat);
      pole.position.set(fx, 1.6, fz);
      group.add(pole);
      const cloth = new THREE.Mesh(flagClothGeo, clothMat);
      cloth.position.set(fx + 1.1, 2.5, fz);
      group.add(cloth);
    }

    // Manche à air (windsock) dynamique
    const mastH = 11;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, mastH, 8), poleMat);
    mast.position.set(dz.radius + 14, mastH / 2, -6);
    group.add(mast);

    const sockPivot = new THREE.Group();
    sockPivot.position.set(dz.radius + 14, mastH - 0.3, -6);
    const segColors = [0xe85d26, 0xf8fafc, 0xe85d26, 0xf8fafc, 0xe85d26];
    const sockSegments = [];
    for (let s = 0; s < segColors.length; s++) {
      const r0 = 1.05 - s * 0.12;
      const r1 = 1.05 - (s + 1) * 0.12;
      const sg = new THREE.CylinderGeometry(r1, r0, 1.35, 10, 1, true);
      sg.rotateZ(-Math.PI / 2);
      sg.translate(0.68, 0, 0);
      const sm = new THREE.MeshStandardMaterial({
        color: segColors[s],
        side: THREE.DoubleSide,
        roughness: 0.72,
      });
      const seg = new THREE.Mesh(sg, sm);
      seg.position.x = s * 1.32;
      sockPivot.add(seg);
      sockSegments.push(seg);
    }
    group.add(sockPivot);
    windsocks.push({ pivot: sockPivot, segments: sockSegments, pos: new THREE.Vector3(dz.x, gy, dz.z) });

    // Fumigène orange de signalisation visible depuis 2000 m
    const emitterX = dz.radius + 16;
    const emitterZ = 10;
    const smokeMatBase = new THREE.SpriteMaterial({
      map: smokeTex,
      color: 0xff6a1a,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const dzSmoke = [];
    for (let i = 0; i < 14; i++) {
      const mat = smokeMatBase.clone();
      const sp = new THREE.Sprite(mat);
      const age = i / 14;
      sp.position.set(emitterX, 1 + age * 82, emitterZ);
      sp.scale.set(6 + age * 28, 6 + age * 28, 1);
      group.add(sp);
      dzSmoke.push({ sprite: sp, mat, age, emitterX, emitterZ });
    }
    smokePuffs.push({ dzId: dz.id, puffs: dzSmoke, origin: new THREE.Vector3(dz.x, gy, dz.z) });

    scene.add(group);
    dzObjects[dz.id] = { group, activeRing, ringMat };
  }

  // 2. Chalets savoyards authentiques + ponton en bois sur le Lac d'Émeraude
  const chaletSpots = [
    { x: -16, z: 315, rot: -0.45 },
    { x: -72, z: 342, rot: -0.18 },
    { x: 26, z: 356, rot: -0.7 },
    { x: -215, z: 300, rot: 0.42 },
  ];
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x7a5132, roughness: 0.9 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.94 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.85 });
  const roofSnowMat = new THREE.MeshStandardMaterial({ color: 0xeaf2fa, roughness: 0.9 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xffd28a,
    emissive: 0xff9f40,
    emissiveIntensity: 0.45,
  });

  for (const spot of chaletSpots) {
    const c = new THREE.Group();
    const gy = getTerrainHeight(spot.x, spot.z);
    c.position.set(spot.x, gy - 0.5, spot.z);
    c.rotation.y = spot.rot;

    const base = new THREE.Mesh(new THREE.BoxGeometry(12, 3.2, 9.2), stoneMat);
    base.position.y = 1.6;
    c.add(base);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(12.6, 4.2, 9.8), wallMat);
    upper.position.y = 5.2;
    c.add(upper);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(9.6, 4.8, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.16, 1.0, 0.94);
    roof.position.y = 9.4;
    c.add(roof);

    const roofCap = new THREE.Mesh(new THREE.ConeGeometry(7.2, 2.2, 4), roofSnowMat);
    roofCap.rotation.y = Math.PI / 4;
    roofCap.scale.set(1.16, 1.0, 0.94);
    roofCap.position.y = 10.6;
    c.add(roofCap);

    const win = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), windowMat);
    win.position.set(0, 5.2, 4.96);
    c.add(win);

    scene.add(c);
  }

  // Ponton en bois avançant dans le Lac d'Émeraude
  const dock = new THREE.Group();
  dock.position.set(18, WORLD_CONFIG.waterLevel + 1.1, 232);
  dock.rotation.y = -0.15;
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x6c4c34, roughness: 0.92 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(44, 0.7, 6.2), deckMat);
  deck.position.x = 18;
  dock.add(deck);
  for (let i = 0; i < 6; i++) {
    const px = 2 + i * 7.2;
    for (const pz of [-2.4, 2.4]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 6.5, 6), deckMat);
      piling.position.set(px, -2.5, pz);
      dock.add(piling);
    }
  }
  scene.add(dock);

  // 3. Portails aériens de course (mode Course Aérienne)
  const raceGroup = new THREE.Group();
  raceGroup.name = 'race-gates';
  const raceGateEntries = [];
  for (let i = 0; i < RACE_GATES.length; i++) {
    const g = RACE_GATES[i];
    const gg = new THREE.Group();
    gg.position.set(g.x, g.y, g.z);
    gg.rotation.y = g.yaw;

    const ringMat = new THREE.MeshBasicMaterial({
      color: i === 0 ? 0xfacc15 : 0x38bdf8,
      transparent: true,
      opacity: 0.9,
    });
    const torus = new THREE.Mesh(new THREE.TorusGeometry(g.radius, 1.45, 10, 36), ringMat);
    gg.add(torus);

    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(g.radius - 1.5, 32), innerMat);
    gg.add(disc);

    // Numéro du portail discret via chevron supérieur
    const chevron = new THREE.Mesh(
      new THREE.ConeGeometry(4.2, 7.5, 4),
      new THREE.MeshBasicMaterial({ color: 0xe85d26 })
    );
    chevron.rotation.z = Math.PI;
    chevron.position.y = g.radius + 7;
    gg.add(chevron);

    raceGroup.add(gg);
    raceGateEntries.push({ group: gg, ringMat, innerMat, chevron, data: g, cleared: false });
  }
  raceGroup.visible = false;
  scene.add(raceGroup);

  // 4. Colonnes thermiques ascendantes (mode Exploration)
  const thermalGroup = new THREE.Group();
  thermalGroup.name = 'exploration-thermals';
  const thermalRings = [];
  for (const t of THERMAL_COLUMNS) {
    const baseH = getTerrainHeight(t.x, t.z);
    const tg = new THREE.Group();
    tg.position.set(t.x, baseH, t.z);
    const maxRelH = Math.max(240, t.maxY - baseH);
    const ringCount = 7;
    const rings = [];
    for (let r = 0; r < ringCount; r++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(t.radius * 0.72, t.radius * 0.82, 28), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = (r / ringCount) * maxRelH;
      tg.add(mesh);
      rings.push({ mesh, mat, phase: r / ringCount });
    }
    thermalGroup.add(tg);
    thermalRings.push({ data: t, baseH, maxRelH, rings });
  }
  thermalGroup.visible = false;
  scene.add(thermalGroup);

  return {
    setModeVisuals(modeId, activeDzId, nextGateIndex = 0) {
      raceGroup.visible = modeId === 'race';
      thermalGroup.visible = modeId === 'explore';
      for (const id of Object.keys(dzObjects)) {
        const entry = dzObjects[id];
        const isActive = id === activeDzId;
        entry.activeRing.visible = isActive;
        entry.ringMat.color.setHex(isActive ? 0xff6b2b : 0x38bdf8);
      }
      this.updateRaceGates(nextGateIndex);
    },

    updateRaceGates(nextGateIndex) {
      for (let i = 0; i < raceGateEntries.length; i++) {
        const e = raceGateEntries[i];
        if (i < nextGateIndex) {
          e.cleared = true;
          e.ringMat.color.setHex(0x22c55e);
          e.ringMat.opacity = 0.55;
          e.innerMat.color.setHex(0x22c55e);
          e.innerMat.opacity = 0.1;
          e.chevron.visible = false;
        } else if (i === nextGateIndex) {
          e.cleared = false;
          e.ringMat.color.setHex(0xfacc15);
          e.ringMat.opacity = 0.98;
          e.innerMat.color.setHex(0xfacc15);
          e.innerMat.opacity = 0.22;
          e.chevron.visible = true;
        } else {
          e.cleared = false;
          e.ringMat.color.setHex(0x38bdf8);
          e.ringMat.opacity = 0.7;
          e.innerMat.color.setHex(0x38bdf8);
          e.innerMat.opacity = 0.08;
          e.chevron.visible = false;
        }
      }
    },

    getThermalLiftAt(pos) {
      if (!thermalGroup.visible) return 0;
      for (let i = 0; i < THERMAL_COLUMNS.length; i++) {
        const t = THERMAL_COLUMNS[i];
        if (pos.y > t.maxY) continue;
        const d = Math.hypot(pos.x - t.x, pos.z - t.z);
        if (d < t.radius) {
          const factor = 1 - (d / t.radius) * 0.5;
          return t.lift * factor;
        }
      }
      return 0;
    },

    update(dt, elapsed, weatherSystem) {
      // Manche à air réactive au vent réel
      for (const ws of windsocks) {
        const w = weatherSystem.getWindAt(ws.pos, elapsed);
        const speed = Math.hypot(w.x, w.z);
        ws.pivot.rotation.y = Math.atan2(-w.z, w.x);
        const droop = Math.max(0.04, 0.78 - speed * 0.075);
        for (let s = 0; s < ws.segments.length; s++) {
          ws.segments[s].rotation.z =
            -droop * (0.28 + s * 0.14) + Math.sin(elapsed * (3.5 + speed * 0.45) - s * 1.1) * (0.04 + speed * 0.01);
        }
      }

      // Panaches de fumée orange dérivés par le vent
      for (const sm of smokePuffs) {
        const w = weatherSystem.getWindAt(sm.origin, elapsed);
        for (const p of sm.puffs) {
          p.age = (p.age + dt * 0.18) % 1;
          const a = p.age;
          p.sprite.position.set(
            p.emitterX + w.x * a * 8.5 + Math.sin(elapsed * 1.5 + a * 6) * 2.5,
            1.5 + a * 92,
            p.emitterZ + w.z * a * 8.5 + Math.cos(elapsed * 1.3 + a * 5) * 2.5
          );
          const sc = 5 + a * 34;
          p.sprite.scale.set(sc, sc, 1);
          p.mat.opacity = Math.sin(a * Math.PI) * 0.62;
        }
      }

      // Animation anneaux thermiques montants
      if (thermalGroup.visible) {
        for (const tr of thermalRings) {
          for (const r of tr.rings) {
            r.phase = (r.phase + dt * 0.16) % 1;
            r.mesh.position.y = r.phase * tr.maxRelH;
            r.mat.opacity = Math.sin(r.phase * Math.PI) * 0.34;
          }
        }
      }

      // Légère pulsation des chevrons de course
      if (raceGroup.visible) {
        for (const e of raceGateEntries) {
          if (e.chevron.visible) {
            e.chevron.position.y = e.data.radius + 7 + Math.sin(elapsed * 5) * 2.5;
          }
        }
      }
    },
  };
}
