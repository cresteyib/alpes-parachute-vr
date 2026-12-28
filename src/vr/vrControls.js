import * as THREE from 'three';

function createGloveMesh(side) {
  const group = new THREE.Group();
  const matSuit = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 });
  const matAccent = new THREE.MeshStandardMaterial({ color: 0xe85d26, roughness: 0.55 });
  const matPalm = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });

  // Dos de main + manchette
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.036, 0.115), matSuit);
  hand.position.set(0, -0.01, -0.02);
  group.add(hand);

  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, 0.1, 8), matAccent);
  wrist.rotation.x = Math.PI / 2;
  wrist.position.set(0, -0.012, 0.075);
  group.add(wrist);

  // Doigts articulés (se referment au squeeze/grip)
  const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.024, 0.065), matPalm);
  fingers.position.set(0, -0.018, -0.095);
  group.add(fingers);

  // Pouce
  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.022, 0.052), matPalm);
  thumb.position.set(side === 'left' ? 0.052 : -0.052, -0.016, -0.042);
  thumb.rotation.y = side === 'left' ? -0.45 : 0.45;
  group.add(thumb);

  return { group, fingers };
}

export function createVrControls(renderer, playerRig, camera) {
  const controllerSlots = [0, 1].map((idx) => {
    const ray = renderer.xr.getController(idx);
    const grip = renderer.xr.getControllerGrip(idx);
    const rayLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -4.5),
    ]);
    const rayLineMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
    });
    const rayLine = new THREE.Line(rayLineGeo, rayLineMat);
    rayLine.visible = false;
    ray.add(rayLine);

    playerRig.add(ray);
    playerRig.add(grip);

    const slot = {
      index: idx,
      ray,
      grip,
      rayLine,
      inputSource: null,
      handedness: idx === 0 ? 'left' : 'right',
      glove: null,
      prevTrigger: false,
      prevGrip: false,
      prevA: false,
      prevB: false,
      prevX: false,
      prevY: false,
      worldPos: new THREE.Vector3(),
      grabbingLeftToggle: false,
      grabbingRightToggle: false,
    };

    ray.addEventListener('connected', (event) => {
      slot.inputSource = event.data;
      slot.handedness = event.data.handedness || slot.handedness;
      if (!slot.glove) {
        slot.glove = createGloveMesh(slot.handedness);
        grip.add(slot.glove.group);
      }
      if (onHandConnected) onHandConnected(slot);
    });

    ray.addEventListener('disconnected', () => {
      slot.inputSource = null;
    });

    return slot;
  });

  let onHandConnected = null;

  // Contrôles PC clavier + souris
  const keys = new Set();
  let pcYaw = 0;
  let pcPitch = -0.14;
  let pointerDragging = false;
  let lastMouseX = 0;
  let lastMouseY = 0;
  let pcJustPressedOpenDoor = false;
  let pcJustPressedAction = false;
  let pcJustPressedMenu = false;
  let pcJustPressedRestart = false;

  const canvas = renderer.domElement;

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    if (!keys.has(code)) {
      if (code === 'KeyE') pcJustPressedOpenDoor = true;
      if (code === 'Space') pcJustPressedAction = true;
      if (code === 'KeyM' || code === 'Escape') pcJustPressedMenu = true;
      if (code === 'KeyR') pcJustPressedRestart = true;
    }
    keys.add(code);
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  canvas.addEventListener('mousedown', (e) => {
    if (renderer.xr.isPresenting) return;
    pointerDragging = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  });

  window.addEventListener('mouseup', () => {
    pointerDragging = false;
  });

  window.addEventListener('mousemove', (e) => {
    if (renderer.xr.isPresenting) return;
    if (document.pointerLockElement === canvas) {
      pcYaw -= e.movementX * 0.0028;
      pcPitch = THREE.MathUtils.clamp(pcPitch - e.movementY * 0.0028, -1.52, 1.52);
    } else if (pointerDragging) {
      const dx = e.clientX - lastMouseX;
      const dy = e.clientY - lastMouseY;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      pcYaw -= dx * 0.0055;
      pcPitch = THREE.MathUtils.clamp(pcPitch - dy * 0.0055, -1.52, 1.52);
    }
  });

  // Support tactile léger si testé sur mobile/tablette
  let lastTouch = null;
  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) lastTouch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }, { passive: true });
  canvas.addEventListener('touchmove', (e) => {
    if (e.touches.length === 1 && lastTouch && !renderer.xr.isPresenting) {
      const dx = e.touches[0].clientX - lastTouch.x;
      const dy = e.touches[0].clientY - lastTouch.y;
      lastTouch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      pcYaw -= dx * 0.005;
      pcPitch = THREE.MathUtils.clamp(pcPitch - dy * 0.005, -1.48, 1.48);
    }
  }, { passive: true });

  const raycaster = new THREE.Raycaster();
  const tempMat = new THREE.Matrix4();
  const tmpHandlePos = new THREE.Vector3();
  const tmpRipPos = new THREE.Vector3();
  const tmpLToggle = new THREE.Vector3();
  const tmpRToggle = new THREE.Vector3();

  function pulseHaptic(slot, intensity = 0.5, durationMs = 55) {
    try {
      const actuator = slot?.inputSource?.gamepad?.hapticActuators?.[0];
      if (actuator && typeof actuator.pulse === 'function') {
        actuator.pulse(intensity, durationMs);
      }
    } catch {
      // Certaines plateformes WebXR n'exposent pas les haptiques
    }
  }

  function pulseBoth(intensity = 0.5, durationMs = 60) {
    for (const s of controllerSlots) pulseHaptic(s, intensity, durationMs);
  }

  const output = {
    openDoorPressed: false,
    jumpPressed: false,
    deployPressed: false,
    menuPressed: false,
    restartPressed: false,
    steerX: 0,
    driveZ: 0,
    leftBrake: 0,
    rightBrake: 0,
  };

  function poll(phase, aircraft, parachute, vrMenu) {
    output.openDoorPressed = pcJustPressedOpenDoor;
    output.jumpPressed = false;
    output.deployPressed = false;
    output.menuPressed = pcJustPressedMenu;
    output.restartPressed = pcJustPressedRestart;
    output.steerX = 0;
    output.driveZ = 0;
    output.leftBrake = 0;
    output.rightBrake = 0;

    if (pcJustPressedAction) {
      if (phase === 'PLANE' && aircraft.isDoorOpen()) output.jumpPressed = true;
      else if (phase === 'PLANE' && !aircraft.isDoorOpen()) output.openDoorPressed = true;
      else if (phase === 'FREEFALL') output.deployPressed = true;
    }

    pcJustPressedOpenDoor = false;
    pcJustPressedAction = false;
    pcJustPressedMenu = false;
    pcJustPressedRestart = false;

    const isXr = renderer.xr.isPresenting;

    if (!isXr) {
      // Orientation caméra souris sur PC
      camera.rotation.order = 'YXZ';
      camera.rotation.y = pcYaw;
      camera.rotation.x = pcPitch;
      camera.rotation.z = 0;

      // Lecture clavier AZERTY + QWERTY
      const left = keys.has('KeyA') || keys.has('KeyQ') || keys.has('ArrowLeft');
      const right = keys.has('KeyD') || keys.has('ArrowRight');
      const forward = keys.has('KeyW') || keys.has('KeyZ') || keys.has('ArrowUp');
      const back = keys.has('KeyS') || keys.has('ArrowDown');
      const flare = keys.has('ShiftLeft') || keys.has('ShiftRight');

      if (phase === 'FREEFALL') {
        output.steerX = (right ? 1 : 0) - (left ? 1 : 0);
        output.driveZ = (forward ? 1 : 0) - (back ? 1 : 0);
      } else if (phase === 'CANOPY' || phase === 'DEPLOYING') {
        let lb = 0;
        let rb = 0;
        if (left) lb = 0.88;
        if (right) rb = 0.88;
        if (back || flare) {
          lb = Math.max(lb, 0.92);
          rb = Math.max(rb, 0.92);
        }
        output.leftBrake = lb;
        output.rightBrake = rb;
      }
      return output;
    }

    // Mode Meta Quest 3 (WebXR)
    const showLaserForMenu = vrMenu && vrMenu.isOpen();
    let leftSlot = controllerSlots.find((s) => s.handedness === 'left') || controllerSlots[0];
    let rightSlot = controllerSlots.find((s) => s.handedness === 'right') || controllerSlots[1];

    if (aircraft) aircraft.getDoorHandleWorldPos(tmpHandlePos);
    if (parachute) {
      parachute.getRipcordWorldPos(tmpRipPos);
      parachute.getLeftToggleWorldPos(tmpLToggle);
      parachute.getRightToggleWorldPos(tmpRToggle);
    }

    let menuHovered = false;

    for (const slot of controllerSlots) {
      slot.grip.getWorldPosition(slot.worldPos);
      const gp = slot.inputSource?.gamepad;
      const triggerVal = gp?.buttons?.[0]?.value ?? 0;
      const gripVal = gp?.buttons?.[1]?.value ?? 0;
      const triggerDown = triggerVal > 0.55;
      const gripDown = gripVal > 0.55;
      const triggerEdge = triggerDown && !slot.prevTrigger;
      const gripEdge = gripDown && !slot.prevGrip;

      // Boutons Meta Quest Touch Plus : A/X = index 4, B/Y = index 5
      const btn4 = gp?.buttons?.[4]?.pressed ?? false;
      const btn5 = gp?.buttons?.[5]?.pressed ?? false;
      const stickX = gp?.axes?.[2] ?? 0;
      const stickY = gp?.axes?.[3] ?? 0;

      // Animation des doigts de gant
      if (slot.glove) {
        const curl = Math.max(triggerVal, gripVal);
        slot.glove.fingers.rotation.x = -curl * 0.95;
      }

      // Afficher le rayon uniquement dans l'avion ou lorsque le menu VR est ouvert
      slot.rayLine.visible = showLaserForMenu || phase === 'PLANE';

      // Interaction laser avec le menu 3D VR
      if (showLaserForMenu) {
        tempMat.identity().extractRotation(slot.ray.matrixWorld);
        raycaster.ray.origin.setFromMatrixPosition(slot.ray.matrixWorld);
        raycaster.ray.direction.set(0, 0, -1).applyMatrix4(tempMat);
        const action = vrMenu.intersect(raycaster, triggerEdge);
        if (action) {
          menuHovered = true;
          if (action.clicked) pulseHaptic(slot, 0.45, 35);
        }
      }

      const isLeft = slot.handedness === 'left';
      if (isLeft) {
        const xEdge = btn4 && !slot.prevX;
        if (xEdge) output.menuPressed = true;
        slot.prevX = btn4;
        const yEdge = btn5 && !slot.prevY;
        if (yEdge && phase === 'FREEFALL') output.deployPressed = true;
        slot.prevY = btn5;
      } else {
        const aEdge = btn4 && !slot.prevA;
        const bEdge = btn5 && !slot.prevB;
        if (aEdge && !showLaserForMenu) {
          if (phase === 'PLANE') {
            if (!aircraft.isDoorOpen()) output.openDoorPressed = true;
            else output.jumpPressed = true;
          }
        }
        if (bEdge && phase === 'FREEFALL' && !showLaserForMenu) {
          output.deployPressed = true;
        }
        slot.prevA = btn4;
        slot.prevB = btn5;
      }

      // Contrôles contextuels par phase
      if (!showLaserForMenu && phase === 'PLANE') {
        const distHandle = slot.worldPos.distanceTo(tmpHandlePos);
        if ((gripEdge || triggerEdge) && distHandle < 0.42 && !aircraft.isDoorOpen()) {
          output.openDoorPressed = true;
          pulseHaptic(slot, 0.75, 90);
        } else if (triggerEdge && !aircraft.isDoorOpen()) {
          // Pointer avec le laser et cliquer sur la porte
          tempMat.identity().extractRotation(slot.ray.matrixWorld);
          raycaster.ray.origin.setFromMatrixPosition(slot.ray.matrixWorld);
          raycaster.ray.direction.set(0, 0, -1).applyMatrix4(tempMat);
          const hits = raycaster.intersectObjects([aircraft.doorHandle, aircraft.doorBadge], false);
          if (hits.length > 0) {
            output.openDoorPressed = true;
            pulseHaptic(slot, 0.75, 90);
          }
        } else if (triggerEdge && aircraft.isDoorOpen()) {
          output.jumpPressed = true;
          pulseHaptic(slot, 0.6, 80);
        }
        // Pousser le stick vers l'avant quand la porte est ouverte pour sauter
        if (aircraft.isDoorOpen() && stickY < -0.72) {
          output.jumpPressed = true;
        }
      }

      if (!showLaserForMenu && phase === 'FREEFALL') {
        // Saisir la poignée rouge ventrale ou presser Gâchette droite
        const distRip = slot.worldPos.distanceTo(tmpRipPos);
        if ((gripEdge || triggerEdge) && distRip < 0.34) {
          output.deployPressed = true;
          pulseHaptic(slot, 0.9, 120);
        } else if (!isLeft && triggerEdge) {
          output.deployPressed = true;
          pulseHaptic(slot, 0.9, 120);
        }
        if (Math.abs(stickX) > 0.14) output.steerX += stickX;
        if (Math.abs(stickY) > 0.14) output.driveZ += -stickY;
      }

      if (!showLaserForMenu && (phase === 'CANOPY' || phase === 'DEPLOYING')) {
        if (isLeft) {
          let pull = triggerVal;
          // Prise naturelle des poignées jaunes flottantes
          if (gripDown && (slot.grabbingLeftToggle || slot.worldPos.distanceTo(tmpLToggle) < 0.45)) {
            slot.grabbingLeftToggle = true;
            const localY = slot.grip.position.y;
            pull = Math.max(pull, THREE.MathUtils.clamp((1.48 - localY) / 0.42, 0, 1));
          } else {
            slot.grabbingLeftToggle = false;
          }
          // Assistance stick pour un confort maximal
          if (stickX < -0.15) pull = Math.max(pull, -stickX);
          if (stickY > 0.15) pull = Math.max(pull, stickY);
          output.leftBrake = Math.max(output.leftBrake, pull);
        } else {
          let pull = triggerVal;
          if (gripDown && (slot.grabbingRightToggle || slot.worldPos.distanceTo(tmpRToggle) < 0.45)) {
            slot.grabbingRightToggle = true;
            const localY = slot.grip.position.y;
            pull = Math.max(pull, THREE.MathUtils.clamp((1.48 - localY) / 0.42, 0, 1));
          } else {
            slot.grabbingRightToggle = false;
          }
          if (stickX > 0.15) pull = Math.max(pull, stickX);
          if (stickY > 0.15) pull = Math.max(pull, stickY);
          output.rightBrake = Math.max(output.rightBrake, pull);
        }
      }

      slot.prevTrigger = triggerDown;
      slot.prevGrip = gripDown;
    }

    // Inclinaison intuitive des mains en chute libre (façon wingsuit / ventre plat)
    if (!showLaserForMenu && phase === 'FREEFALL' && leftSlot && rightSlot) {
      const handDiffY = leftSlot.grip.position.y - rightSlot.grip.position.y;
      output.steerX = THREE.MathUtils.clamp(output.steerX + handDiffY * 2.2, -1, 1);
      output.driveZ = THREE.MathUtils.clamp(output.driveZ, -1, 1);
    }

    if (showLaserForMenu && !menuHovered) {
      vrMenu.clearHover();
    }

    return output;
  }

  return {
    controllerSlots,
    poll,
    pulseBoth,
    setOnHandConnected(cb) {
      onHandConnected = cb;
    },
    resetPcLook(yaw = 0, pitch = -0.12) {
      pcYaw = yaw;
      pcPitch = pitch;
    },
    getPcYaw: () => pcYaw,
  };
}
