/**
 * Epic Procedural Action-Adventure Soundtrack & SFX for TINYVERSE: The Giant World.
 * Driving kick/snare/hi-hat drums, octave bass, heroic synth lead, shimmering arpeggio & warm pads.
 * 100% Web Audio API — zero external MP3 dependencies, instant load.
 */

let ctx = null;
let master = null;
let musicBus = null;
let isPlaying = false;
let timer = null;
let stepIdx = 0;

// Heroic D-minor / F-major / Bb-major / C-major adventure progression (32 eighth-note steps)
const LEAD = [
  74, 0, 77, 81,  82, 0, 81, 77,   79, 0, 77, 74,  76, 0, 0, 0,
  77, 0, 81, 84,  86, 0, 84, 81,   82, 0, 81, 79,  81, 0, 79, 76
];
const ARP = [
  62, 65, 69, 74,  62, 65, 69, 74,  65, 69, 72, 77,  64, 67, 72, 76,
  65, 69, 72, 77,  62, 65, 69, 74,  58, 62, 65, 70,  60, 64, 67, 72
];
const BASS = [
  38, 0, 50, 38,  38, 0, 50, 41,   41, 0, 53, 41,  40, 0, 52, 40,
  41, 0, 53, 41,  38, 0, 50, 38,   34, 0, 46, 34,  36, 0, 48, 36
];
const PADS = [
  [50, 53, 57], [50, 53, 57], [53, 57, 60], [52, 55, 60],
  [53, 57, 60], [50, 53, 57], [46, 50, 53], [48, 52, 55]
];

const m2f = m => 440 * Math.pow(2, (m - 69) / 12);

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.34;
    master.connect(ctx.destination);

    musicBus = ctx.createGain();
    musicBus.gain.value = 0.72;
    musicBus.connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return true;
}

function playKick(t) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(145, t);
  osc.frequency.exponentialRampToValueAtTime(42, t + 0.13);
  gain.gain.setValueAtTime(0.42, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  osc.connect(gain); gain.connect(musicBus);
  osc.start(t); osc.stop(t + 0.18);
}

function playSnare(t, vol = 0.22) {
  const len = Math.floor(ctx.sampleRate * 0.11);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass'; f.frequency.value = 2100; f.Q.value = 0.9;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
  src.connect(f); f.connect(g); g.connect(musicBus);
  src.start(t);

  const body = ctx.createOscillator();
  const bg = ctx.createGain();
  body.type = 'triangle';
  body.frequency.setValueAtTime(210, t);
  body.frequency.exponentialRampToValueAtTime(110, t + 0.06);
  bg.gain.setValueAtTime(vol * 0.55, t);
  bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  body.connect(bg); bg.connect(musicBus);
  body.start(t); body.stop(t + 0.08);
}

function playHat(t, vol = 0.055) {
  const len = Math.floor(ctx.sampleRate * 0.04);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'highpass'; f.frequency.value = 7200;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
  src.connect(f); f.connect(g); g.connect(musicBus);
  src.start(t);
}

function playLead(freq, t, dur, vol = 0.13) {
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  osc1.type = 'sawtooth';
  osc2.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, t);
  osc2.frequency.setValueAtTime(freq * 1.004, t); // subtle chorus detune
  f.type = 'lowpass';
  f.frequency.setValueAtTime(2600, t);
  f.frequency.exponentialRampToValueAtTime(1100, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.014);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc1.connect(f); osc2.connect(f); f.connect(g); g.connect(musicBus);
  osc1.start(t); osc2.start(t);
  osc1.stop(t + dur + 0.02); osc2.stop(t + dur + 0.02);
}

function playBass(freq, t, dur) {
  const osc = ctx.createOscillator();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(freq, t);
  f.type = 'lowpass';
  f.frequency.setValueAtTime(480, t);
  f.frequency.exponentialRampToValueAtTime(180, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.24, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(f); f.connect(g); g.connect(musicBus);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function playPad(notes, t, dur) {
  notes.forEach(n => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(m2f(n), t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.042, t + 0.16);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(musicBus);
    osc.start(t); osc.stop(t + dur + 0.03);
  });
}

function playPluck(freq, t, dur, vol = 0.09, type = 'triangle') {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); g.connect(master);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function tickMusic() {
  if (!isPlaying || !ctx) return;
  const now = ctx.currentTime + 0.02;
  const i = stepIdx % 32;

  // Driving drum pattern (4-on-floor adventure groove)
  if (i % 4 === 0 || i % 8 === 6) playKick(now);
  if (i % 4 === 2) playSnare(now, 0.20);
  playHat(now, i % 2 === 1 ? 0.065 : 0.035);

  // Bassline
  if (BASS[i]) playBass(m2f(BASS[i]), now, 0.20);

  // Shimmering synth arpeggio
  playPluck(m2f(ARP[i]), now, 0.14, 0.042, 'triangle');

  // Heroic lead melody
  if (LEAD[i]) playLead(m2f(LEAD[i]), now, 0.28, 0.115);

  // Warm chord pads every half-bar
  if (i % 4 === 0) playPad(PADS[Math.floor(i / 4) % PADS.length], now, 0.90);

  stepIdx++;
}

export function startMusic() {
  if (!ensureCtx()) return false;
  if (isPlaying) return true;
  isPlaying = true;
  stepIdx = 0;
  tickMusic();
  timer = setInterval(tickMusic, 185); // ~162 eighth-note pulse (energetic 128 BPM vibe!)
  return true;
}

export function stopMusic() {
  isPlaying = false;
  if (timer) { clearInterval(timer); timer = null; }
}

export function toggleMusic() {
  if (isPlaying) { stopMusic(); return false; }
  return startMusic();
}

export function isMusicPlaying() {
  return isPlaying;
}

// === Action SFX ===
export function playJumpSfx() {
  if (!isPlaying || !ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(240, now);
  osc.frequency.exponentialRampToValueAtTime(560, now + 0.15);
  g.gain.setValueAtTime(0.14, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
  osc.connect(g); g.connect(master);
  osc.start(now); osc.stop(now + 0.18);
}

export function playAttackSfx(weaponType = 'tools') {
  if (!isPlaying || !ctx) return;
  const now = ctx.currentTime;
  if (weaponType === 'axe') {
    // Heavy flaming axe cleave!
    playSnare(now, 0.28);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.22);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc.connect(g); g.connect(master);
    osc.start(now); osc.stop(now + 0.25);
  } else {
    // Electric shockwave wrench/tool zap!
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.16);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(g); g.connect(master);
    osc.start(now); osc.stop(now + 0.19);
  }
}

export function playHitSfx() {
  if (!isPlaying || !ctx) return;
  const now = ctx.currentTime;
  playSnare(now, 0.24);
  playKick(now);
}

export function playStarSfx() {
  if (!isPlaying || !ctx) return;
  const now = ctx.currentTime;
  [880, 1108, 1319, 1760].forEach((f, idx) => {
    playPluck(f, now + idx * 0.05, 0.26, 0.12, 'sine');
  });
}

let lastClimbSfx = 0;
export function playClimbSfx() {
  if (!isPlaying || !ctx) return;
  const now = ctx.currentTime;
  if (now - lastClimbSfx < 0.24) return;
  lastClimbSfx = now;
  playPluck(260 + Math.random() * 80, now, 0.06, 0.07, 'triangle');
}
