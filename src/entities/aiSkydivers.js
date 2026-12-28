import * as THREE from 'three';
import { RACE_GATES, DROPZONES } from '../config.js';
import { getTerrainHeight } from '../world/terrain.js';
import { createParachute } from './parachute.js';

const AI_PROFILES = [
  { name: 'Chloé', color: '#06b6d4', accent: '#f8fafc', skill: 1.02, offset: -0.9 },
  { name: 'Lucas', color: '#22c55e', accent: '#fef08a', skill: 0.96, offset: -0.4 },
  { name: 'Camille', color: '#ec4899', accent: '#f8fafc', skill: 1.05, offset: 0.2 },
  { name: 'Théo', color: '#f59e0b', accent: '#1e293b', skill: 0.93, offset: 0.7 },
  { name: 'Manon', color: '#3b82f6', accent: '#fb923c', skill: 0.99, offset: 1.15 },
];

export function createAiSkydivers(scene) {
  const racers = [];

  for (let i = 0; i < AI_PROFILES.length; i++) {
    const prof = AI_PROFILES[i];
    const group = new THREE.Group();
    group.name = `ai-skydiver-${prof.name}`;

    // Combinaison de saut stylisée
    const suitMat = new THREE.MeshStandardMaterial({ color: prof.color, roughness: 0.6 });
    const helmetMat = new THREE.MeshStandardMaterial({ color: prof.accent, roughness: 0.35, metalness: 0.2 });

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.92, 6, 10), suitMat);
    body.position.y = 0.85;
    group.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), helmetMat);
    head.position.y = 1.62;
    group.add(head);

    // Visière teintée
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.12, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.8 })
    );
    visor.position.set(0, 1.62, -0.18);
    group.add(visor);

    // Petites ailes colorées / sillage pour les suivre facilement dans le ciel alpin
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 8, 8),
      new THREE.MeshBasicMaterial({ color: prof.color, transparent: true, opacity: 0.26 })
    );
    beacon.position.y = 1.2;
    group.add(beacon);

    const chute = createParachute(group, {
      primaryColor: prof.color,
      secondaryColor: '#f8fafc',
      accentColor: prof.accent,
      isPlayer: false,
    });
    chute.update(0, 0, 0, 0, 0);

    group.visible = false;
    scene.add(group);

    racers.push({
      ...prof,
      group,
      chute,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      yaw: 0,
      phase: 'PLANE',
      jumpDelay: 0.55 + i * 0.48,
      deployProgress: 0,
      gatesPassed: 0,
      finished: false,
      finishTime: null,
      isPlayer: false,
    });
  }

  let active = false;
  let raceElapsed = 0;

  return {
    setActive(isActive, aircraft) {
      active = isActive;
      raceElapsed = 0;
      for (let i = 0; i < racers.length; i++) {
        const r = racers[i];
        r.group.visible = isActive;
        r.phase = 'PLANE';
        r.deployProgress = 0;
        r.gatesPassed = 0;
        r.finished = false;
        r.finishTime = null;
        r.vel.set(0, 0, 0);
        r.chute.update(0, 0, 0, 0, 0);
        if (isActive && aircraft) {
          r.pos.copy(aircraft.root.position);
        }
      }
    },

    update(dt, elapsed, aircraft, doorOpen) {
      if (!active) return;
      if (doorOpen) raceElapsed += dt;

      const finishDz = DROPZONES.lac;
      const finishY = getTerrainHeight(finishDz.x, finishDz.z);

      for (let i = 0; i < racers.length; i++) {
        const r = racers[i];

        if (r.phase === 'PLANE') {
          if (aircraft) {
            const seatLocal = new THREE.Vector3(-0.72, 0.08, -0.8 + i * 0.65);
            r.pos.copy(seatLocal).applyMatrix4(aircraft.root.matrixWorld);
            r.group.position.copy(r.pos);
            r.group.rotation.set(0, aircraft.root.rotation.y + Math.PI / 2, 0);
          }
          if (doorOpen && raceElapsed >= r.jumpDelay) {
            r.phase = 'FREEFALL';
            if (aircraft) {
              aircraft.getJumpExitWorldPos(r.pos);
              aircraft.getVelocity(r.vel);
            }
            r.vel.x += r.offset * 6;
          }
          continue;
        }

        if (r.phase === 'LANDED') {
          continue;
        }

        // Cible : prochain portail ou DZ finale
        const hasNextGate = r.gatesPassed < RACE_GATES.length;
        const target = hasNextGate
          ? RACE_GATES[r.gatesPassed]
          : { x: finishDz.x + r.offset * 9, y: finishY, z: finishDz.z + r.offset * 5, radius: 18 };

        const dx = target.x - r.pos.x;
        const dz = target.z - r.pos.z;
        const hDist = Math.hypot(dx, dz) || 1;
        const targetYaw = Math.atan2(-dx, -dz);
        r.yaw = targetYaw;

        if (r.phase === 'FREEFALL') {
          const speedH = 26 * r.skill;
          r.vel.x = THREE.MathUtils.lerp(r.vel.x, (dx / hDist) * speedH, dt * 1.9);
          r.vel.z = THREE.MathUtils.lerp(r.vel.z, (dz / hDist) * speedH, dt * 1.9);
          r.vel.y = THREE.MathUtils.lerp(r.vel.y, -48 * r.skill, dt * 0.9);
          r.pos.addScaledVector(r.vel, dt);

          const gy = getTerrainHeight(r.pos.x, r.pos.z);
          if (r.gatesPassed >= 4 || r.pos.y - gy < 620) {
            r.phase = 'CANOPY';
          }
        } else if (r.phase === 'CANOPY') {
          r.deployProgress = Math.min(1, r.deployProgress + dt * 0.55);
          const glideSpeed = 19.5 * r.skill;
          const desiredSink = hasNextGate
            ? THREE.MathUtils.clamp((target.y - r.pos.y) / Math.max(2, hDist / glideSpeed), -16, -3.5)
            : -4.2;
          r.vel.x = THREE.MathUtils.lerp(r.vel.x, (dx / hDist) * glideSpeed, dt * 2.1);
          r.vel.z = THREE.MathUtils.lerp(r.vel.z, (dz / hDist) * glideSpeed, dt * 2.1);
          r.vel.y = THREE.MathUtils.lerp(r.vel.y, desiredSink, dt * 1.6);
          r.pos.addScaledVector(r.vel, dt);
          r.chute.update(r.deployProgress, 0.25, 0.25, elapsed + i, glideSpeed);
        }

        // Validation du portail IA
        if (hasNextGate) {
          const dGate = Math.hypot(r.pos.x - target.x, r.pos.y - target.y, r.pos.z - target.z);
          if (dGate < target.radius + 14) {
            r.gatesPassed++;
          }
        }

        // Atterrissage IA
        const groundY = getTerrainHeight(r.pos.x, r.pos.z);
        if (r.pos.y <= groundY + 0.1) {
          r.pos.y = groundY;
          r.phase = 'LANDED';
          r.finished = true;
          r.finishTime = raceElapsed;
          r.chute.update(0, 0, 0, elapsed, 0);
        }

        r.group.position.copy(r.pos);
        r.group.rotation.set(r.phase === 'FREEFALL' ? -0.45 : 0, r.yaw, 0);
      }
    },

    getStandings(playerInfo) {
      const list = racers.map((r) => {
        const nextGate = r.gatesPassed < RACE_GATES.length ? RACE_GATES[r.gatesPassed] : DROPZONES.lac;
        return {
          name: r.name,
          color: r.color,
          gatesPassed: r.gatesPassed,
          finished: r.finished,
          finishTime: r.finishTime,
          distanceToNextGate: Math.hypot(r.pos.x - nextGate.x, r.pos.z - nextGate.z),
          isPlayer: false,
        };
      });

      if (playerInfo) list.push(playerInfo);

      list.sort((a, b) => {
        if (a.finished && b.finished) return (a.finishTime ?? 999) - (b.finishTime ?? 999);
        if (a.finished) return -1;
        if (b.finished) return 1;
        if (b.gatesPassed !== a.gatesPassed) return b.gatesPassed - a.gatesPassed;
        return a.distanceToNextGate - b.distanceToNextGate;
      });
      return list;
    },
  };
}
