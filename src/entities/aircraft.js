import * as THREE from 'three';
import { WORLD_CONFIG } from '../config.js';

function createDoorBadgeTexture(text, bgColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(12, 16, 488, 96, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 65);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createAircraft(scene) {
  const root = new THREE.Group();
  root.name = 'alpine-jump-plane';

  // Orientation locale : -Z = nez de l'avion, +Z = queue, +X = porte droite ouverte vers le vide
  const matHull = new THREE.MeshStandardMaterial({ color: 0xecf1f6, roughness: 0.42, metalness: 0.25 });
  const matStripe = new THREE.MeshStandardMaterial({ color: 0xe85d26, roughness: 0.45, metalness: 0.15 });
  const matAccentBlue = new THREE.MeshStandardMaterial({ color: 0x0e4f82, roughness: 0.45, metalness: 0.2 });
  const matCabinWall = new THREE.MeshStandardMaterial({ color: 0x8696a6, roughness: 0.68, metalness: 0.22 });
  const matFloor = new THREE.MeshStandardMaterial({ color: 0x38434f, roughness: 0.82, metalness: 0.24 });
  const matYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42, metalness: 0.1 });
  const matBench = new THREE.MeshStandardMaterial({ color: 0x45586b, roughness: 0.82 });
  const matDark = new THREE.MeshStandardMaterial({ color: 0x26313e, roughness: 0.48, metalness: 0.4 });
  const matGlass = new THREE.MeshStandardMaterial({
    color: 0xc2e4ff,
    transparent: true,
    opacity: 0.18,
    roughness: 0.08,
    metalness: 0.35,
    side: THREE.DoubleSide,
  });

  // Éclairage intérieur chaleureux réaliste de la cabine
  const cabinLight = new THREE.PointLight(0xfff1d6, 3.2, 8.5, 1.4);
  cabinLight.position.set(0, 1.75, -0.35);
  root.add(cabinLight);

  // Plancher principal de cabine (largeur 2.2 m, longueur 6.4 m)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.16, 6.4), matFloor);
  floor.position.set(0, -0.08, 0.2);
  root.add(floor);

  // Bande jaune de sécurité au bord de la porte (+X)
  const caution = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 1.85), matYellow);
  caution.position.set(1.06, 0.01, -0.25);
  root.add(caution);

  // Plafond de cabine
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.14, 6.4), matHull);
  ceiling.position.set(0, 2.08, 0.2);
  root.add(ceiling);

  // Paroi gauche (-X) avec deux grandes fenêtres panoramiques
  const leftBottom = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.78, 6.4), matCabinWall);
  leftBottom.position.set(-1.14, 0.39, 0.2);
  root.add(leftBottom);
  const leftTop = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 6.4), matCabinWall);
  leftTop.position.set(-1.14, 1.82, 0.2);
  root.add(leftTop);
  for (const zPos of [-2.7, -0.7, 1.2, 3.1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 0.35), matCabinWall);
    pillar.position.set(-1.14, 1.2, zPos);
    root.add(pillar);
  }
  const leftWindow = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.86), matGlass);
  leftWindow.rotation.y = Math.PI / 2;
  leftWindow.position.set(-1.14, 1.2, 0.2);
  root.add(leftWindow);

  // Paroi droite (+X) découpée pour une large porte de saut (z de -1.15 à +0.75)
  const rightFront = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.08, 1.85), matCabinWall);
  rightFront.position.set(1.14, 1.04, -2.08);
  root.add(rightFront);
  const rightBack = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.08, 2.65), matCabinWall);
  rightBack.position.set(1.14, 1.04, 2.08);
  root.add(rightBack);
  const rightHeader = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 1.95), matHull);
  rightHeader.position.set(1.14, 1.95, -0.2);
  root.add(rightHeader);

  // Arceaux structuraux aluminium (renforce la sensation d'avion réaliste)
  for (const zRib of [-2.4, -1.2, 0.8, 2.0, 3.2]) {
    const ribTop = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.09, 0.09), matDark);
    ribTop.position.set(0, 1.98, zRib);
    root.add(ribTop);
  }

  // Banquettes latérales de parachutistes
  const leftBench = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 4.6), matBench);
  leftBench.position.set(-0.88, 0.48, 0.5);
  root.add(leftBench);
  const rightBench = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 2.1), matBench);
  rightBench.position.set(0.88, 0.48, 2.0);
  root.add(rightBench);

  // Cloison avant du cockpit avec vitres panoramiques vers le nez & montagnes
  const bulkheadBottom = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.96, 0.14), matDark);
  bulkheadBottom.position.set(0, 0.48, -2.95);
  root.add(bulkheadBottom);
  const cockpitScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.34),
    new THREE.MeshBasicMaterial({ color: 0x0ea5e9 })
  );
  cockpitScreen.position.set(0, 0.72, -2.86);
  root.add(cockpitScreen);

  // Nez effilé de l'avion
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.32, 2.7, 10), matHull);
  nose.rotation.x = -Math.PI / 2;
  nose.position.set(0, 0.95, -4.3);
  root.add(nose);
  const noseCap = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.9, 10), matStripe);
  noseCap.rotation.x = -Math.PI / 2;
  noseCap.position.set(0, 0.95, -5.25);
  root.add(noseCap);

  // Queue + dérive verticale livrée Alpes françaises
  const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 1.28, 5.2, 8), matHull);
  tailBoom.rotation.x = Math.PI / 2;
  tailBoom.position.set(0, 1.05, 5.95);
  root.add(tailBoom);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.8, 1.9), matAccentBlue);
  fin.position.set(0, 2.6, 7.6);
  fin.rotation.x = -0.22;
  root.add(fin);
  const finStripe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.52, 1.92), matStripe);
  finStripe.position.set(0, 2.35, 7.55);
  finStripe.rotation.x = -0.22;
  root.add(finStripe);

  const hStab = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.14, 1.25), matHull);
  hStab.position.set(0, 1.38, 7.8);
  root.add(hStab);

  // Ailes hautes haubanées (visibles par la porte ouverte !)
  const wing = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.24, 2.15), matHull);
  wing.position.set(0, 2.18, -0.95);
  root.add(wing);
  const wingTipL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.26, 2.18), matStripe);
  wingTipL.position.set(-8.1, 2.18, -0.95);
  root.add(wingTipL);
  const wingTipR = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.26, 2.18), matStripe);
  wingTipR.position.set(8.1, 2.18, -0.95);
  root.add(wingTipR);

  // Haubans de structure d'aile
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.8, 6), matDark);
    strut.position.set(side * 2.75, 1.15, -0.95);
    strut.rotation.z = side * -1.04;
    root.add(strut);
  }

  // Twin turbopropulseurs + hélices translucides animées
  const propDiscs = [];
  for (const side of [-1, 1]) {
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 2.5, 10), matHull);
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(side * 3.2, 1.9, -1.65);
    root.add(nacelle);
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.55, 8), matStripe);
    spinner.rotation.x = -Math.PI / 2;
    spinner.position.set(side * 3.2, 1.9, -3.1);
    root.add(spinner);

    const propGroup = new THREE.Group();
    propGroup.position.set(side * 3.2, 1.9, -3.0);
    const bladeGeo = new THREE.BoxGeometry(0.14, 2.35, 0.04);
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(bladeGeo, matDark);
      blade.rotation.z = (b / 3) * Math.PI * 2;
      propGroup.add(blade);
    }
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(1.22, 20),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
    );
    propGroup.add(disc);
    root.add(propGroup);
    propDiscs.push(propGroup);
  }

  // Lumière de saut au-dessus de la porte (ROUGE -> VERT quand la porte s'ouvre)
  const jumpLightMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const jumpLight = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.48), jumpLightMat);
  jumpLight.position.set(1.06, 1.88, -0.2);
  root.add(jumpLight);

  // Porte coulissante interactive avec vraie fenêtre panoramique découpée (+X)
  const doorGroup = new THREE.Group();
  doorGroup.position.set(1.22, 0.96, -0.2);

  // Panneau bas plein + bande orange + montants autour d'une vraie ouverture vitrée
  const doorBottom = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.82, 1.92), matHull);
  doorBottom.position.y = -0.5;
  doorGroup.add(doorBottom);
  const doorStripe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 1.94), matStripe);
  doorStripe.position.y = -0.42;
  doorGroup.add(doorStripe);
  const doorTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 1.92), matHull);
  doorTop.position.y = 0.78;
  doorGroup.add(doorTop);
  const doorFront = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.34), matHull);
  doorFront.position.set(0, 0.28, -0.79);
  doorGroup.add(doorFront);
  const doorRear = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.34), matHull);
  doorRear.position.set(0, 0.28, 0.79);
  doorGroup.add(doorRear);

  const doorWindow = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.74), matGlass);
  doorWindow.rotation.y = Math.PI / 2;
  doorWindow.position.set(0, 0.28, 0);
  doorGroup.add(doorWindow);

  // Poignée jaune haute visibilité (masquée automatiquement une fois la porte coulissée)
  const handleMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.4,
    roughness: 0.3,
  });
  const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.08), handleMat);
  doorHandle.position.set(-0.08, -0.06, -0.62);
  doorGroup.add(doorHandle);
  root.add(doorGroup);

  // Panneau flottant interactif placé au-dessus de l'encadrement pour ne pas boucher la vue
  const badgeTexClosed = createDoorBadgeTexture('OUVRIR LA PORTE', '#facc15');
  const badgeTexOpen = createDoorBadgeTexture('SAUTER !', '#4ade80');
  const badgeMat = new THREE.MeshBasicMaterial({
    map: badgeTexClosed,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const doorBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.16), badgeMat);
  doorBadge.position.set(0.98, 1.72, -0.2);
  doorBadge.rotation.y = -Math.PI / 2;
  root.add(doorBadge);

  scene.add(root);

  let doorOpen = false;
  let doorSlide = 0; // 0 = fermée, 1 = coulissée vers l'arrière
  let flightTime = 0;
  let hasPlayerJumped = false;
  const cruiseVel = new THREE.Vector3();
  const baseStart = new THREE.Vector3(-420, WORLD_CONFIG.planeCruiseAltitude, -1120);
  const baseYaw = -0.35; // Survole vers la vallée du Lac d'Émeraude

  function resetForMode(modeId, activeDz) {
    doorOpen = false;
    doorSlide = 0;
    flightTime = 0;
    hasPlayerJumped = false;
    doorGroup.position.z = -0.2;
    jumpLightMat.color.setHex(0xef4444);
    badgeMat.map = badgeTexClosed;
    badgeMat.needsUpdate = true;
    doorBadge.visible = true;

    if (modeId === 'race') {
      baseStart.set(-60, WORLD_CONFIG.planeCruiseAltitude, -1180);
      root.position.copy(baseStart);
      root.rotation.set(0, Math.PI, 0); // Avance vers +Z à travers la chaîne de portails
    } else if (activeDz) {
      // Axe d'approche scénique passant au-dessus de la DZ choisie avec montagnes en panorama
      const approachAngle = activeDz.id === 'col' ? -2.35 : activeDz.id === 'sapins' ? -2.85 : -2.65;
      const dist = 1080;
      baseStart.set(
        activeDz.x - Math.sin(approachAngle) * dist,
        WORLD_CONFIG.planeCruiseAltitude,
        activeDz.z - Math.cos(approachAngle) * dist
      );
      root.position.copy(baseStart);
      root.rotation.set(0, approachAngle, 0);
    } else {
      root.position.copy(baseStart);
      root.rotation.set(0, baseYaw, 0);
    }

    // Vecteur vitesse avant (-Z local)
    cruiseVel.set(0, 0, -WORLD_CONFIG.planeSpeed).applyEuler(root.rotation);
  }

  return {
    root,
    doorHandle,
    doorBadge,
    resetForMode,
    isDoorOpen: () => doorOpen,
    setPlayerJumped() {
      hasPlayerJumped = true;
      doorBadge.visible = false;
    },
    openDoor() {
      if (doorOpen) return false;
      doorOpen = true;
      jumpLightMat.color.setHex(0x22c55e);
      badgeMat.map = badgeTexOpen;
      badgeMat.needsUpdate = true;
      return true;
    },
    getVelocity(out = new THREE.Vector3()) {
      return out.copy(cruiseVel);
    },
    getDoorHandleWorldPos(out = new THREE.Vector3()) {
      return doorHandle.getWorldPosition(out);
    },
    getCabinSpawnPose(outPos, outQuat) {
      // Position debout face à la porte ouverte (+X) avec vue spectaculaire sur les sommets
      const local = new THREE.Vector3(-0.08, 0.02, -0.2);
      outPos.copy(local).applyMatrix4(root.matrixWorld);
      outQuat.setFromEuler(new THREE.Euler(0, root.rotation.y - Math.PI / 2, 0));
    },
    getJumpExitWorldPos(out = new THREE.Vector3()) {
      const local = new THREE.Vector3(1.65, 0.25, -0.2);
      return out.copy(local).applyMatrix4(root.matrixWorld);
    },
    update(dt) {
      flightTime += dt;

      // Avance de croisière réaliste (légère mise en virage une fois que le joueur a sauté)
      if (hasPlayerJumped) {
        root.rotation.y += dt * 0.085;
        root.rotation.z = THREE.MathUtils.lerp(root.rotation.z, -0.22, dt * 1.4);
      } else {
        root.rotation.z = Math.sin(flightTime * 0.65) * 0.018;
      }

      cruiseVel.set(0, 0, -WORLD_CONFIG.planeSpeed).applyEuler(root.rotation);
      root.position.addScaledVector(cruiseVel, dt);
      root.position.y += Math.sin(flightTime * 1.4) * 0.08;

      // Animation glissement de porte
      const targetSlide = doorOpen ? 1 : 0;
      doorSlide = THREE.MathUtils.lerp(doorSlide, targetSlide, Math.min(1, dt * 3.8));
      doorGroup.position.z = -0.2 + doorSlide * 1.96;
      doorHandle.visible = doorSlide < 0.22;

      // Rotation des hélices turbopropulseurs
      for (let i = 0; i < propDiscs.length; i++) {
        propDiscs[i].rotation.z += dt * 42 * (i === 0 ? 1 : -1);
      }

      // Clignotement doux de la lumière verte une fois ouverte
      if (doorOpen) {
        const pulse = 0.6 + Math.sin(flightTime * 6) * 0.4;
        jumpLightMat.color.setRGB(0.1 * pulse, 0.95 * pulse + 0.05, 0.35 * pulse);
      }

      // Pulsation légère du badge interactif
      if (doorBadge.visible) {
        const s = 1 + Math.sin(flightTime * 4) * 0.04;
        doorBadge.scale.set(s, s, 1);
      }

      root.updateMatrixWorld(true);
    },
  };
}
