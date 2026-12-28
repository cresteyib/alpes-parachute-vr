import * as THREE from 'three';
import { GAME_MODE_LIST, DROPZONE_LIST, WEATHER_LIST } from '../config.js';

// Menu spatial 3D flottant dans le casque Meta Quest 3 (cliquable au laser)
export function createVrMenu(scene, callbacks) {
  const width = 1024;
  const height = 640;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const panelW = 1.18;
  const panelH = panelW * (height / width);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(panelW, panelH),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })
  );
  mesh.name = 'vr-spatial-menu';
  mesh.visible = false;
  scene.add(mesh);

  let isOpen = false;
  let hoveredId = null;
  let stateRef = {
    modeId: 'free',
    dzId: 'lac',
    weatherId: 'sunny',
    comfortVignette: true,
    results: null,
  };

  // Définition des zones cliquables (coordonnées canvas 1024x640)
  const buttons = [];

  function buildButtons() {
    buttons.length = 0;
    // Ligne Modes de jeu
    GAME_MODE_LIST.forEach((m, i) => {
      buttons.push({ id: `mode:${m.id}`, label: m.shortLabel, x: 48 + i * 236, y: 150, w: 220, h: 66, type: 'mode', val: m.id });
    });
    // Ligne Zones DZ
    DROPZONE_LIST.forEach((dz, i) => {
      buttons.push({ id: `dz:${dz.id}`, label: dz.name, x: 48 + i * 314, y: 266, w: 298, h: 62, type: 'dz', val: dz.id });
    });
    // Ligne Météo
    WEATHER_LIST.forEach((w, i) => {
      buttons.push({ id: `weather:${w.id}`, label: w.label, x: 48 + i * 236, y: 378, w: 220, h: 62, type: 'weather', val: w.id });
    });
    // Actions inférieures
    buttons.push({ id: 'comfort', label: 'Vignette Confort', x: 48, y: 506, w: 270, h: 74, type: 'comfort' });
    buttons.push({ id: 'replay', label: 'REJOUER LE SAUT', x: 344, y: 506, w: 340, h: 74, type: 'replay' });
    buttons.push({ id: 'close', label: 'FERMER', x: 710, y: 506, w: 266, h: 74, type: 'close' });
  }
  buildButtons();

  function draw() {
    ctx.clearRect(0, 0, width, height);

    // Fond verre alpin
    ctx.fillStyle = 'rgba(10, 19, 32, 0.94)';
    ctx.beginPath();
    ctx.roundRect(12, 12, width - 24, height - 24, 28);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 197, 240, 0.35)';
    ctx.lineWidth = 4;
    ctx.stroke();

    // En-tête ou résultats
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('ALPES PARACHUTE VR — TABLETTE DE VOL', 52, 60);

    if (stateRef.results) {
      const r = stateRef.results;
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText(`${r.grade}  —  ${r.distanceMeters} m · ${r.totalScore} pts`, 52, 102);
    } else {
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 32px sans-serif';
      ctx.fillText('Configuration du saut', 52, 102);
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 18px sans-serif';
    ctx.fillText('MODE DE JEU', 52, 138);
    ctx.fillText("ZONE D'ATTERRISSAGE (DZ)", 52, 254);
    ctx.fillText('MÉTÉO ALPINE', 52, 366);

    for (const b of buttons) {
      const isHovered = b.id === hoveredId;
      let isActive = false;
      let text = b.label;
      if (b.type === 'mode') isActive = stateRef.modeId === b.val;
      if (b.type === 'dz') isActive = stateRef.dzId === b.val;
      if (b.type === 'weather') isActive = stateRef.weatherId === b.val;
      if (b.type === 'comfort') {
        isActive = stateRef.comfortVignette;
        text = `Confort : ${stateRef.comfortVignette ? 'ON' : 'OFF'}`;
      }

      if (b.type === 'replay') {
        ctx.fillStyle = isHovered ? '#f97316' : '#e85d26';
      } else if (b.type === 'close') {
        ctx.fillStyle = isHovered ? 'rgba(51, 65, 85, 0.95)' : 'rgba(30, 41, 59, 0.9)';
      } else if (isActive) {
        ctx.fillStyle = 'rgba(14, 165, 233, 0.36)';
      } else {
        ctx.fillStyle = isHovered ? 'rgba(51, 78, 108, 0.85)' : 'rgba(22, 38, 56, 0.82)';
      }

      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 14);
      ctx.fill();

      ctx.strokeStyle = isHovered ? '#ffffff' : isActive ? '#38bdf8' : 'rgba(180,210,240,0.22)';
      ctx.lineWidth = isHovered ? 4 : 2;
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = b.type === 'replay' || b.type === 'close' ? 'bold 26px sans-serif' : '600 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, b.x + b.w / 2, b.y + b.h / 2 + 1);
    }

    tex.needsUpdate = true;
  }

  function placeInFrontOf(camera) {
    const camPos = new THREE.Vector3();
    const camDir = new THREE.Vector3();
    camera.getWorldPosition(camPos);
    camera.getWorldDirection(camDir);
    camDir.y = Math.max(-0.25, Math.min(0.25, camDir.y));
    camDir.normalize();
    mesh.position.copy(camPos).addScaledVector(camDir, 1.48);
    mesh.lookAt(camPos);
  }

  return {
    mesh,
    isOpen: () => isOpen,
    syncState(next) {
      stateRef = { ...stateRef, ...next };
      if (isOpen) draw();
    },
    open(camera, nextState) {
      if (nextState) stateRef = { ...stateRef, ...nextState };
      isOpen = true;
      mesh.visible = true;
      if (camera) placeInFrontOf(camera);
      draw();
    },
    close() {
      isOpen = false;
      mesh.visible = false;
      hoveredId = null;
    },
    toggle(camera, nextState) {
      if (isOpen) this.close();
      else this.open(camera, nextState);
    },
    clearHover() {
      if (hoveredId !== null) {
        hoveredId = null;
        draw();
      }
    },
    intersect(raycaster, clicked) {
      if (!isOpen) return null;
      const hits = raycaster.intersectObject(mesh, false);
      if (hits.length === 0) {
        this.clearHover();
        return null;
      }
      const uv = hits[0].uv;
      const cx = uv.x * width;
      const cy = (1 - uv.y) * height;
      let hitBtn = null;
      for (const b of buttons) {
        if (cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h) {
          hitBtn = b;
          break;
        }
      }
      const nextHover = hitBtn ? hitBtn.id : null;
      if (nextHover !== hoveredId) {
        hoveredId = nextHover;
        draw();
      }
      if (clicked && hitBtn) {
        if (hitBtn.type === 'mode' && callbacks.onSelectMode) callbacks.onSelectMode(hitBtn.val);
        else if (hitBtn.type === 'dz' && callbacks.onSelectDz) callbacks.onSelectDz(hitBtn.val);
        else if (hitBtn.type === 'weather' && callbacks.onSelectWeather) callbacks.onSelectWeather(hitBtn.val);
        else if (hitBtn.type === 'comfort' && callbacks.onToggleComfort) callbacks.onToggleComfort();
        else if (hitBtn.type === 'replay' && callbacks.onReplay) callbacks.onReplay();
        else if (hitBtn.type === 'close') this.close();
        draw();
        return { clicked: true, id: hitBtn.id };
      }
      return hitBtn ? { clicked: false, id: hitBtn.id } : null;
    },
  };
}
