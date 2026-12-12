// ================= audio =================
// All synthesized. Phone speakers play almost nothing under ~300 Hz, so every sound keeps its energy in
// 400 Hz - 4 kHz (slaps, clicks, horns, chimes); any low end is only a bonus for headphones.
const AU = { ctx: null, muted: store.get('la_mute', false), lead: 0.03, noise: null, amb: {} };
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// iPhone only: a looping clip of REAL silence lets sound play through the silent switch (an empty clip makes Chrome seek forever)
function silentWav() { const n = 4000, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (o, t) => { for (let i = 0; i < t.length; i++) b[o + i] = t.charCodeAt(i); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); for (let i = 0; i < n; i++) b[44 + i] = 128;
  let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return 'data:audio/wav;base64,' + btoa(s); }
function audioInit() {
  if (DBG.includes('a')) return;
  if (AU.ctx) { if (AU.ctx.state !== 'running') AU.ctx.resume().catch(() => {}); return; }
  try {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    if (IOS) try { const a = new Audio(silentWav()); a.loop = true; a.volume = 0.01; a.play().catch(() => {}); AU.keep = a; } catch (e) {}
    const C = AU.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    AU.lead = Math.min(0.08, Math.max(0.02, (C.baseLatency || 0) * 1.5 + 0.015));
    const len = C.sampleRate * 2, buf = C.createBuffer(1, len, C.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    AU.noise = buf;
    AU.master = C.createGain(); AU.master.gain.value = AU.muted ? 0 : 0.9;
    const comp = C.createDynamicsCompressor(); comp.threshold.value = -15; comp.knee.value = 8; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.2;
    AU.bus = C.createGain(); AU.bus.connect(comp); comp.connect(AU.master); AU.master.connect(C.destination);
    AU.sfx = C.createGain(); AU.sfx.connect(AU.bus);
    AU.mus = C.createGain(); AU.mus.gain.value = 0.32; AU.mus.connect(AU.bus);
    AU.ambG = C.createGain(); AU.ambG.gain.value = 0.5; AU.ambG.connect(AU.bus);
    const ir = C.createBuffer(2, C.sampleRate * 0.7 | 0, C.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 3); }
    AU.verb = C.createConvolver(); AU.verb.buffer = ir; const vg = C.createGain(); vg.gain.value = 0.25; AU.verb.connect(vg); vg.connect(AU.bus);
    ambInit();
  } catch (e) { AU.ctx = null; }
}
for (const ev of ['pointerdown', 'touchend', 'keydown']) addEventListener(ev, () => audioInit(), { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden && AU.ctx) { AU.ctx.resume().catch(() => {}); if (AU.keep) AU.keep.play().catch(() => {}); } });
function setMute(m) { AU.muted = m; store.set('la_mute', m); $('mute').innerHTML = m ? '&#128263;' : '&#128266;'; if (AU.master) AU.master.gain.setTargetAtTime(m ? 0 : 0.9, AU.ctx.currentTime, 0.05); }
$('mute').addEventListener('pointerdown', e => { e.stopPropagation(); audioInit(); setMute(!AU.muted); });
setMute(AU.muted);
function outp(node, bus, wet) { node.connect(bus || AU.sfx); if (wet && AU.verb) { const g = AU.ctx.createGain(); g.gain.value = wet; node.connect(g); g.connect(AU.verb); } }
function tone(type, f0, f1, dur, vol, delay = 0, o = {}) {
  const c = AU.ctx; if (!c) return;
  const t = c.currentTime + AU.lead + delay, osc = c.createOscillator(), g = c.createGain();
  osc.type = type; osc.frequency.setValueAtTime(f0, t); if (f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vib; lg.gain.value = f0 * (o.vd || 0.03); l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + dur + 0.05); }
  const a = o.a || 0.004;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a);
  if (o.hold) g.gain.setValueAtTime(vol, t + a + o.hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let n = osc;
  if (o.bp || o.lp) { const f = c.createBiquadFilter(); f.type = o.bp ? 'bandpass' : 'lowpass'; f.frequency.value = o.bp || o.lp; f.Q.value = o.q || 1; osc.connect(f); n = f; }
  n.connect(g); outp(g, o.bus, o.wet ?? 0.2); osc.start(t); osc.stop(t + dur + 0.05);
}
function noise(dur, freq, q, vol, delay = 0, o = {}) {
  const c = AU.ctx; if (!c) return;
  const t = c.currentTime + AU.lead + delay, s = c.createBufferSource(); s.buffer = AU.noise; s.playbackRate.value = o.rate || 1;
  const f = c.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(freq, t); if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + dur); f.Q.value = q;
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + (o.a || 0.003)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); outp(g, o.bus, o.wet ?? 0.15); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
}
// distance falloff for world sounds: v = volume at the player
function near(x, z, r = 25) { const p = ME ? ME.pos : { x: 0, z: 0 }; const d = Math.hypot(x - p.x, z - p.z); return d > r ? 0 : 1 - d / r; }
const SFXT = {};
function sfx(k, v = 1, x, z) {
  if (!AU.ctx || AU.muted) return;
  if (x != null) { v *= near(x, z); if (v < 0.05) return; }
  const now = AU.ctx.currentTime; if (SFXT[k] && now - SFXT[k] < 0.045) return; SFXT[k] = now;
  const R = Math.random;
  switch (k) {
    case 'step': noise(0.05, 1800 + R() * 900, 1.4, 0.06 * v, 0, { wet: 0 }); break;
    case 'jump': tone('triangle', 420, 760, 0.14, 0.16 * v); noise(0.08, 2600, 1, 0.05 * v); break;
    case 'land': noise(0.1, 900, 1, 0.22 * v); tone('sine', 300, 140, 0.1, 0.12 * v); break;
    case 'bump': noise(0.06, 1300 + R() * 600, 2, 0.16 * v); tone('triangle', 520 + R() * 120, 380, 0.06, 0.07 * v); break;
    case 'shove': noise(0.12, 2200, 0.8, 0.22 * v, 0, { f1: 700 }); tone('square', 330, 220, 0.09, 0.07 * v, 0, { lp: 1800 }); break;
    case 'whoosh': noise(0.28, 700, 0.8, 0.18 * v, 0, { f1: 2600, a: 0.05 }); break;
    case 'thud': noise(0.18, 600, 1.2, 0.34 * v); tone('sine', 220, 90, 0.16, 0.2 * v); noise(0.05, 3200, 2, 0.12 * v, 0.02); break;
    case 'oof': { const f = 300 + R() * 160; tone('sawtooth', f * 1.3, f * 0.8, 0.22, 0.09 * v, 0, { bp: 900, q: 3 }); tone('sawtooth', f * 1.31, f * 0.82, 0.22, 0.05 * v, 0, { bp: 1600, q: 4 }); break; }
    case 'yell': { const f = 380 + R() * 220; tone('sawtooth', f, f * 1.25, 0.18, 0.07 * v, 0, { bp: 1200, q: 3, vib: 9 }); tone('sawtooth', f * 1.25, f * 0.9, 0.2, 0.06 * v, 0.17, { bp: 1100, q: 3 }); break; }
    case 'aunty': tone('sawtooth', 620, 820, 0.12, 0.07 * v, 0, { bp: 1500, q: 4 }); tone('sawtooth', 820, 560, 0.25, 0.07 * v, 0.12, { bp: 1400, q: 4, vib: 7 }); break;
    case 'moo': tone('sawtooth', 210, 160, 0.9, 0.12 * v, 0, { bp: 700, q: 2, a: 0.12, vib: 5 }); tone('sawtooth', 420, 320, 0.9, 0.06 * v, 0, { bp: 1300, q: 3, a: 0.12 }); break;
    case 'auto': for (let i = 0; i < 2; i++) { tone('square', 740, 700, 0.12, 0.08 * v, i * 0.16, { lp: 2600 }); tone('square', 930, 880, 0.12, 0.06 * v, i * 0.16, { lp: 2600 }); } break;
    case 'bus': tone('sawtooth', 440, 430, 0.5, 0.08 * v, 0, { lp: 1600, hold: 0.3 }); tone('sawtooth', 554, 545, 0.5, 0.07 * v, 0, { lp: 1600, hold: 0.3 }); break;
    case 'bell': tone('triangle', 1760, 1700, 0.25, 0.08 * v); tone('triangle', 1760, 1700, 0.25, 0.08 * v, 0.14); break;
    case 'horn': for (const [f, d] of [[466, 0], [370, 0.55]]) { tone('sawtooth', f, f * 0.99, 0.6, 0.12 * v, d, { lp: 2400, a: 0.03, hold: 0.4 }); tone('sawtooth', f * 1.5, f * 1.49, 0.6, 0.06 * v, d, { lp: 3000, a: 0.03, hold: 0.4 }); } break;
    case 'chime': [659, 523, 784].forEach((f, i) => { tone('sine', f, 0, 0.7, 0.13 * v, i * 0.32); tone('sine', f * 2, 0, 0.5, 0.04 * v, i * 0.32); }); break;
    case 'vada': tone('triangle', 660, 990, 0.1, 0.13 * v); tone('triangle', 990, 1320, 0.14, 0.12 * v, 0.08); noise(0.15, 3000, 1, 0.08 * v); break;
    case 'coin': tone('square', 1318, 0, 0.09, 0.06 * v, 0, { lp: 4000 }); tone('square', 1760, 0, 0.18, 0.06 * v, 0.07, { lp: 4000 }); break;
    case 'splash': noise(0.35, 1800, 0.6, 0.28 * v, 0, { f1: 600 }); noise(0.2, 3500, 1, 0.12 * v, 0.05); break;
    case 'slip': tone('triangle', 900, 300, 0.3, 0.1 * v); noise(0.2, 2500, 1, 0.1 * v); break;
    case 'brake': noise(1.2, 3200, 8, 0.12 * v, 0, { a: 0.2, f1: 2200 }); tone('sine', 2900, 2500, 1.2, 0.03 * v, 0, { a: 0.3 }); break;
    case 'clack': noise(0.04, 1400, 3, 0.12 * v); noise(0.04, 1200, 3, 0.1 * v, 0.11); break;
    case 'beep': tone('square', 1500, 0, 0.08, 0.07 * v, 0, { lp: 3500 }); break;
    case 'buzz': tone('square', 220, 210, 0.3, 0.08 * v, 0, { lp: 1400 }); tone('square', 330, 320, 0.3, 0.05 * v, 0, { lp: 1600 }); break;
    case 'punch': tone('square', 1046, 0, 0.1, 0.08 * v, 0, { lp: 4000 }); tone('square', 1568, 0, 0.3, 0.08 * v, 0.1, { lp: 4000 }); break;
    case 'whistle': tone('sine', 2400, 2600, 0.5, 0.1 * v, 0, { vib: 30, vd: 0.05 }); tone('sine', 2400, 2600, 0.2, 0.08 * v, 0.6, { vib: 30, vd: 0.05 }); break;
    case 'stamp': noise(0.08, 900, 1, 0.3 * v); tone('sine', 180, 90, 0.12, 0.2 * v); break;
    case 'ui': tone('triangle', 880, 1100, 0.07, 0.08 * v); break;
    case 'late': [523, 494, 466, 392].forEach((f, i) => tone('triangle', f, f * 0.98, 0.3, 0.1 * v, i * 0.22, { vib: 6 })); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, 0, 0.35, 0.11 * v, i * 0.12)); break;
    case 'clap': for (let i = 0; i < 3; i++) noise(0.05, 1800, 1.5, 0.12 * v, i * 0.03); break;
    case 'chai': voice(330 + R() * 40, ['a', 'a', 'i'], [0.05, 0.22, 0.25], 0.09 * v, 'ch'); voice(330 + R() * 40, ['a', 'i'], [0.2, 0.25], 0.08 * v, 'ch', 0.6); break;
    case 'babble': voice(160 + R() * 240, [pick(VOWS), pick(VOWS)], [0.08 + R() * 0.08, 0.08 + R() * 0.1], 0.035 * v, R() < 0.4 ? pick(['k', 't', 'ch']) : null); break;
    case 'grunt': voice(140 + R() * 90, ['u', 'a'], [0.06, 0.12], 0.12 * v, 'h'); break;
    case 'cheer': for (let i = 0; i < 5; i++) voice(220 + R() * 260, ['e', 'i'], [0.1, 0.3], 0.05 * v, null, i * 0.05); noise(0.6, 1500, 0.5, 0.05 * v, 0, { a: 0.1 }); break;
  }
}
// a tiny formant voice: a buzzy pitch through two vowel filters, with an optional consonant click in front
const FORM = { a: [800, 1250], e: [500, 1900], i: [320, 2300], o: [500, 900], u: [350, 800] }, VOWS = ['a', 'e', 'i', 'o', 'u'];
function voice(f0, vs, ds, vol, cons, delay = 0) {
  const c = AU.ctx; if (!c) return;
  let t = c.currentTime + AU.lead + delay;
  if (cons) { const cf = { ch: 3600, k: 2200, t: 4200, h: 1600 }[cons] || 3000; noise(cons === 'h' ? 0.06 : 0.04, cf, 1.5, vol * 0.9, delay, { wet: 0.05 }); t += 0.03; }
  const osc = c.createOscillator(); osc.type = 'sawtooth';
  const f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(); f1.type = f2.type = 'bandpass'; f1.Q.value = 5; f2.Q.value = 7;
  const g = c.createGain(), g2 = c.createGain(); g2.gain.value = 0.7; g.gain.setValueAtTime(0.0001, t);
  osc.connect(f1); osc.connect(f2); f1.connect(g); f2.connect(g2); g2.connect(g);
  let tt = t; const tot = ds.reduce((a, b) => a + b, 0);
  osc.frequency.setValueAtTime(f0, t); osc.frequency.linearRampToValueAtTime(f0 * 0.88, t + tot);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  vs.forEach((v, i) => { const [a, b] = FORM[v]; f1.frequency.setValueAtTime(a, tt); f2.frequency.setValueAtTime(b, tt); tt += ds[i]; f1.frequency.linearRampToValueAtTime(a, tt); f2.frequency.linearRampToValueAtTime(b, tt); });
  g.gain.setValueAtTime(vol, tt - 0.03); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.04);
  outp(g, null, 0.12); osc.start(t); osc.stop(tt + 0.08);
}
// station announcements in a real voice where the phone has one (Indian English if installed)
let TTSV = null;
function speak(text) {
  if (!text || AU.muted || DBG.includes('a') || !window.speechSynthesis) return;
  try {
    if (!TTSV) { const vs = speechSynthesis.getVoices(); TTSV = vs.find(v => /en[-_]IN/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null; }
    const u = new SpeechSynthesisUtterance(text); if (TTSV) u.voice = TTSV; u.lang = TTSV ? TTSV.lang : 'en-IN'; u.rate = 0.95; u.pitch = 1.05; u.volume = 0.85;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch (e) {}
}
if (window.speechSynthesis) try { speechSynthesis.onvoiceschanged = () => { TTSV = null; }; } catch (e) {}
// ambience: a crowd murmur bed and the train rumble, both gain-controlled every frame
function ambInit() {
  const C = AU.ctx;
  const loop = (freq, q, type) => { const s = C.createBufferSource(); s.buffer = AU.noise; s.loop = true; const f = C.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q; const g = C.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(AU.ambG); s.start(); return { g, f }; };
  AU.amb.crowd = loop(900, 0.9); AU.amb.crowd2 = loop(1800, 2);
  AU.amb.rumble = loop(500, 0.7); AU.amb.wind = loop(1400, 0.4, 'highpass');
  AU.amb.traffic = loop(700, 1.2);
}
function ambSet(k, v) { const a = AU.amb[k]; if (a && AU.ctx) a.g.gain.setTargetAtTime(v, AU.ctx.currentTime, 0.25); }
// music: a quick dhol-and-shaker groove with a two-note brass stab; tempo rises as the clock gets tight
const MUS = { on: false, next: 0, step: 0, bpm: 118, stage: 'lane' };
function musicTick() {
  const C = AU.ctx; if (!C || !MUS.on) return;
  const spb = 60 / MUS.bpm / 4;
  if (MUS.next < C.currentTime) MUS.next = C.currentTime + 0.05;
  while (MUS.next < C.currentTime + 0.2) {
    const s = MUS.step % 32, t = MUS.next - C.currentTime - AU.lead;
    const o = { bus: AU.mus, wet: 0.1 };
    // dhol: low "dha" carries its slap at 600-900 Hz so phones hear it; "tin" is a bright tap
    if (s % 8 === 0 || s === 11 || s === 27) { tone('sine', 190, 90, 0.18, 0.5, t, o); noise(0.05, 750, 1.5, 0.35, t, o); }
    if (s % 8 === 4) { noise(0.07, 2300, 1.2, 0.35, t, o); tone('triangle', 640, 520, 0.08, 0.2, t, o); }
    if (s % 2 === 1) noise(0.03, 6000, 1, 0.12, t, o);
    if (s === 6 || s === 14 || s === 22) tone('triangle', 880, 860, 0.06, 0.16, t, o);
    // bass line in D
    const BL = [146.8, 0, 0, 146.8, 0, 0, 174.6, 0, 196, 0, 0, 196, 0, 220, 196, 0];
    const b = BL[s % 16]; if (b) { tone('sawtooth', b * 2, b * 2, 0.16, 0.12, t, { ...o, lp: 900 }); }
    const S = MUS.stage;
    // the station: a tabla roll and a shaker that never stops
    if (S !== 'lane') { if (s % 4 === 2) tone('triangle', 520, 380, 0.05, 0.14, t, o); if (s === 28 || s === 29 || s === 30) noise(0.04, 1700, 2, 0.22, t, o); }
    // the train: the wheels' clackety rhythm joins the beat
    if (S === 'train' && (s % 16 === 0 || s % 16 === 3)) noise(0.05, 1300, 3, 0.25, t, o);
    // the last dash: a two-note shehnai-ish line on top
    if (S === 'dash' && s % 4 === 0) { const M = [880, 988, 880, 784, 740, 784, 880, 0]; const f = M[(s / 4) % 8]; if (f) tone('sawtooth', f, f, 0.24, 0.035, t, { ...o, bp: 1800, q: 2, vib: 6 }); }
    // brass stab every bar
    if (s === 0 || s === 16) { for (const f of [587, 740]) tone('sawtooth', f, f, 0.22, 0.05, t, { ...o, lp: 2200, a: 0.02 }); }
    if (s === 30) { for (const f of [659, 784]) tone('sawtooth', f, f, 0.12, 0.05, t, { ...o, lp: 2200, a: 0.02 }); }
    MUS.next += spb; MUS.step++;
  }
}
