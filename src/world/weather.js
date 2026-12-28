import * as THREE from 'three';
import { WEATHER_PRESETS } from '../config.js';
import { seededRandom } from '../utils/noise.js';

export function createWeatherSystem(scene, initialPresetId = 'sunny') {
  let currentPreset = WEATHER_PRESETS[initialPresetId] || WEATHER_PRESETS.sunny;

  // Dôme céleste Rayleigh/Mie simple et compatible WebGL2/Quest 3
  const skyUniforms = {
    uZenithColor: { value: new THREE.Color(currentPreset.skyZenith) },
    uHorizonColor: { value: new THREE.Color(currentPreset.skyHorizon) },
    uGroundColor: { value: new THREE.Color(currentPreset.skyGround) },
    uSunDir: { value: new THREE.Vector3(0.5, 0.7, -0.5).normalize() },
    uSunColor: { value: new THREE.Color(currentPreset.sunColor) },
  };

  const skyGeo = new THREE.SphereGeometry(11000, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vWorldDir;
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGroundColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;

      void main() {
        vec3 d = normalize(vWorldDir);
        float up = d.y;
        vec3 col;
        if (up >= 0.0) {
          float t = pow(clamp(up, 0.0, 1.0), 0.52);
          col = mix(uHorizonColor, uZenithColor, t);
        } else {
          float t = pow(clamp(-up, 0.0, 1.0), 0.45);
          col = mix(uHorizonColor, uGroundColor, t);
        }

        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunAmt, 10.0) * 0.28;
        col += uSunColor * smoothstep(0.9978, 0.9993, sunAmt) * 2.2;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.name = 'alpine-sky-dome';
  scene.add(skyDome);

  // Éclairage solaire + rebond hémisphérique alpin
  const sunLight = new THREE.DirectionalLight(currentPreset.sunColor, currentPreset.sunIntensity);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 100;
  sunLight.shadow.camera.far = 4200;
  const sBound = 950;
  sunLight.shadow.camera.left = -sBound;
  sunLight.shadow.camera.right = sBound;
  sunLight.shadow.camera.top = sBound;
  sunLight.shadow.camera.bottom = -sBound;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight(
    currentPreset.hemiSkyColor,
    currentPreset.hemiGroundColor,
    currentPreset.hemiIntensity
  );
  scene.add(hemiLight);

  const fog = new THREE.FogExp2(currentPreset.fogColor, currentPreset.fogDensity);
  scene.fog = fog;

  // Traînées de vent & sensation de vitesse 3D autour du joueur
  const streakCount = 120;
  const streakPositions = new Float32Array(streakCount * 2 * 3);
  const streakOffsets = new Float32Array(streakCount * 3);
  const rand = seededRandom(3104);
  for (let i = 0; i < streakCount; i++) {
    streakOffsets[i * 3] = (rand() - 0.5) * 44;
    streakOffsets[i * 3 + 1] = (rand() - 0.5) * 44;
    streakOffsets[i * 3 + 2] = (rand() - 0.5) * 44;
  }
  const streakGeo = new THREE.BufferGeometry();
  streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPositions, 3));
  const streakMat = new THREE.LineBasicMaterial({
    color: 0xeef6ff,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const speedStreaks = new THREE.LineSegments(streakGeo, streakMat);
  speedStreaks.frustumCulled = false;
  speedStreaks.name = 'wind-speed-streaks';
  scene.add(speedStreaks);

  const sunDir = new THREE.Vector3();
  const state = {
    preset: currentPreset,
    sunDir,
    sunColor: new THREE.Color(currentPreset.sunColor),
    horizonColor: new THREE.Color(currentPreset.skyHorizon),
    fogColor: new THREE.Color(currentPreset.fogColor),
    fogDensity: currentPreset.fogDensity,
    cloudOpacity: currentPreset.cloudOpacity,
    cloudTint: new THREE.Color(currentPreset.cloudTint),
    baseWind: new THREE.Vector3(currentPreset.windX, 0, currentPreset.windZ),
  };

  function computeSunDir(preset) {
    const el = THREE.MathUtils.degToRad(preset.sunElevationDeg);
    const az = THREE.MathUtils.degToRad(preset.sunAzimuthDeg);
    sunDir.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).normalize();
  }

  function applyPreset(presetId) {
    const preset = WEATHER_PRESETS[presetId] || WEATHER_PRESETS.sunny;
    currentPreset = preset;
    computeSunDir(preset);

    skyUniforms.uZenithColor.value.setHex(preset.skyZenith);
    skyUniforms.uHorizonColor.value.setHex(preset.skyHorizon);
    skyUniforms.uGroundColor.value.setHex(preset.skyGround);
    skyUniforms.uSunDir.value.copy(sunDir);
    skyUniforms.uSunColor.value.setHex(preset.sunColor);

    sunLight.color.setHex(preset.sunColor);
    sunLight.intensity = preset.sunIntensity;
    hemiLight.color.setHex(preset.hemiSkyColor);
    hemiLight.groundColor.setHex(preset.hemiGroundColor);
    hemiLight.intensity = preset.hemiIntensity;

    fog.color.setHex(preset.fogColor);
    fog.density = preset.fogDensity;

    state.preset = preset;
    state.sunColor.setHex(preset.sunColor);
    state.horizonColor.setHex(preset.skyHorizon);
    state.fogColor.setHex(preset.fogColor);
    state.fogDensity = preset.fogDensity;
    state.cloudOpacity = preset.cloudOpacity;
    state.cloudTint.setHex(preset.cloudTint);
    state.baseWind.set(preset.windX, 0, preset.windZ);
  }

  applyPreset(initialPresetId);

  const windOut = new THREE.Vector3();
  const relVel = new THREE.Vector3();

  return {
    state,
    applyPreset,
    getPresetId: () => currentPreset.id,

    getWindAt(pos, elapsed, out = windOut) {
      const altFactor = 0.72 + Math.min(1.15, Math.max(0, pos.y) / 1500);
      const gust = Math.sin(elapsed * 0.42 + pos.x * 0.002) * Math.cos(elapsed * 0.27 + pos.z * 0.002);
      const gustZ = Math.cos(elapsed * 0.36 - pos.z * 0.0025);
      out.set(
        (currentPreset.windX + gust * currentPreset.gustStrength) * altFactor,
        0,
        (currentPreset.windZ + gustZ * currentPreset.gustStrength * 0.7) * altFactor
      );
      return out;
    },

    update(dt, elapsed, focusPos, playerVelocity, showStreaks) {
      // Garde l'ombre centrée autour de la zone active
      sunLight.position.copy(focusPos).addScaledVector(sunDir, 1800);
      sunLight.target.position.copy(focusPos);
      sunLight.target.updateMatrixWorld();

      // Particules de vitesse 3D autour du parachutiste
      const speed = playerVelocity ? playerVelocity.length() : 0;
      const alpha = showStreaks ? THREE.MathUtils.clamp((speed - 14) / 55, 0, 0.45) : 0;
      streakMat.opacity = alpha;
      speedStreaks.visible = alpha > 0.02;

      if (speedStreaks.visible && focusPos && playerVelocity) {
        relVel.copy(playerVelocity);
        const streakLen = Math.min(9.5, Math.max(1.2, speed * 0.11));
        const dirX = relVel.x / (speed || 1);
        const dirY = relVel.y / (speed || 1);
        const dirZ = relVel.z / (speed || 1);
        const halfBox = 22;

        const attr = streakGeo.attributes.position;
        for (let i = 0; i < streakCount; i++) {
          let ox = streakOffsets[i * 3] - relVel.x * dt;
          let oy = streakOffsets[i * 3 + 1] - relVel.y * dt;
          let oz = streakOffsets[i * 3 + 2] - relVel.z * dt;
          if (ox > halfBox) ox -= halfBox * 2;
          else if (ox < -halfBox) ox += halfBox * 2;
          if (oy > halfBox) oy -= halfBox * 2;
          else if (oy < -halfBox) oy += halfBox * 2;
          if (oz > halfBox) oz -= halfBox * 2;
          else if (oz < -halfBox) oz += halfBox * 2;
          streakOffsets[i * 3] = ox;
          streakOffsets[i * 3 + 1] = oy;
          streakOffsets[i * 3 + 2] = oz;

          const px = focusPos.x + ox;
          const py = focusPos.y + oy;
          const pz = focusPos.z + oz;
          const bi = i * 2;
          attr.setXYZ(bi, px, py, pz);
          attr.setXYZ(bi + 1, px - dirX * streakLen, py - dirY * streakLen, pz - dirZ * streakLen);
        }
        attr.needsUpdate = true;
      }
    },
  };
}
