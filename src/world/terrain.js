import * as THREE from 'three';
import { WORLD_CONFIG, DROPZONE_LIST } from '../config.js';
import { fbm2D, ridgedFbm2D, clamp, smoothstep } from '../utils/noise.js';
import { createTerrainDetailTextures } from '../utils/textures.js';

const LAKE_CENTER_X = 210;
const LAKE_CENTER_Z = 240;
const LAKE_RX = 310;
const LAKE_RZ = 235;

// Centre X du lit de la rivière glaciaire en fonction de Z
export function getRiverCenterX(z) {
  return (
    -240 +
    Math.sin(z * 0.0018 + 0.4) * 280 +
    Math.cos(z * 0.0009 - 0.6) * 160 +
    (z > 0 ? Math.min(480, z * 0.36) : z * 0.22)
  );
}

// Distance normalisée au lac d'Émeraude (< 1 = dans le lac)
export function getLakeNormDist(x, z) {
  const dx = (x - LAKE_CENTER_X) / LAKE_RX;
  const dz = (z - LAKE_CENTER_Z) / LAKE_RZ;
  const warp = fbm2D(x * 0.0032 + 5.1, z * 0.0032 - 3.7, 3) * 0.24;
  return Math.hypot(dx, dz) + warp;
}

export function isInsideLake(x, z) {
  return getLakeNormDist(x, z) < 0.96;
}

export function getRiverDist(x, z) {
  if (z < -1850 || z > 2100) return 9999;
  const cx = getRiverCenterX(z);
  return Math.abs(x - cx);
}

// Sommets emblématiques des Alpes françaises autour de la vallée centrale
const PEAKS = [
  { x: -1380, z: -1320, h: 1580, r: 1080, sharp: 2.1 }, // Aiguille du Nord-Ouest
  { x: 1480, z: -1450, h: 1840, r: 1220, sharp: 2.3 },  // Mont Argenté (sommet majeur)
  { x: -1580, z: 220, h: 1220, r: 920, sharp: 1.7 },    // Falaise des Aigles (paroi Ouest)
  { x: 1520, z: 180, h: 1360, r: 980, sharp: 1.9 },     // Crête du Soleil (Est)
  { x: -1120, z: 1580, h: 1490, r: 1120, sharp: 2.1 },  // Pointe Blanche (SO)
  { x: 1280, z: 1620, h: 1560, r: 1180, sharp: 2.0 },   // Dôme de Glace (SE)
  { x: 40, z: -2100, h: 1680, r: 1280, sharp: 2.2 },    // Cirque Glaciaire (Nord)
  { x: 120, z: 2250, h: 1440, r: 1180, sharp: 2.0 },    // Massif du Sud
  { x: -2450, z: -600, h: 1720, r: 1350, sharp: 2.2 },  // Chaîne lointaine Ouest
  { x: 2450, z: -550, h: 1790, r: 1380, sharp: 2.2 },   // Chaîne lointaine Est
  { x: 780, z: -480, h: 410, r: 340, sharp: 1.35 },     // Éperon du Col des Aigles (supporte la DZ Col)
];

// Fonction pure et déterministe de hauteur terrain (source de vérité unique)
export function getTerrainHeight(x, z) {
  const distFromCenter = Math.hypot(x * 0.92, z * 0.78);
  const valleyMask = smoothstep(320, 1650, distFromCenter);

  // Base alpine : vallées ondulées + arêtes rocheuses acérées
  const ridge = ridgedFbm2D(x * 0.00058 + 11.3, z * 0.00058 - 4.7, 5);
  const broad = fbm2D(x * 0.00035 - 2.1, z * 0.00035 + 7.4, 4) * 0.5 + 0.5;
  const detail = ridgedFbm2D(x * 0.0022, z * 0.0022, 3);

  let h = 22 + broad * 42 + valleyMask * (ridge * 820 + detail * 125);

  // Muraille verticale dramatique : Falaise des Aigles directement à l'Ouest
  const westCliff = smoothstep(-580, -960, x) * Math.exp(-Math.pow((z + 100) / 860, 2));
  h += westCliff * (480 + detail * 110);

  // Ajout des grands sommets alpins
  for (let i = 0; i < PEAKS.length; i++) {
    const p = PEAKS[i];
    const d = Math.hypot(x - p.x, z - p.z) / p.r;
    if (d < 1.35) {
      const falloff = Math.pow(Math.max(0, 1 - d / 1.35), p.sharp);
      h += falloff * p.h * (0.76 + 0.36 * ridge);
    }
  }

  // Anneau montagneux périphérique pour encadrer la vallée à 360°
  const outerRing = smoothstep(2100, 3550, Math.hypot(x, z));
  h += outerRing * (680 + ridge * 540);

  // Creusement de la vallée fluviale glaciaire
  const rDist = getRiverDist(x, z);
  if (rDist < 220) {
    const riverCarve = 1 - smoothstep(18, 200, rDist);
    // Remonte doucement vers le cirque glaciaire au nord
    const riverFloor = WORLD_CONFIG.waterLevel + (z < 200 ? Math.max(0, (-z + 200) * 0.032) : 0);
    const channelDepth = rDist < 34 ? (1 - smoothstep(12, 34, rDist)) * 5.2 : 0;
    h = h * (1 - riverCarve * 0.92) + (riverFloor - channelDepth) * (riverCarve * 0.92);
  }

  // Bassin du Lac d'Émeraude
  const lakeD = getLakeNormDist(x, z);
  if (lakeD < 1.38) {
    const basin = 1 - smoothstep(0.68, 1.38, lakeD);
    const lakeBed = WORLD_CONFIG.waterLevel - 28 + smoothstep(0.62, 1.0, lakeD) * 28;
    h = h * (1 - basin) + lakeBed * basin;
  }

  // Aplanissement doux autour de chaque zone d'atterrissage (DZ)
  const dzTargetHeights = {
    lac: WORLD_CONFIG.waterLevel + 5.5,
    sapins: 92,
    col: 425,
  };
  for (let i = 0; i < DROPZONE_LIST.length; i++) {
    const dz = DROPZONE_LIST[i];
    const d = Math.hypot(x - dz.x, z - dz.z);
    if (d < dz.plateauRadius * 1.9) {
      const flat = 1 - smoothstep(dz.plateauRadius * 0.58, dz.plateauRadius * 1.85, d);
      const targetY = dzTargetHeights[dz.id] ?? 24;
      h = h * (1 - flat) + targetY * flat;
    }
  }

  return h;
}

export function getTerrainNormal(x, z, outVec = new THREE.Vector3()) {
  const e = 3.0;
  const hL = getTerrainHeight(x - e, z);
  const hR = getTerrainHeight(x + e, z);
  const hD = getTerrainHeight(x, z - e);
  const hU = getTerrainHeight(x, z + e);
  return outVec.set(hL - hR, 2 * e, hD - hU).normalize();
}

export function createTerrain(scene) {
  const size = WORLD_CONFIG.terrainSize;
  const segs = WORLD_CONFIG.terrainSegments;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, getTerrainHeight(x, z));
  }
  geo.computeVertexNormals();

  const normals = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);

  const cShore = new THREE.Color(0x9a9382);
  const cMeadow = new THREE.Color(0x4f7d3d);
  const cMeadowRich = new THREE.Color(0x3a6432);
  const cForestFloor = new THREE.Color(0x2d4e2d);
  const cTundra = new THREE.Color(0x6e735c);
  const cGranite = new THREE.Color(0x636c77);
  const cGraniteDark = new THREE.Color(0x434d5a);
  const cSnow = new THREE.Color(0xedf4fa);
  const cGlacier = new THREE.Color(0xcce2f2);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const slopeY = normals.getY(i);
    const nVar = fbm2D(x * 0.0045 + 1.9, z * 0.0045 - 2.3, 3) * 0.5 + 0.5;
    const strata = Math.sin(y * 0.065 + nVar * 3.0) * 0.5 + 0.5;

    // 1. Base de végétation / sol selon l'altitude
    if (y < WORLD_CONFIG.waterLevel + 3.5) {
      tmp.copy(cShore);
    } else if (y < 150) {
      const t = smoothstep(WORLD_CONFIG.waterLevel + 3.5, 45, y);
      tmp.copy(cShore).lerp(nVar > 0.48 ? cMeadow : cMeadowRich, t);
    } else if (y < 430) {
      const t = smoothstep(150, 390, y);
      tmp.copy(cMeadowRich).lerp(cForestFloor, t);
    } else if (y < 600) {
      const t = smoothstep(430, 590, y);
      tmp.copy(cForestFloor).lerp(cTundra, t);
    } else {
      tmp.copy(cGranite);
    }

    // 2. Roche granitique alpine sur toutes les pentes raides (falaises abruptes)
    const rockMask = 1 - smoothstep(0.56, 0.78, slopeY);
    if (rockMask > 0.01) {
      const rockTone = tmp.clone().copy(cGraniteDark).lerp(cGranite, 0.35 + strata * 0.65);
      tmp.lerp(rockTone, Math.max(rockMask, y > 580 ? 0.55 : 0));
    }

    // 3. Neige éternelle & glaciers sur les sommets et pentes accessibles
    const snowAlt = 510 + (nVar - 0.5) * 145;
    const snowAltMask = smoothstep(snowAlt, snowAlt + 165, y);
    const snowSlopeMask = smoothstep(0.50, 0.73, slopeY);
    const snowMask = clamp(snowAltMask * snowSlopeMask + smoothstep(1150, 1450, y) * 0.35, 0, 1);
    if (snowMask > 0.01) {
      const snowColor = cGlacier.clone().lerp(cSnow, clamp(0.42 + nVar * 0.5 + slopeY * 0.25, 0, 1));
      tmp.lerp(snowColor, snowMask);
    }

    // Légère patine sombre sur les galets submergés du lac/rivière
    if (y < WORLD_CONFIG.waterLevel - 1) {
      tmp.lerp(new THREE.Color(0x1f4f5c), smoothstep(WORLD_CONFIG.waterLevel - 1, WORLD_CONFIG.waterLevel - 14, y) * 0.6);
    }

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const { map, bumpMap } = createTerrainDetailTextures();
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map,
    bumpMap,
    bumpScale: 1.1,
    roughness: 0.94,
    metalness: 0.01,
  });

  const terrainMesh = new THREE.Mesh(geo, mat);
  terrainMesh.receiveShadow = true;
  terrainMesh.name = 'alps-terrain';
  scene.add(terrainMesh);

  // Anneau d'horizon lointain (évite tout bord de carte visible à 2000 m d'altitude)
  const skirtMesh = createHorizonSkirt();
  scene.add(skirtMesh);

  return { terrainMesh, skirtMesh };
}

function createHorizonSkirt() {
  const innerR = WORLD_CONFIG.terrainSize * 0.48;
  const outerR = 10900;
  const radialSegs = 96;
  const ringSegs = 10;
  const geo = new THREE.RingGeometry(innerR, outerR, radialSegs, ringSegs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cRock = new THREE.Color(0x52657a);
  const cSnow = new THREE.Color(0xdce8f4);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const t = clamp((r - innerR) / (outerR - innerR), 0, 1);
    const ridge = ridgedFbm2D(x * 0.0003 + 3.1, z * 0.0003 - 5.2, 4);
    const baseEdge = getTerrainHeight(
      (x / r) * WORLD_CONFIG.terrainSize * 0.49,
      (z / r) * WORLD_CONFIG.terrainSize * 0.49
    );
    // Silhouette qui monte doucement puis redescend légèrement vers l'horizon pour éviter toute coupe droite
    const env = Math.sin(t * Math.PI * 0.85);
    const h = baseEdge * (1 - t) + (380 + ridge * 1080 * (0.45 + env * 0.55)) * t;
    pos.setY(i, h - 18 * (1 - t));

    const snowMix = smoothstep(750, 1320, h);
    tmp.copy(cRock).lerp(cSnow, snowMix);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.computeVertexNormals();
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.0,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'alps-horizon-skirt';
  return mesh;
}
