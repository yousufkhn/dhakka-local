// ================= setting up the morning =================
let T_now = 0;
let KALYAN = null, DOWN = null;
function spawnThane() {
  const side1 = TRAIN.z < 0 ? -1 : 1; // the edge the 9:01 will come in on (as everyone first thinks)
  const s0 = CHANGE ? -1 : side1;
  // waiting on the island: thickest near the stairs and the middle of the train
  for (let i = 0; i < 58; i++) {
    const x = rnd() < 0.5 ? rr(-20, 50) : rr(-85, 85), s = rnd() < 0.72 ? s0 : -s0;
    const z = s * rr(1.7, 4.1);
    if (x > 1 && x < 17 && Math.abs(z) < 1.8) continue;
    waiter(x, z, s, { y: PFY });
  }
  // chai wala, coolie, a man asleep on a bench
  const ch = makeChar(-30, 2.4, { kind: 'vendor', y: PFY }); ch.prop = 2; ch.ai = { t: 'chai', pts: [[-30, 2.6], [30, 2.6], [30, -2.6], [-30, -2.6]], i: 1, call: 2 };
  const cf = makeChar(0.7, 24, { kind: 'vendor', y: FOBY }); cf.prop = 2; cf.ai = { t: 'chai', pts: [[0.7, 26], [0.8, -16], [-0.8, -16], [-0.7, 26]], i: 1, call: 3 };
  const co = makeChar(60, -2, { kind: 'coolie', y: PFY }); co.prop = 1; co.propC = 0x3a5a8a; co.ai = { t: 'chai', pts: [[60, -2], [-60, -2.2], [-60, 2.2], [60, 2.2]], i: 1, call: 9 };
  const sl = makeChar(-66, 0.1, { kind: 'uncle', y: PFY, yaw: 0 }); sl.state = 'sit'; sl.ai = { t: 'static' }; sl.faceYaw = 0;
  // platform 3/4 across the tracks (just for the view)
  for (let i = 0; i < 16; i++) waiter(rr(-80, 80), rr(10, 17), -1, { y: PFY });
  // the lane: people walking to the station with you, and a few going the other way
  for (let i = 0; i < 16; i++) { const z = rr(78, 146), x = rr(-3.5, 3.5); walker(x, z, toPlatformPath(s0), { end: 'wait', side: s0, spd: rr(1.1, 1.6) }).ai.side = s0; }
  for (let i = 0; i < 6; i++) walker(rr(-3, 3), rr(76, 120), [[rr(-3, 3), 151]], { spd: rr(0.9, 1.3) });
  // kids playing cricket
  const bat = makeChar(-2.5, 139.5, { kind: 'kid', yaw: Math.PI }); bat.ai = { t: 'static', face: -0.4 };
  const bowl = makeChar(3, 133.5, { kind: 'kid', yaw: 0 }); bowl.ai = { t: 'static', face: Math.PI + 0.4 };
  // the ticket queue
  for (let i = 0; i < 5; i++) { const c = makeChar(SPOTS.queue.x + i * 0.75, SPOTS.queue.z, { kind: pick(['uncle', 'aunty', 'office']) }); c.ai = { t: 'static', face: -Math.PI / 2 }; QUEUE.people.push(c); }
  // hall crowd
  for (let i = 0; i < 8; i++) walker(rr(-10, 10), rr(42, 54), [[rr(-1.4, 1.4), 46], ...toPlatformPath(s0).slice(3)], { end: 'wait', side: s0 });
}
function toPlatformPath(s) { return [[rr(-3, 3), 75], [rr(-2, 2), 63], [rr(-2, 2), 57], [rr(-1.4, 1.4), 47], [rr(-1.4, 1.4), 31.5], [rr(-1.2, 1.2), 1.2], [4, rr(-1.1, -0.2)], [16.6, rr(-1.1, -0.2)], [rr(18, 70), s * rr(1.8, 4)]]; }
// people keep coming: off trains, up the stairs, across the bridge, out to the street
const SPAWN = { up: 0, down: 0 };
function spawnTick(dt) {
  const n = CH.length;
  if (GAME.leg === 'lane' || GAME.leg === 'station' || GAME.leg === 'platform') {
    SPAWN.up -= dt; SPAWN.down -= dt;
    if (SPAWN.up < 0 && n < 200) { SPAWN.up = rr(1.4, 2.6); const lz = rr(0.35, 1.15); walker(rr(17, 30), lz, [[16.5, lz], [3, lz], [rr(-1.5, 1.5), 3], [rr(-1.5, 1.5), 31], [rr(-1.5, 1.5), 46.5], [rr(-10, 10), 57], [rr(-60, 60), 58.5]], { y: PFY, spd: rr(1.4, 2) }); }
    if (SPAWN.down < 0 && n < 200 && GAME.clock < H(9, 0)) { SPAWN.down = rr(1.6, 3); const s0 = TRAIN.z < 0 ? -1 : 1; walker(rr(-40, 40), 58.5, [[rr(-2, 2), 57], [rr(-1.4, 1.4), 47], [rr(-1.4, 1.4), 31.5], [rr(-1.2, 1.2), 1.2], [4, rr(-1.1, -0.2)], [16.6, rr(-1.1, -0.2)], [rr(18, 70), s0 * rr(1.8, 4)]], { end: 'wait', side: s0 }); }
  }
  // tidy up: far away people, finished paths
  const mx = ME.pos.x;
  for (const c of CH) if (!c.dead && !c.isMe && c.carrier !== TRAIN && Math.abs(c.pos.x - mx) > 260) killChar(c);
  if (CH.some(c => c.dead)) CH = CH.filter(c => !c.dead);
}
// which coach gets real people: the one you are at
function coachTick() {
  const T = TRAIN, me = ME;
  if (T.mode === 'away') return;
  T.focusK = clamp(Math.round((me.pos.x - T.x) / (CO_L + CO_GAP) + (NCO - 1) / 2), 0, NCO - 1);
  const near = Math.abs(me.pos.z - T.z) < 9 && me.pos.x > T.x + T.minX - 6 && me.pos.x < T.x + T.maxX + 6;
  if (!near) return;
  let k = T.coachAt(me.pos.x);
  if (k < 0) { const lx = me.pos.x - T.x; k = clamp(Math.round(lx / (CO_L + CO_GAP) + (NCO - 1) / 2), 0, NCO - 1); }
  const C = T.coaches[k];
  if (!C.active && (me.carrier === T || T.mode === 'arrive' || T.mode === 'dwell' || T.mode === 'depart' && T.vx < 7)) {
    // switch which coach is real (only if you're not riding in the old one)
    for (let j = 0; j < NCO; j++) if (j !== k && T.coaches[j].active && me.carrier !== T && Math.abs(coX(j) + T.x - me.pos.x) > 24) { depopulateCoach(j); packCoach(j, [Math.sign(me.pos.z - T.z) || 1]); }
    unpackCoach(k); populateCoach(k, { fill: GAME.atCSMT ? 0 : undefined });
  }
}
// ---- boot ----
function boot() {
  makeTimetable();
  if (CHANGE) for (let i = 1; i < TT.length; i++) TT[i].pf = 6;
  buildTrain(); trainZ(CHANGE ? 6.5 : -6.5); TRAIN.mode = 'away'; TRAIN.x = -900; TRAIN.group.position.x = -900;
  // the line is built for whichever track the 9:01 really uses; before the announcement it shows on platform 5
  buildThane(); buildLine(); artFlush();
  if (CHANGE) trainZ(-6.5);
  KALYAN = makeOtherTrain(20.5, 1); KALYAN.v = 13;
  DOWN = makeOtherTrain((CHANGE ? 6.5 : -6.5) + (CHANGE ? 4.6 : -4.6), -1);
  ME = makeChar(SPOTS.start.x, SPOTS.start.z, { kind: 'me', isMe: true, look: ME_LOOK, yaw: Math.PI });
  ME.prop = 3; ME.pushW = KIND.me.push; ME.spd = RUN_SPD;
  spawnThane();
  // the office: guard, boss, a few colleagues
  const g = makeChar(SPOTS.guard.x, SPOTS.guard.z, { kind: 'uncle', yaw: -Math.PI / 2 }); g.look.top = 0x4a5a7a; g.look.pants = 0x4a5a7a; g.ai = { t: 'static', face: -Math.PI / 2 };
  BOSS = makeChar(SPOTS.thumb.x - 0.2, SPOTS.thumb.z + 1.6, { kind: 'uncle', yaw: -Math.PI / 2 }); BOSS.look.top = 0xf4f0e6; BOSS.look.must = true; BOSS.look.wide = 1.3; BOSS.ai = { t: 'static', face: -Math.PI / 2 };
  for (let i = 0; i < 4; i++) { const c = makeChar(SPOTS.office.x + rr(-3, 4), SPOTS.office.z + rr(-5, 5), { kind: 'office' }); c.ai = { t: 'static', face: rr(-3, 3) }; c.phone = true; }
  const tc = makeChar(SPOTS.gate.x - 1.2, SPOTS.gate.z, { kind: 'tc', yaw: -Math.PI / 2 }); tc.look.top = 0x1a1a1a; tc.look.pants = 0xffffff; tc.ai = { t: 'tc', z0: SPOTS.gate.z };
  CAM.yaw = Math.PI; CAM.snap = true;
  GAME.phase = 'title';
}
// ---- the start button: one click and you're running ----
function startRun() {
  if (QS.get('skip') === 'pf') { GAME.clock = H(8, 58, 30); ME.pos.x = 30; ME.pos.z = (TRAIN.z < 0 || CHANGE ? -1 : 1) * -3.5 * -1; ME.pos.z = CHANGE ? 3.5 : -3.5; ME.pos.y = PFY; CAM.snap = true; GAME.events.kalyan = 1; }
  $('start').style.display = 'none';
  audioInit(); GAME.phase = 'run'; GAME.ctl = true; MUS.on = true; MUS.next = 0;
  tip(TOUCH ? 'Stick to run &middot; <kbd>PUSH</kbd> push / dive &middot; <kbd>JUMP</kbd> jump' : '<kbd>WASD</kbd> run &middot; <kbd>Space</kbd> jump &middot; <kbd>E</kbd> / click push, dive', 4.5);
  setTimeout(() => say('Punch in by 10:00!', 1.6), 600);
}
$('goBtn').addEventListener('click', e => { e.stopPropagation(); startRun(); });
$('againBtn').addEventListener('click', () => { try { sessionStorage.setItem('la_go', '1'); } catch (e) {} location.href = location.pathname + (QS.get('dbg') ? '?dbg=' + QS.get('dbg') : ''); });
if (TOUCH) $('keys').textContent = 'Left thumb runs. PUSH pushes, dives and grabs. JUMP jumps.';
// ---- main loop: fixed 60 Hz steps ----
const STEP = 1 / 60;
let acc = 0, last = performance.now(), frames = 0, fpsT = 0, FPS = 60;
function step(dt) {
  T_now += dt;
  if (QS.has('log') && Math.floor(T_now * 60) % 300 === 0) { const T = TRAIN; console.log(`t=${T_now.toFixed(0)} ${clockStr(GAME.clock)}:${String(Math.floor(GAME.clock % 60)).padStart(2,'0')} leg=${GAME.leg} me=${ME.pos.x.toFixed(1)},${ME.pos.y.toFixed(1)},${ME.pos.z.toFixed(1)} ${ME.state} car=${ME.carrier ? 'T' : '-'} hang=${ME.hang} T=${T.mode} ${T.x.toFixed(0)} v=${T.vx.toFixed(1)} ti=${GAME.ti} n=${CH.length} rag=${ragCount} tum=${STATS.tumbles} miss=${STATS.missed}`); }
  if (GAME.phase === 'run' && !GAME.ended) GAME.clock += dt * (GAME.rate = clockRate());
  playerTick(dt);
  aiTick(dt);
  if (GAME.lockMe && QUEUE.me && !QUEUE.done) { } else if (GAME.lockMe && ME.state === 'walk') { ME.want.x = ME.want.z = 0; }
  queueTick(dt);
  trainMotion(dt);
  moverTick(dt); otherTick(dt);
  if (KALYAN.on && KALYAN.stopAt != null) { const rem = KALYAN.stopAt - KALYAN.x; if (rem > 0 && KALYAN.v > 0) KALYAN.v = Math.min(KALYAN.v, Math.sqrt(2 * 1.1 * rem) + 0.2); }
  hashBuild();
  for (const c of CH) if (!c.dead) moveChar(c, dt);
  hashBuild();
  separate(dt);
  hazTick(dt);
  if (GAME.phase === 'run') {
    legTick(); rideTick(dt); hangTick(dt); coachTick(); strandedTick(dt); officeTick(dt);
    if (GAME.leg === 'lane' || GAME.leg === 'station' || GAME.leg === 'platform' || GAME.leg === 'boarded') thaneEvents();
    // a missed train at Thane: the next one in the timetable
    const T = TRAIN;
    if (GAME.missed && GAME.missed.st === 'THANE' && T.x > 420) { GAME.missed = null; GAME.ti++; if (GAME.ti >= TT.length - 1) { const l = TT[TT.length - 1], f = !l.fast, a = l.arr + 240; TT.push({ label: clockStr(a + 30), fast: f, arr: a, dep: a + 30, pf: l.pf, dly: 0 }); } T.mode = 'away'; }
    // trains the other way while you ride
    if (GAME.leg === 'train' && T.vx > 10 && !DOWN.on && rnd() < dt * 0.12) { sendOther(DOWN, ME.pos.x + 260); }
  }
  spawnTick(dt);
}
const BAB = { t: 1 }, SPEEDL = $('speed');
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (document.hidden) return;
  readInput();
  if (QS.has('auto') && GAME.phase === 'run') autoPilot(dt);
  const TSC = DBG.includes('g') ? 8 : DBG.includes('f') ? 4 : 1;
  // hit-stop: a big hit freezes the world for a blink (the camera keeps moving)
  let sdt = dt; if (HIT.t > 0) { HIT.t -= dt; sdt = dt * 0.05; } else if (SLOW.t > 0) { SLOW.t -= dt; sdt = dt * 0.3; }
  acc += sdt * TSC; let n = 0;
  while (acc >= STEP && n < 3 * TSC) { step(STEP); acc -= STEP; n++; }
  if (n === 3 * TSC) acc = 0;
  for (const c of CH) if (!c.dead && c.state !== 'rag') poseChar(c, sdt);
  camTick(dt);
  drawChars(); fxTick(sdt); burstTick(dt); artTick(dt); hudTick(dt);
  SPEEDL.style.opacity = clamp((PL.boost > 0 ? 0.5 : 0) + (ME.hang ? clamp(TRAIN.vx / 25, 0, 0.6) : 0) + (SLOW.t > 0 ? 0.4 : 0), 0, 0.8).toFixed(2);
  // sound beds follow where you are
  if (AU.ctx) {
    const L = GAME.leg, crowdV = L === 'lane' ? 0.3 : L === 'csmt' ? 0.6 : 0.5;
    ambSet('crowd', crowdV * 0.5); ambSet('crowd2', crowdV * 0.25);
    ambSet('rumble', ME.carrier === TRAIN ? clamp(TRAIN.vx / 20, 0, 1) * 0.5 : 0.05);
    ambSet('traffic', ME.pos.z > 50 || L === 'csmt' || L === 'office' ? 0.25 : 0.05);
    if (!ME.hang) ambSet('wind', ME.carrier === TRAIN ? TRAIN.vx / 120 : 0);
    if (ME.carrier === TRAIN && TRAIN.vx > 4) { TRAIN.clackD = (TRAIN.clackD || 0) + TRAIN.vx * dt; if (TRAIN.clackD > 20) { TRAIN.clackD = 0; sfx('clack', 0.7); } }
    MUS.bpm = GAME.clock > H(9, 50) ? 136 : GAME.leg === 'platform' && TRAIN.mode === 'arrive' ? 126 : 118;
    MUS.stage = GAME.leg === 'lane' ? 'lane' : GAME.leg === 'train' || GAME.leg === 'boarded' ? 'train' : GAME.leg === 'csmt' || GAME.leg === 'office' || GAME.clock > H(9, 50) ? 'dash' : 'station';
    // crowd chatter: little voices from whoever is around you
    BAB.t -= dt; if (BAB.t < 0) { let n = 0, pickC = null; forNear(ME.pos.x, ME.pos.z, 9, o => { if (!o.isMe && o.state !== 'rag') { n++; if (rnd() < 0.2) pickC = o; } }); BAB.t = n > 12 ? rr(0.12, 0.3) : n > 4 ? rr(0.4, 0.9) : rr(1.2, 2.5); if (pickC && n > 2) sfx('babble', Math.min(1, n / 12), pickC.pos.x, pickC.pos.z); }
    musicTick();
  }
  if (!DBG.includes('r') || frames % 20 === 0 || window.__SHOT) renderer.render(scene, camera);
  frames++; fpsT += dt; if (fpsT > 1) { FPS = frames / fpsT; frames = 0; fpsT = 0; if (DBG.includes('s')) setT('wsub', FPS.toFixed(0) + ' fps ' + CH.length); }
}
// test autopilot (?auto): runs toward each goal, shoves when stuck, leans in on the footboard, punches in
const AP = { stuck: 0, lastP: null, t: 0 };
function autoPilot(dt) {
  const me = ME, o = GAME.obj; AP.t += dt;
  let wx = 0, wz = 0;
  if (o) { const dx = o.x - me.pos.x, dz = o.z - me.pos.z, d = Math.hypot(dx, dz); if (d > 0.4) { wx = dx / d; wz = dz / d; } }
  if (GAME.leg === 'train' || GAME.leg === 'boarded') { const dz = TRAIN.z - me.pos.z; if (Math.abs(dz) > 0.6) { wz = Math.sign(dz) * 0.7; wx = 0; } else { wx = wz = 0; } if (GAME.atCSMT && o) { const dx = o.x - me.pos.x, dz = o.z - me.pos.z, d = Math.hypot(dx, dz); wx = dx / d; wz = dz / d; } }
  if (GAME.leg === 'platform' && o && (TRAIN.mode === 'dwell' || TRAIN.vx < 3)) { const dx = o.x - me.pos.x; const edge = Math.abs(Math.abs(me.pos.z) - 4.65) < 0.7; if (edge && Math.abs(dx) > 0.12) { wx = Math.sign(dx); wz = 0.15 * Math.sign(o.z - me.pos.z); } }
  if (GAME.leg === 'platform' && !(TRAIN.mode === 'dwell' || TRAIN.mode === 'arrive' && TRAIN.vx < 4 && Math.abs(TRAIN.x) < 60)) { if (o) { const dx = o.x - me.pos.x, dz = o.z - me.pos.z, d = Math.hypot(dx, dz); if (d < 1.2) wx = wz = 0; } }
  // camera-relative: forward = cam yaw
  const fx = Math.sin(CAM.yaw), fz = Math.cos(CAM.yaw), r = camRight();
  IN.mz = wx * fx + wz * fz; IN.mx = wx * r.x + wz * r.z;
  const moved = AP.lastP ? Math.hypot(me.pos.x - AP.lastP.x, me.pos.z - AP.lastP.z) : 1; AP.lastP = { x: me.pos.x, z: me.pos.z };
  if ((wx || wz) && moved < 0.02) AP.stuck += dt; else AP.stuck = 0;
  if (AP.stuck > 0.6 && Math.random() < 0.1) { IN.actP = true; }
  if (AP.stuck > 2.5) { IN.jumpP = true; AP.stuck = 0; }
  const h = HAZ.find(h => h.kind === 'puddle'); if (h && me.pos.z > h.z1 && me.pos.z < h.z1 + 1.2 && me.pos.x < h.x1) IN.jumpP = true;
  if (me.hang) { for (const hz of HANGHAZ) if (hz.s === me.hangSide && hz.x - me.pos.x > 0 && hz.x - me.pos.x < 12) IN.jumpP = true; }
  if (GAME.leg === 'office' && o && Math.hypot(o.x - me.pos.x, o.z - me.pos.z) < 1.2 && Math.random() < 0.05) IN.actP = true;
  // a decent player: hold a pole through the station tide and through curves
  if (me.carrier === TRAIN && (GAME.tide && TRAIN.mode === 'dwell' || RIDE.warn > 0 || RIDE.on > 0)) { const lx = me.pos.x - TRAIN.x; let b = null, bd = 5; for (const pl of TRAIN.poles) { const d = Math.hypot(pl.x - lx, pl.z - me.pos.z); if (d < bd) { bd = d; b = pl; } } if (b && bd > 0.5) { const dx = TRAIN.x + b.x - me.pos.x, dz = b.z - me.pos.z, d = Math.hypot(dx, dz); const fx2 = Math.sin(CAM.yaw), fz2 = Math.cos(CAM.yaw), r2 = camRight(); IN.mz = (dx / d) * fx2 + (dz / d) * fz2; IN.mx = (dx / d) * r2.x + (dz / d) * r2.z; } IN.act = true; }
}
boot();
// intro view: the camera looks at you at your building gate
camTick(0.016);
requestAnimationFrame(frame);
try { if (sessionStorage.getItem('la_go')) { sessionStorage.removeItem('la_go'); startRun(); } } catch (e) {}
window.__LA = { GAME, ME: () => ME, TRAIN, CH: () => CH, STATS, IN, KEY, startRun, H, SPOTS, CAM };
