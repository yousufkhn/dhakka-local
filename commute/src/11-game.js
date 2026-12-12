// ================= the morning: clock, timetable, trains, legs of the journey =================
const H = (h, m, s = 0) => h * 3600 + m * 60 + s;
const PUNCH = H(10, 0);
const GAME = { phase: 'title', clock: H(8, 52), rate: 6, ctl: false, leg: 'lane', ti: 0, rideStop: 0, ended: false, lockMe: false, cine: false, guideYaw: null, camTight: 0, obj: null, waitFF: false, events: {} };
const clockStr = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return `${h > 12 ? h - 12 : h}:${String(m).padStart(2, '0')}`; };
// this morning's timetable at Thane (the platform change is decided by the day's seed)
let TT = [];
let CHANGE = false;
function makeTimetable() {
  CHANGE = rnd() < 0.4;
  TT = [
    { label: '9:01', fast: true, arr: H(9, 0, 30), dep: H(9, 1), pf: CHANGE ? 6 : 5, dly: 0 },
    { label: '9:04', fast: false, arr: H(9, 4), dep: H(9, 4, 30), pf: 5, dly: 0 },
    { label: '9:08', fast: true, arr: H(9, 7, 40), dep: H(9, 8, 10), pf: 5, dly: 0 },
    { label: '9:12', fast: false, arr: H(9, 11, 40), dep: H(9, 12, 10), pf: 5, dly: 0 }
  ];
  // some mornings the 9:01 is running late too
  if (rnd() < 0.3) { TT[0].dly = 90; TT[0].arr += 90; TT[0].dep += 90; }
}
// minutes from Thane to each stop (fast skips the slow stations)
const RUNT = { fast: { GHATKOPAR: 15, KURLA: 22, DADAR: 32, CSMT: 52 }, slow: { MULUND: 5, VIKHROLI: 11, GHATKOPAR: 17, KURLA: 25, SION: 31, DADAR: 38, BYCULLA: 49, CSMT: 61 } };
function stopsFor(fast) { return STOPS.filter(s => s.name !== 'THANE' && (fast ? s.fast : true)); }
// ---- a train pulls into a station ----
function trainArrive(xStop, tt, o = {}) {
  const T = TRAIN;
  for (let k = 0; k < NCO; k++) { depopulateCoach(k); unpackCoach(k); }
  T.x = xStop - (o.from || 125); T.vx = o.v0 || 16; T.mode = 'arrive'; T.stopX = xStop; T.fast = tt.fast; T.tt = tt; T.brakeSnd = 0;
  T.dwell = o.dwell || 16; T.canGo = true;
  const ps = Math.sign(ME.pos.z - (o.z ?? T.z)) || 1; for (let k = 0; k < NCO; k++) packCoach(k, [ps]);
  T.onStop = () => { onTrainStop(curStation(T.x) || { name: 'THANE' }); };
  T.onDepart = () => onTrainDepart();
  sfx('horn', 0.6);
}
function etaReal() { const T = TRAIN, rem = Math.max(0, T.stopX - T.x), v = Math.max(1, T.vx), bd = v * v / (2 * T.dec); if (T.mode === 'dwell') return 0; if (rem > bd) { const vc = T.mode === 'cruise' ? Math.max(v, Math.min(T.cruise, v + 6)) : v; return (rem - bd) / vc + 2 * bd / v + 1.5; } return 2 * rem / v + 1; }
function onTrainStop(st) {
  const T = TRAIN, name = st.name;
  if (!T.thaneArr && name === 'THANE') T.thaneArr = true;
  // riders getting down here head for the doors on the platform side (Dadar: half the train)
  for (const c of CH) {
    if (c.dead || c.isMe || c.carrier !== T || c.state === 'pack') continue;
    const a = c.ai || {};
    const leave = a.dest === name || name === 'CSMT' || (name === 'THANE' && rnd() < 0.25);
    if (!leave) continue;
    if (c.state === 'sit') { if (c.seat) c.seat.by = null; c.seat = null; c.state = 'walk'; c.faceYaw = null; }
    const sides = st.sides || [Math.sign(ME.pos.z - T.z) || 1];
    const side = sides.length > 1 ? (c.pos.z > T.z ? 1 : -1) * (rnd() < 0.8 ? 1 : -1) : sides[0];
    const door = nearestDoor(c.pos.x, 30);
    c.ai = { t: 'exit', st: name, side, door }; c.spd = rr(1.3, 1.7); c.pushW = KIND[c.kind].push * 2.4;
  }
  if (name === 'CSMT') { T.canGo = false; GAME.atCSMT = true; }
  // the big interchanges empty half the train: hold a pole or ride the tide out onto the platform
  GAME.tide = (name === 'DADAR' || name === 'KURLA' || name === 'GHATKOPAR') && ME.carrier === T;
  if (GAME.tide) { tip(TOUCH ? 'Hold <kbd>PUSH</kbd> by a pole or get swept out!' : 'Hold <kbd>E</kbd> by a pole or get swept out!', 2.6); for (const c of CH) if (c.ai && c.ai.t === 'exit') c.pushW *= name === 'DADAR' ? 1.5 : 1.15; }
  if (name !== 'THANE') { stopBanner(name); T.dwell = name === 'DADAR' ? 11 : 8; }
  // people on the platform at the doors near you pile in
  if (name !== 'THANE' && name !== 'CSMT' && ME.carrier === T) spawnBoarders(st);
}
function onTrainDepart() {
  const T = TRAIN; GAME.tide = false;
  const st = curStation(T.x);
  if (ME.carrier === T && ME.state !== 'rag' || ME.state === 'rag' && Math.abs(ME.J[8] - T.z) < HW + 0.1 && ME.J[7] > CFY - 0.2) {
    // you're on: on to the next stop
    GAME.leg = 'train';
    const list = stopsFor(T.fast), here = st ? st.name : 'THANE';
    const i = list.findIndex(s => s.x > T.x + 50);
    const nx = list[i];
    if (nx) { T.next = nx.x; GAME.nextStop = nx; GAME.nextArr = T.tt.dep0 + RUNT[T.fast ? 'fast' : 'slow'][nx.name] * 60 + (T.tt.shift || 0); }
    if (here === 'THANE') { say(T.fast ? 'On the fast!' : 'On the slow...', 1.4); sfx('win', 0.6); GAME.boardedAt = GAME.clock; }
    if (nx) setTimeout(() => { sfx('chime', 0.6); setTimeout(() => speak(nx.name === 'CSMT' ? 'Next station, Chhatrapati Shivaji Maharaj Terminus. This train terminates here.' : `Next station, ${nx.name[0] + nx.name.slice(1).toLowerCase()}.`), 1200); }, 2500);
  } else {
    // missed it
    STATS.missed++;
    GAME.missed = { st: st ? st.name : 'THANE', x: st ? st.x : 0 };
    T.next = (st ? st.x : 0) + 900; // it goes on without you
    say(pick(['Missed it!', 'Gone!', 'Next one...']), 1.6); sfx('late', 0.8);
  }
}
// boarders at intermediate stations: a rush at the doors of your coach
function spawnBoarders(st) {
  const k = TRAIN.coachAt(ME.pos.x); if (k < 0) return;
  const n = Math.round(6 + st.swap * 26);
  for (let i = 0; i < n; i++) {
    const s = pick(st.sides), d = pick(DOORS), x = TRAIN.x + coX(k) + d + rr(-2.5, 2.5);
    const z = TRAIN.z + s * (HW + 0.6 + rr(0.2, 2.5));
    const c = makeChar(x, z, { kind: pick(['office', 'office', 'uncle', 'college', 'aunty', 'lady']), spd: rr(1.4, 1.9), y: PFY });
    c.ai = { t: 'board', door: { k, x: coX(k) + d }, dest: pickDest(), give: rr(4, 9) }; c.pushW *= 1.5; c.spd *= 1.2;
  }
}
// ---- things that happen this morning at Thane ----
function thaneEvents() {
  const E = GAME.events, t = GAME.clock;
  // the Kalyan train on platform 3/4 unloads a river of people onto the bridge
  if (!E.kalyan && t > H(8, 52, 30)) { E.kalyan = 1; sendOther(KALYAN, -260); KALYAN.stopAt = 0; }
  if (KALYAN.on && KALYAN.stopAt != null && KALYAN.x > -10 && !E.kalyanStop) { E.kalyanStop = 1; KALYAN.v = 0; KALYAN.stopT = 0; for (let i = 0; i < 26; i++) { const x = rr(-60, 40), z = rr(15, 18); walker(x, z, [[jit(-17), rr(12.6, 14)], [jit(-3), rr(12.6, 14)], [rr(-1.4, 1.4), 18], [rr(-1.5, 1.5), 31], [rr(-1.5, 1.5), 47], [rr(-10, 10), 57], [rr(-40, 40), 58]], { y: PFY, spd: rr(1.5, 2.1) }); } }
  if (KALYAN.v === 0) { KALYAN.stopT += 1 / 60; if (KALYAN.stopT > 14) { KALYAN.v = 12; KALYAN.stopAt = null; sfx('horn', 0.5); } }
  // the announcement: platform change
  if (CHANGE && !E.change && t > H(8, 56, 30)) {
    E.change = 1; GAME.ffHold = T_now + 14; announce('9:01 fast now on platform 6', 'Attention please. The 9:01 fast local for C.S.M.T. will now arrive on platform number 6, instead of platform number 5.');
    for (const c of CH) if (c.ai && c.ai.t === 'wait' && Math.abs(c.pos.x) < 100 && Math.abs(c.pos.z) < 5 && c.pos.y > 0.5) { c.ai.side = 1; c.ai.spot = { x: c.pos.x + rr(-3, 3), z: rr(1.5, 4) }; c.spd *= 1.4; if (rnd() < 0.3) sfx('yell', 0.5, c.pos.x, c.pos.z); }
    trainZ(6.5);
  }
  // the 9:01 (or the next one) pulls in
  const tt = TT[GAME.ti];
  if (tt && !tt.came && t > tt.arr - 175) { tt.came = 1; tt.dep0 = tt.dep; if (tt.pf === 5 && TRAIN.z > 0) trainZ(-6.5); trainArrive(0, tt, { dwell: 11 }); const spk = `The ${tt.label} ${tt.fast ? 'fast' : 'slow'} local for C.S.M.T. is arriving on platform number ${tt.pf}.`; if (GAME.ti > 0) announce(`${tt.label} ${tt.fast ? 'fast' : 'slow'} arriving platform ${tt.pf}`, spk); else if (!CHANGE) announce(`${tt.label} fast arriving platform ${tt.pf}`, spk); }
  if (tt && tt.came && tt.dly && !E.late && t > tt.arr - 400) { E.late = 1; announce('9:01 fast is running late', 'The 9:01 fast local for C.S.M.T. is running late. Inconvenience caused is deeply regretted.'); }
}
// trains: keep the clock in step with the timetable while a train is coming or standing
function clockRate() {
  const T = TRAIN;
  let r = 6;
  if (GAME.leg === 'lane' || GAME.leg === 'station' || GAME.leg === 'platform') {
    const tt = TT[GAME.ti];
    if (tt && tt.came) {
      if (T.mode === 'arrive') r = clamp((tt.arr - GAME.clock) / etaReal(), 1.5, 14);
      else if (T.mode === 'dwell') r = clamp((tt.dep - GAME.clock) / Math.max(1, T.dwell - T.dwellT), 1, 6);
    } else if (GAME.leg === 'platform' && tt && T_now > (GAME.ffHold || 0)) r = 45; // on the platform with no train yet: time flies till it comes
  } else if (GAME.leg === 'train') {
    if (T.mode === 'cruise' || T.mode === 'depart') { const eta = etaReal(); r = clamp(((GAME.nextArr || GAME.clock) - GAME.clock) / Math.max(2, eta), 3, 60); }
    else if (T.mode === 'dwell') r = 2.5;
  } else if (GAME.leg === 'stranded') r = 12;
  else r = 6;
  return r;
}
// you got swept out (or got off) at a station and the train left: the next one is four minutes behind
function strandedTick(dt) {
  const T = TRAIN, M = GAME.missed, me = ME;
  // the next train after you got left behind: stops at the station nearest to wherever you ended up
  if (M && M.st !== 'THANE' && !M.re && T.x > M.x + 420) {
    M.re = 1; GAME.leg = 'stranded';
    const near = STOPS.filter(s => s.name !== 'THANE').reduce((a, s) => Math.abs(s.x - me.pos.x) < Math.abs(a.x - me.pos.x) ? s : a);
    const tt = { label: 'next', fast: T.fast, dep0: (T.tt.dep0 || 0), shift: (T.tt.shift || 0) + 240 };
    GAME.missed = null; GAME.rescues = (GAME.rescues || 0) + 1;
    setTimeout(() => { if (GAME.leg === 'stranded') { trainArrive(near.x, tt, { dwell: 14 }); TRAIN.tt = tt; announce('Next train arriving'); } }, 2500);
  }
  // left behind twice: somebody hauls you in by the collar, because Mumbai
  if (GAME.leg === 'stranded' && (GAME.rescues || 0) >= 1 && T.mode === 'dwell' && T.dwellT > 9 && me.carrier !== T && me.state === 'walk') {
    const d = nearestDoor(me.pos.x, 400) || { x: coX(4) }, s = LINE.platformBeside(T.x + d.x, 1) ? 1 : -1;
    me.pos.x = T.x + d.x + 0.4; me.pos.z = T.z + s * (HW - 0.4); me.pos.y = CFY; me.vel.x = me.vel.z = 0; me.carrier = T; me.grounded = true; me.J.set(me.T);
    say('An uncle hauls you in!', 1.6); sfx('yell', 1); CAM.snap = true;
  }
}
// ---- what the player should aim for now ----
function legTick() {
  const c = ME, p = c.state === 'rag' ? { x: c.J[6], y: c.J[7], z: c.J[8] } : c.pos, T = TRAIN;
  let leg = GAME.leg;
  if (leg !== 'train' && leg !== 'csmt' && leg !== 'office' && leg !== 'stranded' && leg !== 'done') {
    if (c.carrier === T) leg = 'boarded';
    else if (Math.abs(p.x) > 150) leg = 'stranded'; // somewhere down the line, off the train
    else if (p.z > 56) leg = 'lane';
    else if (p.y > 0.6 && Math.abs(p.z) < 4.8 && Math.abs(p.x) < 100 && p.y < 1.6) leg = 'platform';
    else leg = 'station';
  }
  if (leg === 'stranded' && c.carrier === T && T.mode !== 'depart') leg = 'boarded';
  if ((leg === 'train' || leg === 'boarded') && GAME.atCSMT && c.carrier !== T && c.state !== 'rag') leg = 'csmt';
  if (leg === 'train' && c.carrier !== T && c.state !== 'rag' && !GAME.atCSMT) { const st = curStation(p.x); if (st && T.mode !== 'cruise') leg = 'getoff'; }
  if (leg === 'getoff' && c.carrier === T) leg = 'train';
  if (leg === 'getoff' && GAME.missed == null && T.mode === 'cruise' && Math.abs(T.x - p.x) > 120) { leg = 'stranded'; }
  if (leg === 'csmt' && p.x > SPOTS.officeDoor.x - 0.5) leg = 'office';
  GAME.leg = leg;
  // objective
  let o = null;
  const tz = T.z;
  if (leg === 'lane') o = { x: 0, z: 47 };
  else if (leg === 'station') {
    if (p.y < 5 && p.z > 31) o = { x: 0, z: 33, y: 7 };
    else if (p.x > 2.3 && p.y > 1.2) o = { x: 18, z: 0 };
    else if (p.y > 5 && p.z > 1.5) o = { x: 0, z: 0 };
    else if (p.y > 5) o = { x: 6, z: 0 };
    else o = { x: 18, z: 0 };
  } else if (leg === 'platform' || leg === 'boarded' && T.mode !== 'depart' && T.vx < 1) {
    const d = T.on && Math.abs(T.x) < 200 ? nearestDoor(p.x, 40) : null;
    if (d && T.mode !== 'away' && Math.abs(T.x - T.stopX) < 120) { const dx = T.x + d.x; o = { x: dx + (p.x > dx ? 0.36 : -0.36), z: tz - Math.sign(tz) * (HW - 0.6) }; }
    else o = { x: p.x, z: Math.sign(tz) * 3.6 };
    if (leg === 'boarded') o = null;
  } else if (leg === 'getoff' || leg === 'stranded') { const d = nearestDoor(p.x, 40); if (d && (T.mode === 'dwell' || T.mode === 'arrive' && T.vx < 2)) { const dx = T.x + d.x; o = { x: dx + (p.x > dx ? 0.36 : -0.36), z: tz + Math.sign(p.z - tz) * (HW - 0.6) }; } }
  else if ((leg === 'train' || leg === 'boarded') && GAME.atCSMT) { const d = nearestDoor(p.x, 40), s = p.z > tz ? 1 : -1; if (d) o = Math.abs(p.x - (T.x + d.x)) > 0.5 && Math.abs(p.z - tz) < HW - 0.3 ? { x: T.x + d.x + (p.x > T.x + d.x ? 0.36 : -0.36), z: tz + s * 0.5 } : { x: T.x + d.x + (p.x > T.x + d.x ? 0.36 : -0.36), z: tz + s * (HW + 2.5) }; }
  else if (leg === 'csmt') { const g = SPOTS.gate; o = p.x < g.x + 1 ? { x: g.x + 1, z: g.z } : { x: SPOTS.officeDoor.x + 1, z: SPOTS.officeDoor.z }; }
  else if (leg === 'office') o = SPOTS.thumb;
  GAME.obj = o;
  GAME.guideYaw = o ? Math.atan2(o.x - p.x, o.z - p.z) : null;
  // camera: tighter inside the coach
  GAME.camTight = c.carrier === T && Math.abs(c.pos.z - tz) < HW && !c.hang ? 1 : (leg === 'office' ? 0.6 : 0);
}
// ---- the ride: every few seconds a hard curve or jerky points; hold a pole or sit, or go flying with everyone else ----
const RIDE = { t: 7, warn: 0, on: 0, dir: 1, hit: 0 };
function rideTick(dt) {
  const T = TRAIN, me = ME;
  if (GAME.leg !== 'train' || T.mode !== 'cruise' || T.vx < 14 || me.carrier !== T) { RIDE.warn = 0; RIDE.on = 0; return; }
  if (RIDE.on > 0) {
    RIDE.on -= dt; T.lurch = clamp(T.lurch + RIDE.dir * dt * 5, -2.2, 2.2);
    for (const c of CH) {
      if (c.carrier !== T || c.state !== 'walk' || c.dead || c.hang) continue;
      const hold = c.hold || (c.ai && c.ai.hold);
      c.vel.z += RIDE.dir * dt * (hold ? 0.6 : 3.2);
      if (!c.isMe && !hold && !c.curved && rnd() < dt * 0.35) { c.curved = 1; knock(c, rr(-1, 1), 2.2, RIDE.dir * rr(3, 5), 'curve'); }
    }
    if (!RIDE.hit && RIDE.on < 1.3 && me.state === 'walk' && !me.hold && !me.hang && Math.abs(me.pos.z - T.z) < HW) { RIDE.hit = 1; knock(me, rr(-1, 1), 2.5, RIDE.dir * 5, 'curve'); say(pick(['Hold on next time!', 'Whoa!', 'Sorry uncle!']), 1.2); }
    if (RIDE.on <= 0) for (const c of CH) c.curved = 0;
    return;
  }
  if (RIDE.warn > 0) { RIDE.warn -= dt; if (RIDE.warn <= 0) { RIDE.on = 1.8; RIDE.hit = 0; sfx('brake', 0.7); sfx('clack', 1); shake(0.25); if (me.hold) { STATS.held = (STATS.held || 0) + 1; } } return; }
  RIDE.t -= dt;
  if (RIDE.t < 0) { RIDE.t = rr(6, 10); RIDE.warn = 1.5; RIDE.dir = pick([-1, 1]); sfx('beep', 1); setTimeout(() => sfx('beep', 1), 250); tip(me.hang ? 'Curve! Hold tight!' : TOUCH ? 'Curve! Hold <kbd>PUSH</kbd> by a pole!' : 'Curve! Hold <kbd>E</kbd> by a pole!', 1.5); }
}
// ---- hanging off the footboard ----
function hangTick(dt) {
  const c = ME, T = TRAIN;
  const out = c.carrier === T && c.state === 'walk' && Math.abs(c.pos.z - T.z) > HW - 0.1 && Math.abs(T.vx) > 1.2;
  c.hang = out ? 1 : 0;
  c.poseOv = out ? 'hang' : null;
  if (!out) { c.grip = Math.min(1, (c.grip ?? 1) + dt * 0.25); PL.leanT = 0; showGrip(false); return; }
  const s = Math.sign(c.pos.z - T.z); c.hangSide = s;
  c.faceYaw = s > 0 ? Math.PI : 0; c.hangYaw = Math.PI / 2;
  PL.leanT = Math.max(0, (PL.leanT || 0) - dt);
  if (IN.jumpP || (IN.jump && PL.leanT < 0.2)) PL.leanT = 0.9;
  c.hang = PL.leanT > 0 ? 0.15 : 0.6 + Math.sin(T_now * 2) * 0.15;
  // grip: wind, lurch and the other train's blast wear it down
  PL.wind = Math.max(0, (PL.wind || 0) - dt);
  c.grip = (c.grip ?? 1) - dt * (0.018 + Math.abs(T.lurch) * 0.05 + PL.wind * 0.35 + (T.vx > 15 ? 0.01 : 0));
  showGrip(true, c.grip);
  ambSet('wind', 0.25 + T.vx / 50);
  // a pole right beside the track: lean in or get swatted back inside
  for (const h of HANGHAZ) {
    if (h.s !== s || h.hit) continue;
    const dx = h.x - c.pos.x;
    if (dx > 0 && dx < 28 && !h.warn) { h.warn = 1; tip(TOUCH ? 'Tap <kbd>JUMP</kbd> to lean in!' : '<kbd>Space</kbd> lean in!', 1.6); sfx('beep', 0.8); }
    if (Math.abs(dx) < 0.7) { h.hit = 1; if (PL.leanT <= 0) { knock(c, 1, 2.5, -s * 7, 'pole'); STATS.pulled++; sfx('thud'); say('Pole!', 1.1); } else { sfx('whoosh', 0.8); STATS.dodged = (STATS.dodged || 0) + 1; } }
  }
  if (c.grip <= 0) { c.grip = 0.6; knock(c, 0, 2, -s * 5.5, 'grip'); STATS.pulled++; say('Someone pulled you in!', 1.6); }
}
// ---- the ticket queue at Thane ----
const QUEUE = { people: [], t: 0, me: false, done: false };
function queueTick(dt) {
  if (QUEUE.done) return;
  const q = SPOTS.queue, me = ME;
  QUEUE.t += dt;
  // the line moves every couple of seconds
  if (QUEUE.t > 2.2) { QUEUE.t = 0; const f = QUEUE.people.shift(); if (f) { f.ai = { t: 'path', path: [[-6, 44], [rr(-1.2, 1.2), 46], [rr(-1.4, 1.4), 31.5], [rr(-1.4, 1.4), 2], [4, rr(-1, 1)], [16.5, rr(-1, 1)], [rr(-60, 60), rr(-3.5, 3.5) * (TRAIN.z > 0 ? -1 : 1) * -1]], i: 0, end: 'wait', side: Math.sign(TRAIN.z) || -1 }; } else if (QUEUE.me) { QUEUE.done = true; STATS.ticket = true; sfx('coin'); say('Ticket!', 1.2); GAME.lockMe = false; tip('', 0); } }
  QUEUE.people.forEach((c, i) => { c.ai = { t: 'static', face: -Math.PI / 2 }; steer(c, q.x + i * 0.75, q.z, 1.2, 0.3); });
  // standing at the back of the line puts you in it
  const back = { x: q.x + QUEUE.people.length * 0.75 + 0.75, z: q.z };
  if (!QUEUE.me && me.state === 'walk' && Math.hypot(me.pos.x - back.x, me.pos.z - back.z) < 1.1 && me.pos.y < 1) { QUEUE.me = true; GAME.lockMe = true; tip('Waiting for a ticket... (move to skip)', 3); }
  if (QUEUE.me && !QUEUE.done) { steer(me, back.x, back.z, 1.5, 0.3); me.faceYaw = -Math.PI / 2; if (Math.hypot(IN.mx, IN.mz) > 0.7 && QUEUE.t > 0.5) { QUEUE.me = false; GAME.lockMe = false; } }
}
// ---- CSMT: ticket checker; the office: the guard, the boss and the thumb machine ----
function tcFine() { GAME.clock += 150; GAME.lockMe = true; say('No ticket? Fine!', 1.8); sfx('whistle'); setTimeout(() => { GAME.lockMe = false; }, 2200); }
const PUNCHM = { tries: 0, cd: 0, guard: false };
function officeTick(dt) {
  const me = ME; if (GAME.leg !== 'office' || GAME.ended) return;
  if (!PUNCHM.guard && Math.hypot(me.pos.x - SPOTS.guard.x, me.pos.z - SPOTS.guard.z) < 2.4) { PUNCHM.guard = true; say('ID card?', 1); GAME.lockMe = true; sfx('whistle', 0.4); setTimeout(() => { GAME.lockMe = false; say('...in the tiffin bag', 1.2); }, 1000); }
  const d = Math.hypot(me.pos.x - SPOTS.thumb.x, me.pos.z - SPOTS.thumb.z);
  PUNCHM.cd -= dt;
  if (d < 1.3) {
    if (!PUNCHM.tip) { PUNCHM.tip = 1; tip(TOUCH ? 'Tap <kbd>PUNCH</kbd>' : '<kbd>E</kbd> punch in', 3); }
    if (PUNCHM.want && PUNCHM.cd < 0) {
      PUNCHM.want = false; PUNCHM.cd = 0.5; PUNCHM.tries++;
      const ok = PUNCHM.tries >= 3 || PUNCHM.tries === 2 && rnd() < 0.5;
      if (!ok) { sfx('buzz'); say(PUNCHM.tries === 1 ? 'Try again' : 'Wipe your thumb', 0.9); if (BOSS) { BOSS.ai.face = Math.atan2(me.pos.x - BOSS.pos.x, me.pos.z - BOSS.pos.z); } }
      else finish();
    }
  }
}
let BOSS = null;
function finish() {
  GAME.ended = true; GAME.ctl = false; sfx('punch'); GAME.punchAt = GAME.clock;
  setTimeout(() => showEnd(), 900);
}
// ---------------- HUD ----------------
const HUDC = {};
const setT = (id, v) => { if (HUDC[id] !== v) { HUDC[id] = v; $(id).textContent = v; } };
const setH = (id, v) => { if (HUDC['h' + id] !== v) { HUDC['h' + id] = v; $(id).innerHTML = v; } };
let sayT = 0, tipT = 0, gripOn = null, stopT = 0;
function say(t, d = 1.2) { const e = $('say'); e.textContent = t; e.classList.add('on'); sayT = d; }
function tip(h, d = 2) { const e = $('tip'); if (!h) { e.classList.remove('on'); tipT = 0; return; } e.innerHTML = h; e.classList.add('on'); tipT = d; }
function showGrip(on, v) { const e = $('grip'); if (gripOn !== on) { gripOn = on; e.classList.toggle('on', on); } if (on) { const w = Math.round(clamp(v, 0, 1) * 100); if (HUDC.grip !== w) { HUDC.grip = w; e.firstChild.style.width = w + '%'; e.firstChild.style.background = w < 30 ? '#ff6a5a' : '#7ee07a'; } } }
function stopBanner(n) { const e = $('stopname'); e.textContent = n; e.classList.add('on'); stopT = 3; }
function announce(t, v) { sfx('chime', 1); setTimeout(() => { say(t, 2.6); speak(v || t); }, 1300); $('board').classList.remove('flip'); void $('board').offsetWidth; $('board').classList.add('flip'); }
function hudTick(dt) {
  if (sayT > 0) { sayT -= dt; if (sayT <= 0) $('say').classList.remove('on'); }
  if (tipT > 0) { tipT -= dt; if (tipT <= 0) $('tip').classList.remove('on'); }
  if (stopT > 0) { stopT -= dt; if (stopT <= 0) $('stopname').classList.remove('on'); }
  const t = GAME.clock;
  // watch hands (rounded so the DOM only changes a few times a second)
  const sec = Math.floor(t);
  if (HUDC.sec !== sec) {
    HUDC.sec = sec;
    $('wh').style.transform = `rotate(${((t / 3600) % 12) * 30}deg)`; $('wm').style.transform = `rotate(${((t / 60) % 60) * 6}deg)`; $('ws').style.transform = `rotate(${(t % 60) * 6}deg)`;
  }
  setT('wd', clockStr(t));
  const late = t > PUNCH; if (HUDC.late !== late) { HUDC.late = late; $('watch').classList.toggle('late', late); }
  setT('wsub', late ? `late ${Math.ceil((t - PUNCH) / 60)} min` : 'punch in 10:00');
  // indicator board
  let html = '';
  const T = TRAIN;
  if (GAME.leg === 'train' || GAME.leg === 'boarded' && T.mode !== 'dwell' && T.mode !== 'arrive' && GAME.nextStop) {
    const n = GAME.nextStop; html = `<div class="r"><span>${T.fast ? 'F' : 'S'} CSMT</span><span class="cd">${n ? n.name : ''}</span></div><div class="r dim"><span>due</span><span>${n ? clockStr(GAME.nextArr) : ''}</span></div>`;
  } else if (GAME.leg === 'csmt' || GAME.leg === 'office') {
    html = `<div class="r"><span>OFFICE</span><span class="cd">10:00</span></div>`;
  } else {
    const tt = TT[GAME.ti], t2 = TT[GAME.ti + 1];
    if (tt) {
      let cd = Math.ceil((tt.arr - t) / 60) + ' min';
      if (tt.came && T.mode === 'arrive') cd = 'ARRIVING'; else if (T.mode === 'dwell' && Math.abs(T.x) < 50) cd = 'NOW'; else if (T.mode === 'depart' && Math.abs(T.x) < 200) cd = 'LEAVING';
      html = `<div class="r"><span>${tt.label} ${tt.fast ? 'F' : 'S'} CSMT</span><span>${tt.pf}</span></div><div class="r"><span class="cd">${cd}</span><span>${tt.dly ? 'LATE' : ''}</span></div>`;
      if (t2) html += `<div class="r dim"><span>${t2.label} ${t2.fast ? 'F' : 'S'} CSMT</span><span>${t2.pf}</span></div>`;
    }
  }
  setH('board', html);
  // guide arrow: only when the goal is off to the side or behind you
  const o = GAME.obj, ar = $('arrow');
  let show = false;
  if (o && ME && GAME.ctl) {
    const p = ME.pos, a = Math.atan2(o.x - p.x, o.z - p.z), rel = angW(a - CAM.yaw), d = Math.hypot(o.x - p.x, o.z - p.z);
    show = Math.abs(rel) > 0.9 && d > 3;
    if (show) { const deg = Math.round(-rel * 180 / Math.PI / 5) * 5; if (HUDC.arr !== deg) { HUDC.arr = deg; const r = Math.min(innerWidth, innerHeight) * 0.28; const rad = -deg * Math.PI / 180; ar.style.transform = `translate(${Math.sin(-rad) * -r}px, ${-Math.cos(rad) * r}px)`; ar.firstChild.style.transform = `rotate(${deg}deg)`; } }
  }
  if (HUDC.arrOn !== show) { HUDC.arrOn = show; ar.classList.toggle('on', show); }
  // the big button says what it will do
  if (TOUCH && ME) {
    let lab = 'PUSH';
    if (GAME.leg === 'office' && Math.hypot(ME.pos.x - SPOTS.thumb.x, ME.pos.z - SPOTS.thumb.z) < 1.3) lab = 'PUNCH';
    else if (ME.state === 'sit') lab = 'STAND';
    else if (TRAIN.freeSeatNear(ME)) lab = 'SIT';
    else if (ME.spdNow > 2.6 && !ME.carrier && GAME.leg !== 'train') lab = 'DIVE';
    setT('bAct', lab);
  }
}
// ---- end of the morning ----
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function showEnd() {
  const t = GAME.punchAt, diff = Math.round((t - PUNCH) / 60);
  let stamp, cls, boss;
  if (diff < -5) { stamp = 'EARLY'; cls = 'early'; boss = pick(['"The office isn\'t even open. Make chai."', '"Who are you? Security!"']); }
  else if (diff <= 0) { stamp = 'ON TIME'; cls = 'ok'; boss = pick(['"Hmm. Just made it."', '"Good. Now the files."', '"Sit. Work."']); }
  else if (diff <= 10) { stamp = `LATE ${diff} MIN`; cls = 'late'; boss = pick(['"Train late again, is it?"', '"Every day the same story."', '"Signal failure again?"']); }
  else { stamp = `LATE ${diff} MIN`; cls = 'late'; boss = pick(['"Half day cut. Again."', '"Come tomorrow, on time."']); }
  if (STATS.dal) boss += ' "And why is there dal on your shirt?"';
  else if (STATS.tumbles > 8) boss += ' "Why do you look like a tractor ran you over?"';
  $('eT').textContent = clockStr(t); $('eStamp').textContent = stamp; $('eStamp').className = 'stamp ' + cls; $('eBoss').textContent = boss;
  const day = DAYS[(store.get('la_days', 0)) % 6];
  $('eWho').textContent = `${day} · ${TT[GAME.ti] ? TT[GAME.ti].label : ''} ${TRAIN.fast ? 'fast' : 'slow'} from Thane`;
  const f = [['Tumbles', STATS.tumbles], ['Bowled over', STATS.bowled + STATS.dominos], ['Trains missed', STATS.missed]];
  if (STATS.grabbed) f.push(['Running boards', STATS.grabbed]); if (STATS.caught) f.push(['Catches', 1]); if (STATS.held) f.push(['Curves held', STATS.held]); if (STATS.chai) f.push(['Chai spilled', 'yes']); if (STATS.vada) f.push(['Vada pav', STATS.vada]); if (STATS.seat) f.push(['Seat', 'yes!']); if (STATS.dodged) f.push(['Poles dodged', STATS.dodged]); if (!STATS.ticket) f.push(['Ticket', STATS.tcCaught ? 'fined' : 'none']);
  $('eFacts').innerHTML = f.map(([a, b]) => `<div><b>${b}</b>${a}</div>`).join('');
  $('end').classList.add('on'); sfx(cls === 'late' ? 'late' : 'win'); setTimeout(() => sfx('stamp'), 400);
  const best = store.get('la_best', null); if (best == null || t < best) store.set('la_best', t);
  store.set('la_days', store.get('la_days', 0) + 1);
  MUS.on = false;
}
