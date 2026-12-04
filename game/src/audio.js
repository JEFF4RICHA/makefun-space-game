// Procedural sound: no audio files, everything is a WebAudio oscillator
// shaped in code. Silent until the first key press (browsers demand it).
export function createAudio() {
  return { ctx: null, muted: false, hum: null, humGain: null };
}

function ensure(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio.ctx = new Ctx();
    return audio.ctx;
  } catch {
    return null;
  }
}

/** Call from the first user gesture; also starts the engine hum. */
export function unlockAudio(audio) {
  const ctx = ensure(audio);
  if (!ctx || audio.hum) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.value = 42;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 220;
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  audio.hum = osc;
  audio.humGain = gain;
}

/** Engine hum follows thrust: louder and higher while burning. */
export function setThrust(audio, thrusting, speed01) {
  if (!audio.humGain || !audio.ctx) return;
  const target = audio.muted ? 0 : thrusting ? 0.045 + speed01 * 0.03 : 0.012;
  audio.humGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.08);
  audio.hum.frequency.setTargetAtTime(42 + speed01 * 38, audio.ctx.currentTime, 0.1);
}

function blip(audio, freq, dur, type, vol, when = 0) {
  if (audio.muted) return;
  const ctx = ensure(audio);
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

/** Two-note chime when a world is charted. */
export function playDiscovery(audio) {
  blip(audio, 660, 0.35, 'sine', 0.12);
  blip(audio, 990, 0.5, 'sine', 0.1, 0.12);
}

/** Rising ping when a scan goes out. */
export function playScan(audio) {
  blip(audio, 420, 0.4, 'sine', 0.09);
  blip(audio, 840, 0.5, 'sine', 0.06, 0.08);
}

/** Low thud when the hull takes a hit. */
export function playThud(audio) {
  blip(audio, 90, 0.25, 'triangle', 0.16);
}

/** Soft tick when the ship docks and refuels. */
export function playDock(audio) {
  blip(audio, 520, 0.2, 'sine', 0.08);
  blip(audio, 780, 0.3, 'sine', 0.07, 0.1);
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}
