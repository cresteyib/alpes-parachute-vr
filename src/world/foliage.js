import * as THREE from 'three';
import { WORLD_CONFIG, DROPZONE_LIST } from '../config.js';
import { getTerrainHeight, getTerrainNormal, isInsideLake, getRiverDist } from './terrain.js';
import { seededRandom } from '../utils/noise.js';

// Fusion simple de plusieurs BufferGeometries (sans dépendance addons)
function mergeGeometriesSimple(geos) {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIdx += g.index ? g.index.count : g.attributes.position.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const idx = new Uint32Array(totalIdx);

  let vOffset = 0;
  let iOffset = 0;
  for (const g of geos) {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    pos.set(p.array, vOffset * 3);
    norm.set(n.array, vOffset * 3);
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) {
        idx[iOffset + i] = g.index.array[i] + vOffset;
      }
      iOffset += g.index.count;
    } else {
      for (let i = 0; i < p.count; i++) {
        idx[iOffset + i] = vOffset + i;
      }
      iOffset += p.count;
    }
    vOffset += p.count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  merged.setIndex(new THREE.BufferAttribute(idx, 1));
  return merged;
}

export function createForest(scene) {
  const rand = seededRandom(4219);
  const maxTrees = 2400;

  // Géométrie sapin à 3 étages fusionnés = 1 seul draw call InstancedMesh
  const tier1 = new THREE.ConeGeometry(0.46, 0.56, 7);
  tier1.translate(0, 0.44, 0);
  const tier2 = new THREE.ConeGeometry(0.36, 0.48, 7);
  tier2.translate(0, 0.72, 0);
  const tier3 = new THREE.ConeGeometry(0.24, 0.42, 6);
  tier3.translate(0, 0.98, 0);
  const foliageGeo = mergeGeometriesSimple([tier1, tier2, tier3]);
  tier1.dispose();
  tier2.dispose();
  tier3.dispose();

  const trunkGeo = new THREE.CylinderGeometry(0.055, 0.085, 0.28, 6);
  trunkGeo.translate(0, 0.12, 0);

  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.0,
    flatShading: true,
  });

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x4b3423,
    roughness: 0.96,
    metalness: 0.0,
  });

  const foliageInst = new THREE.InstancedMesh(foliageGeo, foliageMat, maxTrees);
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, maxTrees);
  foliageInst.castShadow = false;
  foliageInst.receiveShadow = true;
  foliageInst.name = 'alpine-firs-foliage';
  trunkInst.name = 'alpine-firs-trunks';

  const dummy = new THREE.Object3D();
  const normal = new THREE.Vector3();
  const cDarkPine = new THREE.Color(0x1f422b);
  const cRichSpruce = new THREE.Color(0x2d5a34);
  const cFrostedFir = new THREE.Color(0x6e8c7f);
  const tmpColor = new THREE.Color();

  let placed = 0;
  let attempts = 0;
  const maxAttempts = 28000;

  while (placed < maxTrees && attempts < maxAttempts) {
    attempts++;
    const x = (rand() * 2 - 1) * 2650;
    const z = (rand() * 2 - 1) * 2650;

    if (isInsideLake(x, z)) continue;
    if (getRiverDist(x, z) < 58) continue;

    let tooCloseToDz = false;
    for (let i = 0; i < DROPZONE_LIST.length; i++) {
      const dz = DROPZONE_LIST[i];
      if (Math.hypot(x - dz.x, z - dz.z) < dz.plateauRadius + 16) {
        tooCloseToDz = true;
        break;
      }
    }
    if (tooCloseToDz) continue;

    const y = getTerrainHeight(x, z);
    if (y < WORLD_CONFIG.waterLevel + 7 || y > 530) continue;

    getTerrainNormal(x, z, normal);
    if (normal.y < 0.74) continue;

    const heightScale = 11 + rand() * 14;
    const widthScale = heightScale * (0.78 + rand() * 0.42);
    dummy.position.set(x, y - 0.6, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(widthScale, heightScale, widthScale);
    dummy.updateMatrix();

    foliageInst.setMatrixAt(placed, dummy.matrix);
    trunkInst.setMatrixAt(placed, dummy.matrix);

    // Variation de teinte (épicéa profond en vallée, givré vers 340–530 m)
    const frost = Math.max(0, Math.min(1, (y - 340) / 170)) * (0.4 + rand() * 0.6);
    tmpColor.copy(cDarkPine).lerp(cRichSpruce, rand());
    tmpColor.lerp(cFrostedFir, frost * 0.78);
    foliageInst.setColorAt(placed, tmpColor);

    placed++;
  }

  foliageInst.count = placed;
  trunkInst.count = placed;
  foliageInst.instanceMatrix.needsUpdate = true;
  trunkInst.instanceMatrix.needsUpdate = true;
  if (foliageInst.instanceColor) foliageInst.instanceColor.needsUpdate = true;

  scene.add(foliageInst);
  scene.add(trunkInst);
  return { count: placed, foliageInst, trunkInst };
}
