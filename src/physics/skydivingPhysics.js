import * as THREE from 'three';
import { WORLD_CONFIG } from '../config.js';
import { getTerrainHeight } from '../world/terrain.js';

export function createSkydivingPhysics() {
  const state = {
    phase: 'PLANE', // 'PLANE' | 'FREEFALL' | 'DEPLOYING' | 'CANOPY' | 'LANDED'
    position: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    yaw: 0,
    bank: 0,
    pitch: 0,
    deployProgress: 0,
    leftBrake: 0,
    rightBrake: 0,
    altitudeAgl: 0,
    altitudeAsl: 0,
    speedKmh: 0,
    verticalSpeedKmh: 0,
    maxSpeedKmh: 0,
    jumpTime: 0,
    aadTriggered: false,
    touchdownVerticalSpeed: 0,
    inThermal: false,
    results: null,
  };

  const windVec = new THREE.Vector3();
  const forwardVec = new THREE.Vector3();
  const rightVec = new THREE.Vector3();
  const spawnQuat = new THREE.Quaternion();
  const spawnEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  function reset(aircraft) {
    state.phase = 'PLANE';
    state.velocity.set(0, 0, 0);
    state.bank = 0;
    state.pitch = 0;
    state.deployProgress = 0;
    state.leftBrake = 0;
    state.rightBrake = 0;
    state.maxSpeedKmh = 0;
    state.jumpTime = 0;
    state.aadTriggered = false;
    state.touchdownVerticalSpeed = 0;
    state.inThermal = false;
    state.results = null;

    if (aircraft) {
      aircraft.getCabinSpawnPose(state.position, spawnQuat);
      spawnEuler.setFromQuaternion(spawnQuat, 'YXZ');
      state.yaw = spawnEuler.y;
    }
    const gy = getTerrainHeight(state.position.x, state.position.z);
    state.altitudeAgl = Math.max(0, state.position.y - gy);
    state.altitudeAsl = Math.max(0, state.position.y + WORLD_CONFIG.baseAltitudeOffset);
  }

  function jumpFromPlane(aircraft) {
    if (state.phase !== 'PLANE') return false;
    state.phase = 'FREEFALL';
    aircraft.setPlayerJumped();
    aircraft.getJumpExitWorldPos(state.position);
    aircraft.getVelocity(state.velocity);
    // Impulsion latérale réaliste à la sortie de la porte
    const exitDir = new THREE.Vector3(1, 0, 0).applyEuler(aircraft.root.rotation);
    state.velocity.addScaledVector(exitDir, 5.5);
    state.velocity.y = -2.2;
    state.yaw = aircraft.root.rotation.y - Math.PI / 2;
    state.jumpTime = 0;
    return true;
  }

  function deployParachute(isAad = false) {
    if (state.phase !== 'FREEFALL') return false;
    if (!isAad && state.jumpTime < 0.9) return false;
    state.phase = 'DEPLOYING';
    state.deployProgress = 0.02;
    state.aadTriggered = isAad;
    return true;
  }

  function computeResults(activeDz, modeId, raceInfo) {
    const dist = Math.hypot(state.position.x - activeDz.x, state.position.z - activeDz.z);
    const vImpact = Math.abs(state.touchdownVerticalSpeed);

    let grade = 'Atterrissage Ferme';
    let softBonus = 40;
    if (vImpact < 3.6) {
      grade = dist <= 12 ? 'Atterrissage Parfait !' : 'Posé en Douceur';
      softBonus = 200;
    } else if (vImpact < 5.6) {
      grade = dist <= 20 ? 'Très Bon Atterrissage' : 'Bon Atterrissage';
      softBonus = 120;
    } else if (dist > activeDz.radius * 2) {
      grade = 'Hors Zone DZ';
    }

    const precisionScore = Math.max(0, Math.round(1000 * Math.exp(-Math.pow(dist / 42, 1.35))));
    let totalScore = precisionScore + softBonus;
    if (modeId === 'race' && raceInfo) {
      totalScore += raceInfo.gatesPassed * 120 + Math.max(0, (7 - raceInfo.rank) * 150);
    }
    if (state.aadTriggered) {
      totalScore = Math.max(0, totalScore - 200);
    }

    // Sauvegarde du meilleur score local
    const storageKey = `alpes_parachute_best_${modeId}`;
    let bestScore = totalScore;
    try {
      const prev = parseInt(localStorage.getItem(storageKey) || '0', 10);
      if (Number.isFinite(prev) && prev > bestScore) bestScore = prev;
      localStorage.setItem(storageKey, String(bestScore));
    } catch {
      // Ignore storage errors in private mode
    }

    return {
      grade,
      distanceMeters: Math.round(dist),
      precisionScore,
      totalScore,
      bestScore,
      maxSpeedKmh: Math.round(state.maxSpeedKmh),
      durationSec: Math.round(state.jumpTime),
      touchdownSpeedMs: Math.round(vImpact * 10) / 10,
      aadTriggered: state.aadTriggered,
      dzName: activeDz.name,
      modeId,
      raceRank: raceInfo?.rank ?? null,
      raceGates: raceInfo?.gatesPassed ?? 0,
    };
  }

  function update(dt, elapsed, controls, ctx) {
    const { aircraft, weatherSystem, landmarks, modeId, activeDz, onEvent } = ctx;
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));

    if (state.phase === 'PLANE') {
      aircraft.getCabinSpawnPose(state.position, spawnQuat);
      spawnEuler.setFromQuaternion(spawnQuat, 'YXZ');
      state.yaw = spawnEuler.y;
      aircraft.getVelocity(state.velocity);
      state.bank = aircraft.root.rotation.z;
      state.pitch = 0;

      const gy = getTerrainHeight(state.position.x, state.position.z);
      state.altitudeAgl = Math.max(0, state.position.y - gy);
      state.altitudeAsl = Math.max(0, state.position.y + WORLD_CONFIG.baseAltitudeOffset);
      state.speedKmh = state.velocity.length() * 3.6;
      state.verticalSpeedKmh = 0;
      return;
    }

    if (state.phase === 'LANDED') {
      state.velocity.multiplyScalar(Math.max(0, 1 - clampedDt * 8));
      state.leftBrake = THREE.MathUtils.lerp(state.leftBrake, 0, clampedDt * 4);
      state.rightBrake = THREE.MathUtils.lerp(state.rightBrake, 0, clampedDt * 4);
      return;
    }

    state.jumpTime += clampedDt;
    weatherSystem.getWindAt(state.position, elapsed, windVec);

    forwardVec.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
    rightVec.set(Math.cos(state.yaw), 0, -Math.sin(state.yaw));

    if (state.phase === 'FREEFALL') {
      // Orientation & glisse en chute libre (inclinaison des mains / stick)
      const turnInput = controls.steerX || 0;
      const driveInput = controls.driveZ || 0; // +1 = piqué rapide, -1 = frein plat

      state.yaw -= turnInput * clampedDt * 1.35;
      state.bank = THREE.MathUtils.lerp(state.bank, -turnInput * 0.42, clampedDt * 4.5);
      state.pitch = THREE.MathUtils.lerp(state.pitch, driveInput * 0.28, clampedDt * 4.0);

      forwardVec.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
      rightVec.set(Math.cos(state.yaw), 0, -Math.sin(state.yaw));

      // Vitesse terminale réaliste : ~188 km/h ventre plat, ~265 km/h en piqué
      const targetTermY = driveInput > 0 ? -52 - driveInput * 22 : -52 - driveInput * 10;
      const targetHorizSpeed = Math.max(0, driveInput) * 24;
      const targetVx = forwardVec.x * targetHorizSpeed + rightVec.x * turnInput * 8 + windVec.x * 0.65;
      const targetVz = forwardVec.z * targetHorizSpeed + rightVec.z * turnInput * 8 + windVec.z * 0.65;

      // Gravité + traînée quadratique douce
      state.velocity.y -= WORLD_CONFIG.gravity * clampedDt;
      state.velocity.y = THREE.MathUtils.lerp(state.velocity.y, targetTermY, clampedDt * 0.72);
      state.velocity.x = THREE.MathUtils.lerp(state.velocity.x, targetVx, clampedDt * 1.35);
      state.velocity.z = THREE.MathUtils.lerp(state.velocity.z, targetVz, clampedDt * 1.35);

      state.position.addScaledVector(state.velocity, clampedDt);

      // Sécurité AAD auto-ouverture sous 135 m AGL
      const gy = getTerrainHeight(state.position.x, state.position.z);
      state.altitudeAgl = state.position.y - gy;
      if (state.altitudeAgl <= WORLD_CONFIG.aadAltitudeAgl) {
        deployParachute(true);
        if (onEvent) onEvent('deploy', { aad: true });
      }
    } else if (state.phase === 'DEPLOYING') {
      state.deployProgress = Math.min(1, state.deployProgress + clampedDt / 2.05);
      state.leftBrake = THREE.MathUtils.lerp(state.leftBrake, 0.08, clampedDt * 3);
      state.rightBrake = THREE.MathUtils.lerp(state.rightBrake, 0.08, clampedDt * 3);

      // Freinage vertical progressif et redressage doux sous voile
      const targetVx = forwardVec.x * 12.5 + windVec.x;
      const targetVz = forwardVec.z * 12.5 + windVec.z;
      const targetVy = modeId === 'explore' ? -2.2 : -4.8;

      const decelRate = 1.1 + state.deployProgress * 2.2;
      state.velocity.x = THREE.MathUtils.lerp(state.velocity.x, targetVx, clampedDt * decelRate);
      state.velocity.z = THREE.MathUtils.lerp(state.velocity.z, targetVz, clampedDt * decelRate);
      state.velocity.y = THREE.MathUtils.lerp(state.velocity.y, targetVy, clampedDt * (0.9 + state.deployProgress * 2.6));
      state.bank = THREE.MathUtils.lerp(state.bank, 0, clampedDt * 3);
      state.pitch = THREE.MathUtils.lerp(state.pitch, 0.08 * (1 - state.deployProgress), clampedDt * 3);

      state.position.addScaledVector(state.velocity, clampedDt);

      if (state.deployProgress >= 1) {
        state.phase = 'CANOPY';
      }
    } else if (state.phase === 'CANOPY') {
      state.leftBrake = THREE.MathUtils.lerp(state.leftBrake, controls.leftBrake || 0, Math.min(1, clampedDt * 7.5));
      state.rightBrake = THREE.MathUtils.lerp(state.rightBrake, controls.rightBrake || 0, Math.min(1, clampedDt * 7.5));

      const diff = state.rightBrake - state.leftBrake; // > 0 = virage droite
      const flare = Math.min(state.leftBrake, state.rightBrake); // freinage symétrique / arrondi
      const avgBrake = (state.leftBrake + state.rightBrake) * 0.5;

      // Virage coordonné réaliste d'une aile caisson 9 caissons
      const turnRate = diff * 1.05; // rad/s (~60°/s à fond)
      state.yaw -= turnRate * clampedDt;
      state.bank = THREE.MathUtils.lerp(state.bank, -diff * 0.58, clampedDt * 4.5);
      state.pitch = THREE.MathUtils.lerp(state.pitch, flare * 0.16, clampedDt * 4.5);

      forwardVec.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));

      // Caractéristiques de finesse (mode Exploration = aile haute performance + thermiques)
      const isExplore = modeId === 'explore';
      const baseAirspeed = isExplore ? 15.8 : modeId === 'race' ? 18.2 : 13.8;
      const baseSink = isExplore ? -2.0 : modeId === 'race' ? -5.8 : -4.6;
      const diveSink = Math.abs(diff) * -2.6; // légère perte d'altitude en virage engagé

      const airspeed = THREE.MathUtils.lerp(baseAirspeed, 3.8, Math.pow(flare, 0.85));
      let sinkRate = THREE.MathUtils.lerp(baseSink + diveSink, -0.85, Math.pow(flare, 0.78));

      // Courants thermiques ascendants en mode Exploration
      const lift = landmarks ? landmarks.getThermalLiftAt(state.position) : 0;
      state.inThermal = lift > 0.1;
      if (state.inThermal) {
        sinkRate += lift;
      }

      // Bonus vitesse si on relâche complètement les freins en course
      const trimSpeed = Math.max(2.5, airspeed - avgBrake * 1.2);
      const targetVx = forwardVec.x * trimSpeed + windVec.x;
      const targetVz = forwardVec.z * trimSpeed + windVec.z;

      state.velocity.x = THREE.MathUtils.lerp(state.velocity.x, targetVx, clampedDt * 3.2);
      state.velocity.z = THREE.MathUtils.lerp(state.velocity.z, targetVz, clampedDt * 3.2);
      state.velocity.y = THREE.MathUtils.lerp(state.velocity.y, sinkRate, clampedDt * 3.6);

      state.position.addScaledVector(state.velocity, clampedDt);
    }

    // Mise à jour télémétrie & détection contact sol
    const groundY = getTerrainHeight(state.position.x, state.position.z);
    state.altitudeAgl = Math.max(0, state.position.y - groundY);
    state.altitudeAsl = Math.max(0, state.position.y + WORLD_CONFIG.baseAltitudeOffset);
    state.speedKmh = state.velocity.length() * 3.6;
    state.verticalSpeedKmh = Math.abs(state.velocity.y) * 3.6;
    if (state.speedKmh > state.maxSpeedKmh) state.maxSpeedKmh = state.speedKmh;

    if (state.position.y <= groundY + 0.1) {
      state.touchdownVerticalSpeed = state.velocity.y;
      state.position.y = groundY;
      state.altitudeAgl = 0;
      state.bank = 0;
      state.pitch = 0;
      state.phase = 'LANDED';
      state.deployProgress = 0;
      const raceInfo = ctx.getRaceInfo ? ctx.getRaceInfo() : null;
      state.results = computeResults(activeDz, modeId, raceInfo);
      if (onEvent) onEvent('landed', state.results);
    }
  }

  return {
    state,
    reset,
    jumpFromPlane,
    deployParachute,
    update,
  };
}
