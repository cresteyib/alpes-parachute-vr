import * as THREE from 'three';
import { DROPZONES, GAME_MODES, RACE_GATES } from './config.js';
import { createTerrain } from './world/terrain.js';
import { createWater } from './world/water.js';
import { createForest } from './world/foliage.js';
import { createClouds } from './world/clouds.js';
import { createWeatherSystem } from './world/weather.js';
import { createLandmarks } from './world/landmarks.js';
import { createAircraft } from './entities/aircraft.js';
import { createParachute } from './entities/parachute.js';
import { createAiSkydivers } from './entities/aiSkydivers.js';
import { createSkydivingPhysics } from './physics/skydivingPhysics.js';
import { createVrControls } from './vr/vrControls.js';
import { createWristAltimeter } from './vr/wristAltimeter.js';
import { createVrMenu } from './vr/vrMenu.js';
import { createSoundEngine } from './audio/soundEngine.js';

// Éléments DOM
const canvas = document.getElementById('game-canvas');
const overlay = document.getElementById('overlay');
const enterVrBtn = document.getElementById('enter-vr-btn');
const playPcBtn = document.getElementById('play-pc-btn');
const vrStatusEl = document.getElementById('vr-status');
const hud = document.getElementById('hud');
const cloudMistEl = document.getElementById('cloud-mist');
const comfortVigEl = document.getElementById('comfort-vignette');

const hudAltAgl = document.getElementById('hud-alt-agl');
const hudAltAsl = document.getElementById('hud-alt-asl');
const hudSpeed = document.getElementById('hud-speed');
const hudVSpeed = document.getElementById('hud-vspeed');
const hudDzArrow = document.getElementById('hud-dz-arrow');
const hudDzName = document.getElementById('hud-dz-name');
const hudDzDist = document.getElementById('hud-dz-dist');
const hudWindArrow = document.getElementById('hud-wind-arrow');
const hudWindText = document.getElementById('hud-wind-text');
const hudRacePanel = document.getElementById('hud-race-panel');
const hudRaceRank = document.getElementById('hud-race-rank');
const hudRaceGates = document.getElementById('hud-race-gates');
const hudPrompt = document.getElementById('hud-prompt');
const hudAltWarn = document.getElementById('hud-alt-warn');
const hudMenuBtn = document.getElementById('hud-menu-btn');
const hudRestartBtn = document.getElementById('hud-restart-btn');

const resultsModal = document.getElementById('results-modal');
const resModeLabel = document.getElementById('results-mode-label');
const resTitle = document.getElementById('results-title');
const resDistance = document.getElementById('res-distance');
const resScore = document.getElementById('res-score');
const resMaxSpeed = document.getElementById('res-maxspeed');
const resTime = document.getElementById('res-time');
const resStandings = document.getElementById('res-race-standings');
const resNote = document.getElementById('res-note');
const resReplayBtn = document.getElementById('res-replay-btn');
const resMenuBtn = document.getElementById('res-menu-btn');

// Renderer WebXR optimisé Meta Quest 3 (72–90 FPS)
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.15, 12000);
const playerRig = new THREE.Group();
playerRig.name = 'player-rig';
playerRig.add(camera);
scene.add(playerRig);

// Brume nuageuse & vignette de confort 3D attachées à la caméra pour rendu stéréo VR
const vrMistMat = new THREE.MeshBasicMaterial({
  color: 0xe6eff6,
  transparent: true,
  opacity: 0,
  depthTest: false,
  depthWrite: false,
});
const vrMistPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.0), vrMistMat);
vrMistPlane.position.set(0, 0, -0.22);
vrMistPlane.renderOrder = 999;
camera.add(vrMistPlane);

const vrVignetteCanvas = document.createElement('canvas');
vrVignetteCanvas.width = 256;
vrVignetteCanvas.height = 256;
const vCtx = vrVignetteCanvas.getContext('2d');
const vGrad = vCtx.createRadialGradient(128, 128, 56, 128, 128, 128);
vGrad.addColorStop(0, 'rgba(0,0,0,0)');
vGrad.addColorStop(0.75, 'rgba(6,12,20,0.45)');
vGrad.addColorStop(1, 'rgba(6,12,20,0.94)');
vCtx.fillStyle = vGrad;
vCtx.fillRect(0, 0, 256, 256);
const vrVignetteTex = new THREE.CanvasTexture(vrVignetteCanvas);
const vrVignetteMat = new THREE.MeshBasicMaterial({
  map: vrVignetteTex,
  transparent: true,
  opacity: 0,
  depthTest: false,
  depthWrite: false,
});
const vrVignettePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), vrVignetteMat);
vrVignettePlane.position.set(0, 0, -0.21);
vrVignettePlane.renderOrder = 998;
camera.add(vrVignettePlane);

// État global de la partie
const gameState = {
  playing: false,
  modeId: 'free',
  dzId: 'lac',
  weatherId: 'sunny',
  comfortVignette: true,
  gatesPassed: 0,
  pendingVrMenuTimer: -1,
};

// Construction du monde alpin et des systèmes
const weatherSystem = createWeatherSystem(scene, gameState.weatherId);
createTerrain(scene);
const water = createWater(scene);
createForest(scene);
const clouds = createClouds(scene);
const landmarks = createLandmarks(scene);
const aircraft = createAircraft(scene);
const playerParachute = createParachute(playerRig, {
  primaryColor: '#e85d26',
  secondaryColor: '#f8fafc',
  accentColor: '#0284c7',
  isPlayer: true,
});
const aiSkydivers = createAiSkydivers(scene);
const physics = createSkydivingPhysics();
const vrControls = createVrControls(renderer, playerRig, camera);
const wristAltimeter = createWristAltimeter();
const soundEngine = createSoundEngine();

const vrMenu = createVrMenu(scene, {
  onSelectMode: (id) => {
    setMode(id);
    startJump();
  },
  onSelectDz: (id) => {
    setDz(id);
    startJump();
  },
  onSelectWeather: (id) => {
    setWeather(id);
  },
  onToggleComfort: () => {
    gameState.comfortVignette = !gameState.comfortVignette;
    vrMenu.syncState({ comfortVignette: gameState.comfortVignette });
  },
  onReplay: () => {
    vrMenu.close();
    startJump();
  },
});

vrControls.setOnHandConnected((slot) => {
  if (slot.handedness === 'left') {
    wristAltimeter.attachTo(slot.grip);
  }
});

// Synchronisation des sélecteurs HTML
function syncDomSelectors() {
  document.querySelectorAll('#mode-selector [data-mode]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === gameState.modeId);
  });
  document.querySelectorAll('#weather-selector [data-weather]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.weather === gameState.weatherId);
  });
  document.querySelectorAll('#dz-selector [data-dz]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.dz === gameState.dzId);
  });
}

function setMode(modeId) {
  if (!GAME_MODES[modeId]) return;
  gameState.modeId = modeId;
  if (modeId === 'race') gameState.dzId = 'lac';
  landmarks.setModeVisuals(gameState.modeId, gameState.dzId, gameState.gatesPassed);
  syncDomSelectors();
  vrMenu.syncState({ modeId: gameState.modeId, dzId: gameState.dzId });
}

function setDz(dzId) {
  if (!DROPZONES[dzId]) return;
  gameState.dzId = dzId;
  landmarks.setModeVisuals(gameState.modeId, gameState.dzId, gameState.gatesPassed);
  syncDomSelectors();
  vrMenu.syncState({ dzId: gameState.dzId });
}

function setWeather(weatherId) {
  gameState.weatherId = weatherId;
  weatherSystem.applyPreset(weatherId);
  syncDomSelectors();
  vrMenu.syncState({ weatherId: gameState.weatherId });
}

function getActiveDz() {
  return DROPZONES[gameState.dzId] || DROPZONES.lac;
}

function getRaceStandings() {
  const nextGate = gameState.gatesPassed < RACE_GATES.length ? RACE_GATES[gameState.gatesPassed] : getActiveDz();
  return aiSkydivers.getStandings({
    name: 'Toi',
    color: '#e85d26',
    gatesPassed: gameState.gatesPassed,
    finished: physics.state.phase === 'LANDED',
    finishTime: physics.state.phase === 'LANDED' ? physics.state.jumpTime : null,
    distanceToNextGate: Math.hypot(
      physics.state.position.x - nextGate.x,
      physics.state.position.z - nextGate.z
    ),
    isPlayer: true,
  });
}

function getPlayerRaceInfo() {
  const standings = getRaceStandings();
  const rank = standings.findIndex((s) => s.isPlayer) + 1;
  return { rank, gatesPassed: gameState.gatesPassed, standings };
}

function startJump() {
  const dz = getActiveDz();
  gameState.playing = true;
  gameState.gatesPassed = 0;
  gameState.pendingVrMenuTimer = -1;

  aircraft.resetForMode(gameState.modeId, dz);
  aircraft.update(0.016);
  physics.reset(aircraft);
  playerParachute.update(0, 0, 0, 0, 0);

  landmarks.setModeVisuals(gameState.modeId, gameState.dzId, 0);
  aiSkydivers.setActive(gameState.modeId === 'race', aircraft);

  // Aligne le joueur debout face à la porte ouverte de l'avion
  playerRig.position.copy(physics.state.position);
  playerRig.rotation.set(0, physics.state.yaw, 0);
  camera.position.set(0, renderer.xr.isPresenting ? 0 : 1.66, 0);
  vrControls.resetPcLook(0, -0.14);

  overlay.classList.add('hidden');
  resultsModal.classList.add('hidden');
  vrMenu.close();
  vrMenu.syncState({ results: null });
  hud.classList.toggle('hidden', renderer.xr.isPresenting);
  hudRacePanel.classList.toggle('hidden', gameState.modeId !== 'race');
  hudDzName.textContent = dz.name;
}

function returnToMenu() {
  gameState.playing = false;
  if (document.pointerLockElement === canvas && document.exitPointerLock) {
    document.exitPointerLock();
  }
  resultsModal.classList.add('hidden');
  hud.classList.add('hidden');
  overlay.classList.remove('hidden');
}

function formatDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function showPcResults(r) {
  resModeLabel.textContent = GAME_MODES[r.modeId]?.label || 'Saut Alpin';
  resTitle.textContent = r.grade;
  resDistance.textContent = `${r.distanceMeters} m`;
  resScore.textContent = `${r.totalScore.toLocaleString('fr-FR')} pts`;
  resMaxSpeed.textContent = `${r.maxSpeedKmh} km/h`;
  resTime.textContent = formatDuration(r.durationSec);

  const notes = [`Contact sol : ${r.touchdownSpeedMs} m/s · Record : ${r.bestScore.toLocaleString('fr-FR')} pts`];
  if (r.aadTriggered) notes.push('(Ouverture de sécurité AAD déclenchée : -200 pts)');
  resNote.textContent = notes.join(' ');

  if (r.modeId === 'race') {
    const standings = getRaceStandings();
    resStandings.innerHTML = standings
      .map(
        (s, idx) =>
          `<div class="race-row ${s.isPlayer ? 'is-player' : ''}">
            <span>${idx + 1}. ${s.name}</span>
            <span>${s.gatesPassed}/${RACE_GATES.length} portails${s.finishTime != null ? ` · ${formatDuration(Math.round(s.finishTime))}` : ''}</span>
          </div>`
      )
      .join('');
    resStandings.classList.remove('hidden');
  } else {
    resStandings.classList.add('hidden');
  }

  resultsModal.classList.remove('hidden');
}

function handlePhysicsEvent(eventType, payload) {
  if (eventType === 'deploy') {
    soundEngine.playDeployWhoosh();
    vrControls.pulseBoth(0.85, 160);
  } else if (eventType === 'landed') {
    soundEngine.playTouchdown();
    vrControls.pulseBoth(0.7, 130);
    if (document.pointerLockElement === canvas && document.exitPointerLock) {
      document.exitPointerLock();
    }
    if (renderer.xr.isPresenting) {
      vrMenu.syncState({ results: payload });
      gameState.pendingVrMenuTimer = 1.4;
    } else {
      showPcResults(payload);
    }
  }
}

// Vérification support WebXR pour Meta Quest 3
async function checkWebXrSupport() {
  if (!navigator.xr) {
    vrStatusEl.textContent = 'WebXR indisponible sur ce navigateur. Ouvre ce lien dans le navigateur Meta Quest 3 pour jouer en VR.';
    vrStatusEl.classList.add('warn');
    enterVrBtn.disabled = true;
    return;
  }
  try {
    const supported = await navigator.xr.isSessionSupported('immersive-vr');
    if (supported) {
      vrStatusEl.textContent = 'Casque VR WebXR détecté — prêt pour Meta Quest 3 !';
      vrStatusEl.classList.add('ready');
      enterVrBtn.disabled = false;
    } else {
      vrStatusEl.textContent = 'Aucun casque VR actif détecté (utilise le mode PC ici, ou ouvre ce lien dans Meta Quest 3).';
      vrStatusEl.classList.add('warn');
      enterVrBtn.disabled = true;
    }
  } catch {
    vrStatusEl.textContent = 'Mode PC actif (WebXR non détecté dans ce contexte).';
    enterVrBtn.disabled = true;
  }
}

async function enterVrSession() {
  soundEngine.unlock();
  if (!navigator.xr) return;
  try {
    const session = await navigator.xr.requestSession('immersive-vr', {
      optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
    });
    session.addEventListener('end', () => {
      vrMenu.close();
      vrMistMat.opacity = 0;
      vrVignetteMat.opacity = 0;
      if (gameState.playing) {
        hud.classList.remove('hidden');
        camera.position.set(0, 1.66, 0);
      } else {
        overlay.classList.remove('hidden');
      }
    });
    await renderer.xr.setSession(session);
    hud.classList.add('hidden');
    startJump();
  } catch (err) {
    vrStatusEl.textContent = `Impossible de démarrer la session VR : ${err.message || err}`;
    vrStatusEl.classList.add('warn');
  }
}

// Câblage des événements UI
document.querySelectorAll('#mode-selector [data-mode]').forEach((btn) => {
  btn.addEventListener('click', () => setMode(btn.dataset.mode));
});
document.querySelectorAll('#weather-selector [data-weather]').forEach((btn) => {
  btn.addEventListener('click', () => setWeather(btn.dataset.weather));
});
document.querySelectorAll('#dz-selector [data-dz]').forEach((btn) => {
  btn.addEventListener('click', () => setDz(btn.dataset.dz));
});
enterVrBtn.addEventListener('click', enterVrSession);
playPcBtn.addEventListener('click', () => {
  soundEngine.unlock();
  startJump();
});
hudMenuBtn.addEventListener('click', returnToMenu);
hudRestartBtn.addEventListener('click', startJump);
resReplayBtn.addEventListener('click', startJump);
resMenuBtn.addEventListener('click', returnToMenu);

window.addEventListener('resize', () => {
  if (renderer.xr.isPresenting) return;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Vérification des portails en mode Course Aérienne
function checkRaceGates() {
  if (gameState.modeId !== 'race' || gameState.gatesPassed >= RACE_GATES.length) return;
  const g = RACE_GATES[gameState.gatesPassed];
  const d = Math.hypot(
    physics.state.position.x - g.x,
    physics.state.position.y - g.y,
    physics.state.position.z - g.z
  );
  if (d < g.radius + 12) {
    soundEngine.playGateChime(gameState.gatesPassed);
    vrControls.pulseBoth(0.6, 80);
    gameState.gatesPassed++;
    landmarks.updateRaceGates(gameState.gatesPassed);
  }
}

// Mise à jour HUD PC
const tmpWind = new THREE.Vector3();
function updatePcHud(elapsed) {
  const s = physics.state;
  const dz = getActiveDz();

  hudAltAgl.innerHTML = `${Math.round(s.altitudeAgl).toLocaleString('fr-FR')} <small>m</small>`;
  hudAltAsl.innerHTML = `${Math.round(s.altitudeAsl).toLocaleString('fr-FR')} <small>m</small>`;
  hudSpeed.innerHTML = `${Math.round(s.speedKmh)} <small>km/h</small>`;
  hudVSpeed.innerHTML = `${Math.round(s.verticalSpeedKmh)} <small>km/h</small>`;

  const target = gameState.modeId === 'race' && gameState.gatesPassed < RACE_GATES.length
    ? RACE_GATES[gameState.gatesPassed]
    : dz;
  const dx = target.x - s.position.x;
  const dzVec = target.z - s.position.z;
  const dist = Math.hypot(dx, dzVec);
  const absAngle = Math.atan2(dx, -dzVec);
  const relAngle = absAngle + (s.yaw + vrControls.getPcYaw());

  hudDzName.textContent =
    gameState.modeId === 'race' && gameState.gatesPassed < RACE_GATES.length
      ? `Portail ${gameState.gatesPassed + 1}/${RACE_GATES.length}`
      : dz.name;
  hudDzDist.textContent = `${Math.round(dist)} m`;
  hudDzArrow.style.transform = `rotate(${Math.round(THREE.MathUtils.radToDeg(relAngle))}deg)`;

  weatherSystem.getWindAt(s.position, elapsed, tmpWind);
  const wSpeedKmh = Math.round(Math.hypot(tmpWind.x, tmpWind.z) * 3.6);
  const wDeg = Math.round(THREE.MathUtils.radToDeg(Math.atan2(tmpWind.z, tmpWind.x)));
  hudWindArrow.style.transform = `rotate(${wDeg}deg)`;
  hudWindText.textContent = `Vent ${wSpeedKmh} km/h`;

  if (gameState.modeId === 'race') {
    const info = getPlayerRaceInfo();
    hudRaceRank.textContent = `${info.rank} / 6`;
    hudRaceGates.textContent = `Portails : ${info.gatesPassed} / ${RACE_GATES.length}`;
  }

  // Consigne contextuelle discrète
  if (s.phase === 'PLANE') {
    hudPrompt.classList.remove('hidden');
    hudPrompt.innerHTML = aircraft.isDoorOpen()
      ? 'Porte ouverte ! Appuie sur <kbd>Espace</kbd> pour sauter dans le vide'
      : 'Appuie sur <kbd>E</kbd> pour ouvrir la porte de l’avion';
  } else if (s.phase === 'FREEFALL') {
    hudPrompt.classList.remove('hidden');
    hudPrompt.innerHTML = 'Chute libre ! Appuie sur <kbd>Espace</kbd> pour ouvrir le parachute';
  } else if (s.phase === 'CANOPY' && s.inThermal) {
    hudPrompt.classList.remove('hidden');
    hudPrompt.textContent = 'Courant thermique ascendant ! (+altitude)';
  } else if (s.phase === 'CANOPY' && s.altitudeAgl < 75) {
    hudPrompt.classList.remove('hidden');
    hudPrompt.innerHTML = 'Finale ! Maintiens <kbd>Maj</kbd> ou <kbd>S</kbd> pour arrondir l’atterrissage';
  } else {
    hudPrompt.classList.add('hidden');
  }

  hudAltWarn.classList.toggle('hidden', !(s.phase === 'FREEFALL' && s.altitudeAgl < 350));
}

// Boucle principale (WebXR setAnimationLoop à 72–90 FPS)
const clock = new THREE.Clock();
let elapsed = 0;
const tmpCamWorldPos = new THREE.Vector3();

renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, clock.getDelta());
  elapsed += dt;
  const isXr = renderer.xr.isPresenting;

  if (!gameState.playing) {
    // Survol cinématique vivant des Alpes françaises derrière l'écran d'accueil
    const angle = elapsed * 0.06;
    const radius = 1280;
    playerRig.position.set(Math.sin(angle) * radius, 820 + Math.sin(elapsed * 0.25) * 45, Math.cos(angle) * radius);
    playerRig.rotation.set(0, 0, 0);
    camera.position.set(0, 0, 0);
    camera.lookAt(40, 260, 120);

    aircraft.update(dt);
    water.update(dt, elapsed, weatherSystem.state);
    weatherSystem.update(dt, elapsed, new THREE.Vector3(0, 180, 0), null, false);
    clouds.update(dt, weatherSystem.state.baseWind, camera, weatherSystem.state);
    landmarks.update(dt, elapsed, weatherSystem);
    soundEngine.update(dt, elapsed, 'PLANE', 0, false, 900, false);

    renderer.render(scene, camera);
    return;
  }

  // Lecture des manettes VR / clavier
  const inputs = vrControls.poll(physics.state.phase, aircraft, playerParachute, vrMenu);

  if (inputs.menuPressed) {
    if (isXr) {
      vrMenu.toggle(camera, {
        modeId: gameState.modeId,
        dzId: gameState.dzId,
        weatherId: gameState.weatherId,
        comfortVignette: gameState.comfortVignette,
        results: physics.state.results,
      });
    } else {
      if (overlay.classList.contains('hidden')) returnToMenu();
      else overlay.classList.add('hidden');
    }
  }
  if (inputs.restartPressed) startJump();

  if (inputs.openDoorPressed && physics.state.phase === 'PLANE') {
    if (aircraft.openDoor()) {
      soundEngine.playDoorOpen();
      vrControls.pulseBoth(0.65, 110);
    }
  }
  if (inputs.jumpPressed && physics.state.phase === 'PLANE' && aircraft.isDoorOpen()) {
    physics.jumpFromPlane(aircraft);
    vrControls.pulseBoth(0.55, 80);
  }
  if (inputs.deployPressed && physics.state.phase === 'FREEFALL') {
    if (physics.deployParachute(false)) {
      soundEngine.playDeployWhoosh();
      vrControls.pulseBoth(0.88, 170);
    }
  }

  // Mise à jour monde, avion, IA & physique
  aircraft.update(dt);
  physics.update(dt, elapsed, inputs, {
    aircraft,
    weatherSystem,
    landmarks,
    modeId: gameState.modeId,
    activeDz: getActiveDz(),
    onEvent: handlePhysicsEvent,
    getRaceInfo: () => (gameState.modeId === 'race' ? getPlayerRaceInfo() : null),
  });
  aiSkydivers.update(dt, elapsed, aircraft, aircraft.isDoorOpen());
  checkRaceGates();

  // Application de la pose du joueur
  playerRig.position.copy(physics.state.position);
  playerRig.rotation.order = 'YXZ';
  playerRig.rotation.y = physics.state.yaw;
  // Confort anti-cinétose VR : atténue le tangage/roulis brusque dans le casque
  const tiltScale = isXr ? 0.35 : 0.72;
  playerRig.rotation.z = physics.state.bank * tiltScale;
  playerRig.rotation.x = physics.state.pitch * tiltScale;

  // Animation de la voile 9 caissons, suspentes et poignées
  playerParachute.update(
    physics.state.deployProgress,
    physics.state.leftBrake,
    physics.state.rightBrake,
    elapsed,
    physics.state.velocity.length()
  );

  // Mise à jour des systèmes météo / eau / nuages / balises
  water.update(dt, elapsed, weatherSystem.state);
  weatherSystem.update(
    dt,
    elapsed,
    physics.state.position,
    physics.state.velocity,
    physics.state.phase !== 'PLANE' && physics.state.phase !== 'LANDED'
  );
  clouds.update(dt, weatherSystem.getWindAt(physics.state.position, elapsed), camera, weatherSystem.state);
  landmarks.update(dt, elapsed, weatherSystem);

  // Effet brume de traversée de nuage + vignette de confort vitesse
  camera.getWorldPosition(tmpCamWorldPos);
  const cloudDensity = clouds.getCloudDensityAt(tmpCamWorldPos);
  const vigAlpha =
    gameState.comfortVignette && (physics.state.phase === 'FREEFALL' || physics.state.phase === 'CANOPY')
      ? THREE.MathUtils.clamp((physics.state.speedKmh - 55) / 190, 0, 0.58)
      : 0;

  if (isXr) {
    vrMistMat.opacity = cloudDensity * 0.68;
    vrVignetteMat.opacity = vigAlpha;
    cloudMistEl.style.opacity = '0';
    comfortVigEl.style.opacity = '0';
  } else {
    vrMistMat.opacity = 0;
    vrVignetteMat.opacity = 0;
    cloudMistEl.style.opacity = String((cloudDensity * 0.62).toFixed(2));
    comfortVigEl.style.opacity = String((vigAlpha * 0.85).toFixed(2));
    updatePcHud(elapsed);
  }

  // Ouverture automatique du menu VR 1.4 s après l'atterrissage
  if (gameState.pendingVrMenuTimer > 0) {
    gameState.pendingVrMenuTimer -= dt;
    if (gameState.pendingVrMenuTimer <= 0 && isXr) {
      vrMenu.open(camera, { results: physics.state.results });
    }
  }

  // Mise à jour de l'altimètre de poignet VR
  if (isXr) {
    const dz = getActiveDz();
    const target = gameState.modeId === 'race' && gameState.gatesPassed < RACE_GATES.length
      ? RACE_GATES[gameState.gatesPassed]
      : dz;
    const dx = target.x - physics.state.position.x;
    const dzVec = target.z - physics.state.position.z;
    wristAltimeter.update(
      {
        altitudeAgl: physics.state.altitudeAgl,
        verticalSpeedKmh: physics.state.verticalSpeedKmh,
        dzDist: Math.hypot(dx, dzVec),
        dzAngleRel: Math.atan2(dx, -dzVec) + physics.state.yaw,
        phase: physics.state.phase,
        modeId: gameState.modeId,
        raceRank: gameState.modeId === 'race' ? getPlayerRaceInfo().rank : null,
      },
      elapsed
    );
  }

  soundEngine.update(
    dt,
    elapsed,
    physics.state.phase,
    physics.state.speedKmh,
    aircraft.isDoorOpen(),
    physics.state.altitudeAgl,
    true
  );

  renderer.render(scene, camera);
});

// Expose un point de lecture léger pour diagnostics & tests
window.__ALPES_GAME__ = {
  getState: () => ({
    playing: gameState.playing,
    modeId: gameState.modeId,
    dzId: gameState.dzId,
    weatherId: gameState.weatherId,
    phase: physics.state.phase,
    doorOpen: aircraft.isDoorOpen(),
    altitudeAgl: Math.round(physics.state.altitudeAgl),
    speedKmh: Math.round(physics.state.speedKmh),
    deployProgress: Number(physics.state.deployProgress.toFixed(2)),
    gatesPassed: gameState.gatesPassed,
    drawCalls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
  }),
  setMode,
  setDz,
  setWeather,
  startJump,
  openDoor: () => aircraft.openDoor(),
  jump: () => physics.jumpFromPlane(aircraft),
  deploy: () => physics.deployParachute(false),
  setLook: (yaw, pitch) => vrControls.resetPcLook(yaw, pitch),
};

checkWebXrSupport();
