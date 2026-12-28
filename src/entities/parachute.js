import * as THREE from 'three';
import { createCanopyTexture } from '../utils/textures.js';

// Construit une aile caisson ram-air 9 caissons entièrement visible et animée
export function createParachute(scene, opts = {}) {
  const {
    primaryColor = '#e85d26',
    secondaryColor = '#f8fafc',
    accentColor = '#0284c7',
    isPlayer = true,
  } = opts;

  const root = new THREE.Group();
  root.name = isPlayer ? 'player-parachute' : 'ai-parachute';

  const span = 7.4; // Envergure réaliste ~7.4 m
  const chord = 2.65; // Profondeur ~2.65 m
  const archDrop = 0.72; // Courbure elliptique des stabilisateurs
  const canopyBaseY = 4.35;
  const segX = 18; // 2 segments par caisson pour 9 caissons nets
  const segZ = 8;

  // Géométrie du dessus + dessous de l'aile (profil porteur gonflé)
  const canopyGeo = new THREE.BufferGeometry();
  const vertices = [];
  const uvs = [];
  const indices = [];

  const gridCols = segX + 1;
  const gridRows = segZ + 1;

  function airfoilUpper(v) {
    return Math.sin(Math.pow(v, 0.75) * Math.PI) * 0.42;
  }
  function airfoilLower(v) {
    return -Math.sin(Math.pow(v, 0.85) * Math.PI) * 0.08;
  }

  // Face supérieure (extrados)
  for (let iz = 0; iz <= segZ; iz++) {
    const v = iz / segZ; // 0 = bord d'attaque (-Z), 1 = bord de fuite (+Z)
    const z = (v - 0.5) * chord;
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const nx = u * 2 - 1;
      const x = nx * (span / 2);
      const cellWave = Math.abs(Math.sin(u * 9 * Math.PI)) * 0.14;
      const arch = -nx * nx * archDrop;
      const y = arch + airfoilUpper(v) + cellWave * Math.sin(v * Math.PI);
      vertices.push(x, y, z);
      uvs.push(u, v);
    }
  }
  const lowerOffset = gridCols * gridRows;
  // Face inférieure (intrados — visible quand le joueur lève la tête en VR !)
  for (let iz = 0; iz <= segZ; iz++) {
    const v = iz / segZ;
    const z = (v - 0.5) * chord;
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const nx = u * 2 - 1;
      const x = nx * (span / 2);
      const cellWave = Math.abs(Math.sin(u * 9 * Math.PI)) * 0.05;
      const arch = -nx * nx * archDrop;
      const y = arch + airfoilLower(v) - cellWave * Math.sin(v * Math.PI);
      vertices.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iz * gridCols + ix;
      const b = a + 1;
      const c = a + gridCols;
      const d = c + 1;
      // Extrados
      indices.push(a, c, b, b, c, d);
      // Intrados (ordre inversé pour normale vers le bas)
      const la = lowerOffset + a;
      const lb = lowerOffset + b;
      const lc = lowerOffset + c;
      const ld = lowerOffset + d;
      indices.push(la, lb, lc, lb, ld, lc);
    }
  }

  // Couture du bord de fuite (arrière)
  for (let ix = 0; ix < segX; ix++) {
    const u0 = segZ * gridCols + ix;
    const u1 = u0 + 1;
    const l0 = lowerOffset + u0;
    const l1 = lowerOffset + u1;
    indices.push(u0, l0, u1, u1, l0, l1);
  }

  canopyGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  canopyGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  canopyGeo.setIndex(indices);
  canopyGeo.computeVertexNormals();

  const basePositions = new Float32Array(vertices);

  const canopyTex = createCanopyTexture(primaryColor, secondaryColor, accentColor);
  const canopyMat = new THREE.MeshStandardMaterial({
    map: canopyTex,
    emissive: 0xffffff,
    emissiveMap: canopyTex,
    emissiveIntensity: 0.3,
    roughness: 0.62,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
  canopyMesh.position.set(0, canopyBaseY, 0);
  root.add(canopyMesh);

  // Stabilisateurs latéraux (bouts d'aile verticaux)
  const stabGeo = new THREE.PlaneGeometry(chord, 0.95);
  const stabMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(primaryColor),
    emissive: new THREE.Color(primaryColor),
    emissiveIntensity: 0.22,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  for (const side of [-1, 1]) {
    const stab = new THREE.Mesh(stabGeo, stabMat);
    stab.rotation.y = Math.PI / 2;
    stab.position.set(side * (span / 2 + 0.02), -archDrop - 0.18, 0);
    canopyMesh.add(stab);
  }

  // Extracteur (pilot chute) visible pendant l'ouverture
  const pilotGeo = new THREE.SphereGeometry(0.45, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const pilotMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, side: THREE.DoubleSide, roughness: 0.6 });
  const pilotChute = new THREE.Mesh(pilotGeo, pilotMat);
  pilotChute.position.set(0, canopyBaseY + 1.5, 0.9);
  root.add(pilotChute);

  // 20 suspentes dynamiques reliant l'aile aux élévateurs gauche/droit
  const attachIndices = [];
  for (let ix = 0; ix <= segX; ix += 2) {
    // Bord d'attaque (ligne A) et arrière (ligne de frein)
    attachIndices.push({ ix, iz: 1, side: ix < segX / 2 ? -1 : ix > segX / 2 ? 1 : (ix % 4 === 0 ? -1 : 1) });
    attachIndices.push({ ix, iz: segZ, side: ix < segX / 2 ? -1 : ix > segX / 2 ? 1 : 1 });
  }
  const linePositions = new Float32Array(attachIndices.length * 2 * 3);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  const lineMat = new THREE.LineBasicMaterial({ color: 0xf1f5f9, transparent: true, opacity: 0.92 });
  const linesMesh = new THREE.LineSegments(lineGeo, lineMat);
  root.add(linesMesh);

  // Éléments interactifs spécifiques au joueur : élévateurs, poignées jaunes et poignée rouge d'ouverture
  let leftToggle = null;
  let rightToggle = null;
  let ripcordMesh = null;
  const riserMeshes = [];

  if (isPlayer) {
    const riserMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.7 });
    const riserGeo = new THREE.BoxGeometry(0.04, 0.56, 0.02);
    for (const side of [-1, 1]) {
      const riser = new THREE.Mesh(riserGeo, riserMat);
      riser.position.set(side * 0.36, 1.88, -0.32);
      riser.rotation.z = side * -0.18;
      root.add(riser);
      riserMeshes.push(riser);
    }

    const toggleMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xb45309,
      emissiveIntensity: 0.32,
      roughness: 0.35,
    });
    const toggleGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.12, 10);
    toggleGeo.rotateZ(Math.PI / 2);

    leftToggle = new THREE.Mesh(toggleGeo, toggleMat);
    leftToggle.position.set(-0.36, 1.32, -0.46);
    root.add(leftToggle);

    rightToggle = new THREE.Mesh(toggleGeo, toggleMat);
    rightToggle.position.set(0.36, 1.32, -0.46);
    root.add(rightToggle);

    // Poignée rouge d'ouverture ventrale / droite pendant la chute libre
    const ripMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });
    ripcordMesh = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 8, 16), ripMat);
    ripcordMesh.position.set(0.28, 1.15, -0.42);
    root.add(ripcordMesh);
  }
  scene.add(root);

  let currentDeploy = 0;

  function updateGeometry(deployProgress, leftBrake, rightBrake, elapsed, airspeed) {
    currentDeploy = deployProgress;
    const isVisible = deployProgress > 0.01;
    canopyMesh.visible = isVisible;
    linesMesh.visible = isVisible;
    pilotChute.visible = deployProgress > 0.02 && deployProgress < 0.85;
    for (let i = 0; i < riserMeshes.length; i++) {
      riserMeshes[i].visible = isVisible;
    }

    if (ripcordMesh) {
      ripcordMesh.visible = deployProgress <= 0.01;
    }
    if (leftToggle && rightToggle) {
      leftToggle.visible = deployProgress > 0.45;
      rightToggle.visible = deployProgress > 0.45;
      leftToggle.position.set(-0.36, 1.32 - leftBrake * 0.34, -0.46 - leftBrake * 0.05);
      rightToggle.position.set(0.36, 1.32 - rightBrake * 0.34, -0.46 - rightBrake * 0.05);
    }

    if (!isVisible) return;

    // Courbe d'ouverture réaliste en 3 temps (extracteur -> lignes -> gonflage cellulaire)
    const lineExt = THREE.MathUtils.clamp(deployProgress / 0.52, 0, 1);
    const inflate = THREE.MathUtils.smoothstep(deployProgress, 0.28, 1.0);
    const bounce = deployProgress > 0.65 && deployProgress < 1.0
      ? Math.sin((deployProgress - 0.65) * Math.PI * 5) * (1 - deployProgress) * 0.16
      : 0;

    canopyMesh.position.y = THREE.MathUtils.lerp(1.5, canopyBaseY, lineExt);
    canopyMesh.scale.set(
      THREE.MathUtils.lerp(0.18, 1.0 + bounce, inflate),
      THREE.MathUtils.lerp(0.28, 1.0, inflate),
      THREE.MathUtils.lerp(0.24, 1.0 - bounce * 0.4, inflate)
    );

    if (pilotChute.visible) {
      pilotChute.position.y = canopyMesh.position.y + 1.2 + (1 - deployProgress) * 0.8;
    }

    // Déformation dynamique du bord de fuite (freins gauche/droit + ondulation tissu)
    const posAttr = canopyGeo.attributes.position;
    const flutterAmp = (0.015 + Math.min(0.05, airspeed * 0.0018)) * inflate;

    for (let iz = 0; iz <= segZ; iz++) {
      const v = iz / segZ;
      const trailFactor = Math.pow(Math.max(0, (v - 0.45) / 0.55), 1.6);
      for (let ix = 0; ix <= segX; ix++) {
        const u = ix / segX;
        const leftWeight = Math.max(0, 1 - u * 2.0);
        const rightWeight = Math.max(0, u * 2.0 - 1.0);
        const brakePull = (leftWeight * leftBrake + rightWeight * rightBrake) * 0.65 * trailFactor;
        const ripple = Math.sin(elapsed * 9.0 + u * 16 + v * 6) * flutterAmp * trailFactor;

        const idxU = iz * gridCols + ix;
        const idxL = lowerOffset + idxU;
        const bx = basePositions[idxU * 3];
        const by = basePositions[idxU * 3 + 1];
        const bz = basePositions[idxU * 3 + 2];
        posAttr.setXYZ(idxU, bx, by - brakePull + ripple, bz);

        const lbx = basePositions[idxL * 3];
        const lby = basePositions[idxL * 3 + 1];
        const lbz = basePositions[idxL * 3 + 2];
        posAttr.setXYZ(idxL, lbx, lby - brakePull + ripple, lbz);
      }
    }
    posAttr.needsUpdate = true;

    // Recalcul des extrémités de chaque suspente pour rester parfaitement attachée
    const lAttr = lineGeo.attributes.position;
    for (let i = 0; i < attachIndices.length; i++) {
      const a = attachIndices[i];
      const vIdx = lowerOffset + a.iz * gridCols + a.ix;
      const cx = posAttr.getX(vIdx) * canopyMesh.scale.x;
      const cy = posAttr.getY(vIdx) * canopyMesh.scale.y + canopyMesh.position.y;
      const cz = posAttr.getZ(vIdx) * canopyMesh.scale.z + canopyMesh.position.z;
      const anchorX = a.side * (isPlayer ? 0.36 : 0.25);
      const anchorY = isPlayer ? 1.88 : 1.3;
      const anchorZ = isPlayer ? -0.32 : 0.0;
      lAttr.setXYZ(i * 2, anchorX, anchorY, anchorZ);
      lAttr.setXYZ(i * 2 + 1, cx, cy, cz);
    }
    lAttr.needsUpdate = true;
  }

  return {
    root,
    leftToggle,
    rightToggle,
    ripcordMesh,
    update: updateGeometry,
    getDeployProgress: () => currentDeploy,
    getLeftToggleWorldPos(out = new THREE.Vector3()) {
      return leftToggle ? leftToggle.getWorldPosition(out) : out;
    },
    getRightToggleWorldPos(out = new THREE.Vector3()) {
      return rightToggle ? rightToggle.getWorldPosition(out) : out;
    },
    getRipcordWorldPos(out = new THREE.Vector3()) {
      return ripcordMesh ? ripcordMesh.getWorldPosition(out) : out;
    },
  };
}
