import * as THREE from 'three';

// Altimètre de poignet 3D fixé sur la manette gauche en VR
export function createWristAltimeter() {
  const group = new THREE.Group();
  group.name = 'wrist-altimeter';

  // Boîtier sport alpin
  const bezelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.38, metalness: 0.55 });
  const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.016, 20), bezelMat);
  group.add(casing);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const faceMat = new THREE.MeshBasicMaterial({ map: tex });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.039, 24), faceMat);
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.0085;
  group.add(face);

  // Position naturelle au dos du poignet gauche orientée vers le regard
  group.position.set(0.0, 0.028, 0.068);
  group.rotation.set(0.35, 0, 0);

  let lastDraw = 0;

  function draw(data, elapsed) {
    if (elapsed - lastDraw < 0.1) return; // 10 Hz pour zéro coût GPU Quest 3
    lastDraw = elapsed;

    const { altitudeAgl, verticalSpeedKmh, dzDist, dzAngleRel, phase, modeId, raceRank } = data;

    // Code couleur sécurité
    let ringColor = '#22c55e';
    if (phase === 'FREEFALL') {
      if (altitudeAgl < 350) {
        ringColor = Math.sin(elapsed * 12) > 0 ? '#ef4444' : '#7f1d1d';
      } else if (altitudeAgl < 600) {
        ringColor = '#f59e0b';
      }
    } else if (phase === 'PLANE') {
      ringColor = '#38bdf8';
    }

    ctx.fillStyle = '#09111d';
    ctx.beginPath();
    ctx.arc(128, 128, 128, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 128, 118, 0, Math.PI * 2);
    ctx.stroke();

    // Flèche boussole vers la DZ
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate(dzAngleRel || 0);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(0, -104);
    ctx.lineTo(-10, -86);
    ctx.lineTo(10, -86);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Altitude sol
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(altitudeAgl)}`, 128, 112);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 20px sans-serif';
    ctx.fillText('M SOL', 128, 152);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`${Math.round(verticalSpeedKmh)} km/h`, 128, 184);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 18px sans-serif';
    if (modeId === 'race' && raceRank) {
      ctx.fillText(`${raceRank}/6  ·  ${Math.round(dzDist)}m`, 128, 62);
    } else {
      ctx.fillText(`DZ ${Math.round(dzDist)} m`, 128, 62);
    }

    tex.needsUpdate = true;
  }

  return {
    group,
    attachTo(grip) {
      grip.add(group);
    },
    update: draw,
  };
}
