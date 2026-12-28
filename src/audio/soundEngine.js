// Synthétiseur audio Web Audio procédural (aucun fichier externe requis)
export function createSoundEngine() {
  let ctx = null;
  let masterGain = null;
  let engineOsc1 = null;
  let engineOsc2 = null;
  let engineFilter = null;
  let engineGain = null;
  let windFilter = null;
  let windGain = null;
  let initialized = false;
  let lastBeepTime = 0;

  function createNoiseBuffer(audioCtx, seconds = 2) {
    const len = audioCtx.sampleRate * seconds;
    const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    // Bruit rose approximé pour un souffle de vent naturel
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.14) * 0.7;
    }
    return buffer;
  }

  function unlock() {
    if (initialized) {
      if (ctx && ctx.state === 'suspended') ctx.resume();
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      ctx = new AudioCtx();

      masterGain = ctx.createGain();
      masterGain.gain.value = 0.52;
      masterGain.connect(ctx.destination);

      // Moteur bimoteur turbopropulseur (grave ronflant)
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 180;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0;
      engineFilter.connect(engineGain);
      engineGain.connect(masterGain);

      engineOsc1 = ctx.createOscillator();
      engineOsc1.type = 'sawtooth';
      engineOsc1.frequency.value = 54;
      engineOsc1.connect(engineFilter);
      engineOsc1.start();

      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'triangle';
      engineOsc2.frequency.value = 108.5;
      engineOsc2.connect(engineFilter);
      engineOsc2.start();

      // Souffle de vent continu filtré (chute libre -> glisse voile)
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = createNoiseBuffer(ctx, 3);
      noiseSrc.loop = true;

      windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.Q.value = 0.75;
      windFilter.frequency.value = 420;

      windGain = ctx.createGain();
      windGain.gain.value = 0.0;

      noiseSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(masterGain);
      noiseSrc.start();

      initialized = true;
    } catch {
      // Ignore si bloqué
    }
  }

  function playDoorOpen() {
    if (!initialized || !ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.35);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  function playDeployWhoosh() {
    if (!initialized || !ctx) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 1.5);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(280, now);
    f.frequency.exponentialRampToValueAtTime(1400, now + 0.25);
    f.frequency.exponentialRampToValueAtTime(320, now + 1.15);
    f.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.7, now + 0.2);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
    src.connect(f);
    f.connect(g);
    g.connect(masterGain);
    src.start(now);
    src.stop(now + 1.3);
  }

  function playGateChime(gateIndex = 0) {
    if (!initialized || !ctx) return;
    const now = ctx.currentTime;
    const freqs = [440, 494, 523, 587, 659, 740, 784, 880];
    const f0 = freqs[gateIndex % freqs.length];
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.setValueAtTime(f0 * 1.25, now + 0.08);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  function playTouchdown() {
    if (!initialized || !ctx) return;
    const now = ctx.currentTime;
    const thud = ctx.createOscillator();
    const tg = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(95, now);
    thud.frequency.exponentialRampToValueAtTime(32, now + 0.22);
    tg.gain.setValueAtTime(0.45, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    thud.connect(tg);
    tg.connect(masterGain);
    thud.start(now);
    thud.stop(now + 0.3);

    // Accord clair d'arrivée
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0, now + i * 0.08);
      g.gain.linearRampToValueAtTime(0.11, now + i * 0.08 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.9 + i * 0.08);
      o.connect(g);
      g.connect(masterGain);
      o.start(now + i * 0.08);
      o.stop(now + 1.05 + i * 0.08);
    });
  }

  function playAltBeep() {
    if (!initialized || !ctx) return;
    const now = ctx.currentTime;
    if (now - lastBeepTime < 0.6) return;
    lastBeepTime = now;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 920;
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  function update(dt, elapsed, phase, speedKmh, doorOpen, altitudeAgl, isPlaying) {
    if (!initialized || !ctx) return;
    const now = ctx.currentTime;

    if (!isPlaying) {
      engineGain.gain.setTargetAtTime(0.0, now, 0.2);
      windGain.gain.setTargetAtTime(0.04, now, 0.3);
      windFilter.frequency.setTargetAtTime(280, now, 0.3);
      return;
    }

    if (phase === 'PLANE') {
      engineGain.gain.setTargetAtTime(doorOpen ? 0.22 : 0.12, now, 0.2);
      engineFilter.frequency.setTargetAtTime(doorOpen ? 460 : 190, now, 0.2);
      windGain.gain.setTargetAtTime(doorOpen ? 0.26 : 0.04, now, 0.18);
      windFilter.frequency.setTargetAtTime(doorOpen ? 760 : 280, now, 0.18);
    } else if (phase === 'FREEFALL') {
      engineGain.gain.setTargetAtTime(0.0, now, 0.35);
      const norm = Math.min(1, speedKmh / 240);
      windGain.gain.setTargetAtTime(0.24 + norm * 0.48, now, 0.08);
      windFilter.frequency.setTargetAtTime(520 + norm * 1150, now, 0.08);
      if (altitudeAgl < 350) playAltBeep();
    } else if (phase === 'DEPLOYING' || phase === 'CANOPY') {
      engineGain.gain.setTargetAtTime(0.0, now, 0.25);
      const flutter = Math.sin(elapsed * 8.5) * 0.025;
      const norm = Math.min(1, speedKmh / 85);
      windGain.gain.setTargetAtTime(Math.max(0.05, 0.12 + norm * 0.2 + flutter), now, 0.12);
      windFilter.frequency.setTargetAtTime(290 + norm * 420, now, 0.12);
    } else {
      engineGain.gain.setTargetAtTime(0.0, now, 0.2);
      windGain.gain.setTargetAtTime(0.06, now, 0.25);
      windFilter.frequency.setTargetAtTime(260, now, 0.25);
    }
  }

  return {
    unlock,
    update,
    playDoorOpen,
    playDeployWhoosh,
    playGateChime,
    playTouchdown,
  };
}
