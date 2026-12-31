/**
 * Procedural Web Audio API soundtrack & SFX for TINYVERSE: The Giant World.
 * Whimsical, cozy miniature-adventure theme (marimba/pluck + warm bass + soft pad + shaker)
 * Zero external MP3 dependencies — works offline & loads instantaneously.
 */

let ctx = null;
let master = null;
let isPlaying = false;
let timer = null;
let stepIdx = 0;

// Cheerful C-major / A-minor adventure progression (MIDI note numbers)
const MELODY = [
  72, 0, 76, 79, 81, 0, 79, 76,  74, 0, 77, 79, 76, 0, 72, 0,
  71, 0, 74, 79, 76, 0, 72, 69,  74, 76, 79, 0, 76, 0, 72, 0
];
const BASS = [
  48, 0, 0, 0, 55, 0, 0, 0,  53, 0, 0, 0, 55, 0, 0, 0,
  45, 0, 0, 0, 52, 0, 0, 0,  50, 0, 55, 0, 48, 0, 0, 0
];
const CHORDS = [
  [60, 64, 67], [60, 64, 67], [53, 57, 60], [55, 59, 62],
  [57, 60, 64], [57, 60, 64], [50, 55, 59], [48, 52, 55]
];

const midiToFreq = m => 440 * Math.pow(2, (m - 69) / 12);

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.28;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return true;
}

function playPluck(freq, time, dur, vol, type = 'triangle') {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, time);
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(vol, time + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(time);
  osc.stop(time + dur + 0.02);
}

function playPadChord(notes, time, dur) {
  notes.forEach(n => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(midiToFreq(n), time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.032, time + 0.14);
    gain.gain.linearRampToValueAtTime(0.0001, time + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(time);
    osc.stop(time + dur + 0.04);
  });
}

function playShaker(time, vol = 0.035) {
  const bufLen = Math.floor(ctx.sampleRate * 0.045);
  const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufLen; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufLen);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 5200;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, time);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(time);
}

function tickMusic() {
  if (!isPlaying || !ctx) return;
  const now = ctx.currentTime + 0.02;
  const i = stepIdx % MELODY.length;

  const m = MELODY[i];
  if (m) {
    // Main warm marimba voice + sparkle octave overtone
    playPluck(midiToFreq(m), now, 0.24, 0.14, 'triangle');
    playPluck(midiToFreq(m + 12), now, 0.10, 0.035, 'sine');
  }
  const b = BASS[i];
  if (b) {
    playPluck(midiToFreq(b), now, 0.42, 0.16, 'sine');
  }
  if (i % 4 === 0) {
    const chord = CHORDS[Math.floor(i / 4) % CHORDS.length];
    playPadChord(chord, now, 0.88);
  }
  if (i % 2 === 1) playShaker(now, 0.028);

  stepIdx++;
}

export function startMusic() {
  if (!ensureCtx()) return false;
  if (isPlaying) return true;
  isPlaying = true;
  stepIdx = 0;
  tickMusic();
  timer = setInterval(tickMusic, 210); // ~142 BPM eighth-note adventure feel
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

// === Crisp Game SFX ===
export function playJumpSfx() {
  if (!isPlaying || !ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(260, now);
  osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
  gain.gain.setValueAtTime(0.11, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
  osc.connect(gain); gain.connect(master);
  osc.start(now); osc.stop(now + 0.17);
}

export function playAttackSfx() {
  if (!isPlaying || !ctx) return;
  const now = ctx.currentTime;
  playShaker(now, 0.14);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(190, now);
  osc.frequency.exponentialRampToValueAtTime(75, now + 0.12);
  gain.gain.setValueAtTime(0.16, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
  osc.connect(gain); gain.connect(master);
  osc.start(now); osc.stop(now + 0.15);
}

export function playStarSfx() {
  if (!isPlaying || !ctx) return;
  const now = ctx.currentTime;
  [880, 1175, 1319].forEach((f, idx) => {
    playPluck(f, now + idx * 0.055, 0.25, 0.12, 'sine');
  });
}

let lastClimbSfx = 0;
export function playClimbSfx() {
  if (!isPlaying || !ctx) return;
  const now = ctx.currentTime;
  if (now - lastClimbSfx < 0.26) return;
  lastClimbSfx = now;
  playPluck(220 + Math.random() * 60, now, 0.07, 0.06, 'triangle');
}
