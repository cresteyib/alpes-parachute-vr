import * as THREE from 'three';
import { WORLD_CONFIG } from '../config.js';
import { getRiverCenterX, getTerrainHeight } from './terrain.js';
import { createWaterNormalTexture } from '../utils/textures.js';

export function createWater(scene) {
  const normalMap = createWaterNormalTexture();
  const normalMap2 = normalMap.clone();
  normalMap2.needsUpdate = true;

  // Lac d'Émeraude : ShaderMaterial WebGL2/WebXR stéréo compatible avec Fresnel & reflets
  const lakeGeo = new THREE.PlaneGeometry(880, 720, 48, 48);
  lakeGeo.rotateX(-Math.PI / 2);

  const lakeUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.5, 0.7, -0.5).normalize() },
    uSunColor: { value: new THREE.Color(0xfff5e0) },
    uSkyColor: { value: new THREE.Color(0x88c4f4) },
    uFogColor: { value: new THREE.Color(0xb7d6ed) },
    uFogDensity: { value: 0.00015 },
    uShallowColor: { value: new THREE.Color(0x169aa3) },
    uDeepColor: { value: new THREE.Color(0x0c3f63) },
  };

  const lakeMat = new THREE.ShaderMaterial({
    uniforms: lakeUniforms,
    transparent: true,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vFogDepth;
      uniform float uTime;

      void main() {
        vUv = uv;
        vec3 p = position;
        p.y += sin(p.x * 0.045 + uTime * 1.1) * 0.25 + cos(p.z * 0.055 - uTime * 0.85) * 0.22;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vFogDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vFogDepth;
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;

      void main() {
        vec2 p = vWorldPos.xz;
        float w1 = sin(p.x * 0.14 + uTime * 1.3 + p.y * 0.07);
        float w2 = cos(p.y * 0.19 - uTime * 1.05 + p.x * 0.05);
        float w3 = sin((p.x + p.y) * 0.31 + uTime * 2.1);
        vec3 N = normalize(vec3((w1 + w3 * 0.5) * 0.055, 1.0, (w2 - w3 * 0.5) * 0.055));

        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
        fresnel = clamp(fresnel * 0.85 + 0.08, 0.0, 0.92);

        // Profondeur visuelle émeraude -> bleu saphir glaciaire
        float edgeDist = length((vUv - 0.5) * 2.0);
        vec3 waterCol = mix(uDeepColor, uShallowColor, clamp(edgeDist * 0.95, 0.0, 1.0));
        vec3 col = mix(waterCol, uSkyColor * 0.95, fresnel);

        // Reflet spéculaire du soleil
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 140.0);
        col += uSunColor * spec * 1.35;

        // Légère écume scintillante organique (sans grille régulière)
        float s1 = sin(p.x * 0.091 + p.y * 0.137 + uTime * 1.4);
        float s2 = sin(p.x * -0.173 + p.y * 0.083 - uTime * 1.1);
        float s3 = sin(p.x * 0.241 - p.y * 0.197 + uTime * 1.8);
        float sparkle = smoothstep(0.84, 1.0, (s1 + s2 + s3) / 3.0) * 0.18;
        col += uSunColor * sparkle;

        // Brouillard exponentiel aligné sur THREE.FogExp2
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 0.9);
      }
    `,
  });

  const lakeMesh = new THREE.Mesh(lakeGeo, lakeMat);
  lakeMesh.position.set(210, WORLD_CONFIG.waterLevel, 240);
  lakeMesh.name = 'lac-emeraude';
  scene.add(lakeMesh);

  // Rivière alpine suivant la courbe du lit de la vallée
  const riverSteps = 140;
  const zMin = -1820;
  const zMax = 2050;
  const halfWidth = 26;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= riverSteps; i++) {
    const t = i / riverSteps;
    const z = zMin + (zMax - zMin) * t;
    const cx = getRiverCenterX(z);
    const nextZ = z + 15;
    const nextX = getRiverCenterX(nextZ);
    const dx = nextX - cx;
    const dz = nextZ - z;
    const len = Math.hypot(dx, dz) || 1;
    // Perpendiculaire horizontale
    const px = -dz / len;
    const pz = dx / len;

    const baseH = Math.max(WORLD_CONFIG.waterLevel + 0.15, getTerrainHeight(cx, z) + 2.2);
    const widthScale = z > 100 && z < 460 ? 1.5 : 1.0;
    const hw = halfWidth * widthScale;

    positions.push(cx - px * hw, baseH, z - pz * hw);
    positions.push(cx + px * hw, baseH, z + pz * hw);
    uvs.push(0, t * 28);
    uvs.push(1, t * 28);

    if (i < riverSteps) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1);
      indices.push(a + 1, a + 2, a + 3);
    }
  }

  const riverGeo = new THREE.BufferGeometry();
  riverGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  riverGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  riverGeo.setIndex(indices);
  riverGeo.computeVertexNormals();

  const riverCanvas = document.createElement('canvas');
  riverCanvas.width = 128;
  riverCanvas.height = 256;
  const rCtx = riverCanvas.getContext('2d');
  const rGrad = rCtx.createLinearGradient(0, 0, 128, 0);
  rGrad.addColorStop(0.0, 'rgba(220,242,248,0.0)');
  rGrad.addColorStop(0.14, 'rgba(24,132,162,0.88)');
  rGrad.addColorStop(0.5, 'rgba(18,164,178,0.95)');
  rGrad.addColorStop(0.86, 'rgba(24,132,162,0.88)');
  rGrad.addColorStop(1.0, 'rgba(220,242,248,0.0)');
  rCtx.fillStyle = rGrad;
  rCtx.fillRect(0, 0, 128, 256);
  // Stries d'écume blanche
  rCtx.fillStyle = 'rgba(240, 250, 255, 0.34)';
  for (let i = 0; i < 24; i++) {
    const rx = 20 + ((i * 37) % 88);
    const ry = (i * 53) % 256;
    rCtx.fillRect(rx, ry, 4 + (i % 5), 22 + (i % 18));
  }
  const riverTex = new THREE.CanvasTexture(riverCanvas);
  riverTex.wrapS = THREE.ClampToEdgeWrapping;
  riverTex.wrapT = THREE.RepeatWrapping;
  riverTex.colorSpace = THREE.SRGBColorSpace;

  const riverMat = new THREE.MeshStandardMaterial({
    map: riverTex,
    normalMap: normalMap2,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.18,
    metalness: 0.15,
    transparent: true,
    opacity: 0.92,
  });

  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  riverMesh.name = 'alpine-river';
  scene.add(riverMesh);

  return {
    update(dt, elapsed, weatherState) {
      lakeUniforms.uTime.value = elapsed;
      if (weatherState) {
        lakeUniforms.uSunDir.value.copy(weatherState.sunDir);
        lakeUniforms.uSunColor.value.copy(weatherState.sunColor);
        lakeUniforms.uSkyColor.value.copy(weatherState.horizonColor);
        lakeUniforms.uFogColor.value.copy(weatherState.fogColor);
        lakeUniforms.uFogDensity.value = weatherState.fogDensity;
      }
      riverTex.offset.y -= dt * 0.35;
      normalMap2.offset.y -= dt * 0.25;
    },
  };
}
