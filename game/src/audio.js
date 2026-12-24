// Saltwind Atlas — audio.js
// All sound is synthesised with WebAudio: no samples, no network. A gentle generative
// folk score (plucked strings over a warm pad, chord changes every two bars, melody
// wandering a pentatonic scale) plus small crafted SFX for footsteps, coins, bells,
// pages, water and the great beacon chime. Starts on first input (autoplay policy),
// M mutes, and the score follows the biome and the time of day.

let ctx = null, master = null, musicGain = null, sfxGain = null;
let muted = false, started = false;
let mood = 'harbour', night = false;
let nextNoteTime = 0, bar = 0, step = 0, timer = null;
const rngState = { a: 1234567 };
function rnd() {
  rngState.a = (rngState.a * 1103515245 + 12345) & 0x7fffffff;
  return rngState.a / 0x7fffffff;
}

const MOODS = {
  harbour:  { tempo: 84,  chords: [[130.81,196.00,261.63],[110.00,164.81,220.00],[87.31,130.81,174.61],[98.00,146.83,196.00]], scale:[261.63,293.66,329.63,392.00,440.00,523.25] },
  farmland: { tempo: 92,  chords: [[146.83,220.00,293.66],[130.81,196.00,261.63],[110.00,164.81,220.00],[123.47,185.00,246.94]], scale:[293.66,329.63,369.99,440.00,493.88,587.33] },
  forest:   { tempo: 72,  chords: [[110.00,164.81,261.63],[98.00,146.83,246.94],[87.31,130.81,220.00],[110.00,164.81,261.63]], scale:[220.00,261.63,293.66,329.63,392.00,440.00] },
  marsh:    { tempo: 66,  chords: [[98.00,146.83,220.00],[87.31,130.81,196.00],[82.41,123.47,185.00],[98.00,146.83,220.00]], scale:[196.00,220.00,261.63,293.66,329.63,392.00] },
  desert:   { tempo: 78,  chords: [[110.00,164.81,220.00],[116.54,174.61,233.08],[110.00,164.81,220.00],[98.00,155.56,196.00]], scale:[220.00,233.08,293.66,329.63,349.23,440.00] },
  steppe:   { tempo: 96,  chords: [[130.81,196.00,261.63],[146.83,220.00,293.66],[164.81,246.94,329.63],[146.83,220.00,293.66]], scale:[261.63,293.66,329.63,392.00,440.00,587.33] },
  canyon:   { tempo: 80,  chords: [[123.47,185.00,246.94],[110.00,164.81,220.00],[98.00,146.83,196.00],[110.00,164.81,220.00]], scale:[246.94,293.66,329.63,369.99,440.00,493.88] },
  highland: { tempo: 74,  chords: [[110.00,164.81,261.63],[130.81,196.00,293.66],[98.00,146.83,246.94],[110.00,164.81,261.63]], scale:[220.00,261.63,329.63,392.00,440.00,523.25] },
  snow:     { tempo: 62,  chords: [[130.81,196.00,329.63],[110.00,164.81,293.66],[87.31,130.81,261.63],[98.00,146.83,293.66]], scale:[329.63,392.00,440.00,523.25,587.33,659.25] },
  lake:     { tempo: 70,  chords: [[146.83,220.00,329.63],[130.81,196.00,293.66],[110.00,164.81,261.63],[130.81,196.81,293.66]], scale:[293.66,329.63,392.00,440.00,523.25,587.33] },
};

export function audioInit() {
  if (started) { if (ctx && ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) { return; }
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9;
  const delay = ctx.createDelay(1); delay.delayTime.value = 0.28;
  const fb = ctx.createGain(); fb.gain.value = 0.22;
  const wet = ctx.createGain(); wet.gain.value = 0.16;
  master.connect(ctx.destination);
  master.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(ctx.destination);
  musicGain = ctx.createGain(); musicGain.gain.value = 0.5; musicGain.connect(master);
  sfxGain = ctx.createGain(); sfxGain.gain.value = 0.9; sfxGain.connect(master);
  started = true;
  nextNoteTime = ctx.currentTime + 0.1;
  timer = setInterval(schedule, 90);
}
export function audioSetMood(regionId, isNight) {
  if (MOODS[regionId]) mood = regionId;
  night = !!isNight;
}
export function audioToggleMute() {
  muted = !muted;
  if (master) master.gain.linearRampToValueAtTime(muted ? 0 : 0.9, ctx.currentTime + 0.15);
  return muted;
}
export const audioMuted = () => muted;

function pluck(freq, time, vol, dur) {
  if (!ctx) return;
  const osc = ctx.createOscillator(); osc.type = 'triangle'; osc.frequency.value = freq;
  const osc2 = ctx.createOscillator(); osc2.type = 'sine'; osc2.frequency.value = freq * 2;
  const g = ctx.createGain(); const g2 = ctx.createGain(); g2.gain.value = 0.25;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2400;
  g.gain.setValueAtTime(0, time);
  g.gain.linearRampToValueAtTime(vol, time + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  osc.connect(f); osc2.connect(g2); g2.connect(f); f.connect(g); g.connect(musicGain);
  osc.start(time); osc2.start(time); osc.stop(time + dur + 0.05); osc2.stop(time + dur + 0.05);
}
function pad(freq, time, dur, vol) {
  if (!ctx) return;
  const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, time);
  g.gain.linearRampToValueAtTime(vol, time + dur * 0.3);
  g.gain.linearRampToValueAtTime(0, time + dur);
  osc.connect(g); g.connect(musicGain);
  osc.start(time); osc.stop(time + dur + 0.05);
}
function schedule() {
  if (!ctx || muted) { if (ctx) nextNoteTime = Math.max(nextNoteTime, ctx.currentTime + 0.05); return; }
  const m = MOODS[mood] || MOODS.harbour;
  const spb = 60 / m.tempo / 2;
  while (nextNoteTime < ctx.currentTime + 0.35) {
    const chord = m.chords[Math.floor(bar / 2) % m.chords.length];
    if (step === 0) {
      for (const f of chord) pad(f, nextNoteTime, spb * 16, night ? 0.035 : 0.05);
      pluck(chord[0] / 2, nextNoteTime, 0.16, 1.6);
    }
    if (step % 4 === 2) pluck(chord[1], nextNoteTime, 0.07, 1.1);
    if (step % 8 === 6) pluck(chord[2], nextNoteTime, 0.06, 1.2);
    const density = night ? 0.34 : 0.52;
    if (rnd() < density) {
      const idx = Math.floor(rnd() * m.scale.length);
      pluck(m.scale[idx] * (rnd() < 0.18 ? 2 : 1), nextNoteTime, 0.10 + rnd() * 0.05, 1.4);
    }
    if (rnd() < 0.05) bell(m.scale[m.scale.length - 1] * 2, nextNoteTime, 0.05);
    nextNoteTime += spb;
    step++;
    if (step >= 8) { step = 0; bar++; }
  }
}
function bell(freq, time, vol) {
  if (!ctx) return;
  for (const [mul, v, d] of [[1, 1, 2.2], [2.76, 0.4, 1.1], [5.4, 0.15, 0.5]]) {
    const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = freq * mul;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol * v, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + d);
    osc.connect(g); g.connect(sfxGain);
    osc.start(time); osc.stop(time + d + 0.05);
  }
}
function noise(time, dur, vol, filterFreq, type) {
  if (!ctx) return;
  const len = Math.max(1, (ctx.sampleRate * dur) | 0);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = filterFreq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(sfxGain);
  src.start(time);
}
function tone(freq, dur, vol, type, slideTo) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator(); osc.type = type || 'sine'; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); g.connect(sfxGain);
  osc.start(t); osc.stop(t + dur + 0.05);
}

export function sfx(name) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  switch (name) {
    case 'step': noise(t, 0.07, 0.05, 700); break;
    case 'stepSnow': noise(t, 0.11, 0.07, 1600, 'bandpass'); break;
    case 'stepWater': noise(t, 0.16, 0.06, 900); tone(320, 0.12, 0.02, 'sine', 180); break;
    case 'coin': tone(1318.5, 0.09, 0.08, 'square'); setTimeout(() => tone(1760, 0.22, 0.07, 'square'), 55); break;
    case 'page': noise(t, 0.18, 0.08, 3200, 'highpass'); break;
    case 'pickup': tone(659.25, 0.12, 0.09, 'triangle'); setTimeout(() => tone(987.77, 0.2, 0.09, 'triangle'), 70); break;
    case 'quest': [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => setTimeout(() => pluck(f, ctx.currentTime, 0.16, 1.4), i * 110)); break;
    case 'beacon': bell(392, t, 0.22); bell(587.33, t + 0.25, 0.18); bell(783.99, t + 0.55, 0.16); noise(t, 1.2, 0.03, 500); break;
    case 'bell': bell(880, t, 0.14); break;
    case 'cart': noise(t, 0.09, 0.06, 500); tone(140, 0.08, 0.05, 'triangle', 110); break;
    case 'splash': noise(t, 0.35, 0.09, 1200); break;
    case 'gull': tone(1560, 0.16, 0.035, 'sawtooth', 1180); setTimeout(() => tone(1420, 0.14, 0.03, 'sawtooth', 1050), 150); break;
    case 'heron': tone(740, 0.2, 0.04, 'triangle', 520); break;
    case 'sheep': tone(440, 0.18, 0.04, 'square', 415); break;
    case 'error': tone(196, 0.18, 0.07, 'triangle', 174); break;
    case 'rest': [392, 523.25, 659.25].forEach((f, i) => setTimeout(() => pad(f, ctx.currentTime, 1.6, 0.08), i * 160)); break;
    case 'win': [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1318.5].forEach((f, i) =>
      setTimeout(() => { pluck(f, ctx.currentTime, 0.17, 1.8); bell(f, ctx.currentTime, 0.06); }, i * 150)); break;
    case 'click': tone(880, 0.05, 0.05, 'triangle'); break;
    case 'talk': tone(520 + Math.random() * 160, 0.07, 0.035, 'triangle'); break;
    case 'thunder': noise(t, 1.4, 0.10, 220); break;
    case 'wind': noise(t, 1.8, 0.045, 600, 'bandpass'); break;
  }
}
