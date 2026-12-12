// ================= the crowd's brains =================
// Kept simple on purpose: everyone has one job (walk this way, wait here, get on, stand there, get off), and
// the pushing, tides and pile-ups come out of hundreds of bodies doing their one job in the same place.
function steer(c, tx, tz, sp, arrive = 0.6) {
  const dx = tx - c.pos.x, dz = tz - c.pos.z, d = Math.hypot(dx, dz);
  c.want = c.want || { x: 0, z: 0 };
  if (d < 0.05) { c.want.x = c.want.z = 0; return d; }
  const s = sp * Math.min(1, d / arrive);
  c.want.x = dx / d * s; c.want.z = dz / d * s;
  return d;
}
const jit = (a) => a + rr(-0.6, 0.6);
// ---- spawning helpers ----
function walker(x, z, path, o = {}) {
  const c = makeChar(x, z, { kind: o.kind || pick(['office', 'office', 'uncle', 'lady', 'college', 'office', 'aunty', 'lady']), spd: o.spd || rr(1.2, 1.7), ...o });
  c.ai = { t: 'path', path, i: 0, end: o.end || 'despawn', spot: o.spot, side: o.side };
  return c;
}
function waiter(x, z, side, o = {}) {
  const c = makeChar(x, z, { kind: o.kind || pick(['office', 'office', 'uncle', 'lady', 'college', 'aunty', 'office', 'lady']), spd: rr(1.3, 1.8), yaw: side > 0 ? 0 : Math.PI, ...o });
  c.ai = { t: 'wait', spot: { x, z }, side, st: o.st || null, dest: o.dest || null, look: rr(0, 6) };
  c.faceYaw = side < 0 ? Math.PI : 0;
  return c;
}
// ---- the brain tick ----
function aiTick(dt) {
  for (const c of CH) {
    if (c.dead || c.isMe || !c.ai || c.state === 'rag' || c.state === 'pack') continue;
    const a = c.ai;
    c.want = c.want || { x: 0, z: 0 };
    switch (a.t) {
      case 'path': {
        const p = a.path[a.i]; if (!p) { c.want.x = c.want.z = 0; break; }
        const d = steer(c, p[0], p[1], c.spd, 0.3);
        if (d < (a.i === a.path.length - 1 ? 0.5 : 1.1)) {
          a.i++;
          if (a.i >= a.path.length) {
            if (a.end === 'despawn') killChar(c);
            else if (a.end === 'wait') { c.ai = { t: 'wait', spot: { x: c.pos.x, z: c.pos.z }, side: a.side, look: rr(0, 6), dest: a.dest }; c.faceYaw = a.side < 0 ? Math.PI : 0; }
            else if (a.end === 'loop') a.i = 0;
            else if (a.end === 'stop') { c.ai = { t: 'idle' }; }
          }
        }
        break;
      }
      case 'idle': c.want.x = damp(c.want.x, 0, 4, dt); c.want.z = damp(c.want.z, 0, 4, dt); break;
      case 'wait': {
        // drift back to the spot, look about, check the phone; the train coming changes everything
        const s = a.spot; const d = Math.hypot(s.x - c.pos.x, s.z - c.pos.z);
        if (d > 0.4) steer(c, s.x, s.z, 1, 1); else { c.want.x *= 0.9; c.want.z *= 0.9; }
        a.look -= dt; if (a.look < 0) { a.look = rr(2, 7); c.look2 = rr(-1, 1); }
        const T = TRAIN;
        // which side the train is on, from this person's edge of the platform
        const tSide = Math.sign(T.z - c.pos.z);
        if (tSide === a.side && T.on && Math.abs(T.z - c.pos.z) < 6.5 && (T.mode === 'dwell' || T.mode === 'arrive' && T.vx < 2.4 && Math.abs(T.stopX - T.x) < 20)) {
          const door = nearestDoor(c.pos.x, 9);
          if (door && rnd() < dt * 6) { c.ai = { t: 'board', door, dest: a.dest || pickDest(), give: rr(5, 11) }; c.spd *= 1.25; c.pushW *= 1.4; }
        }
        break;
      }
      case 'board': {
        // shove toward the door; once inside, find a spot, or end up hanging off the footboard
        const T = TRAIN, dx = T.x + a.door.x, edge = T.z - Math.sign(T.z - c.pos.z) * (HW + 0.2);
        a.give -= dt;
        if (c.carrier === T) { becomeRider(c, a.dest); break; }
        const fromSide = Math.sign(c.pos.z - T.z);
        const onEdge = Math.abs(c.pos.z - edge) < 1.2;
        steer(c, dx + (c.pos.x > dx ? 0.36 : -0.36), onEdge ? T.z + fromSide * (HW - 0.6) : edge + fromSide * 0.4, c.spd * 1.15, 0.2);
        if (T.mode === 'depart' && T.vx > 5 || a.give < 0 && T.mode !== 'dwell') { c.ai = { t: 'wait', spot: { x: c.pos.x, z: c.pos.z + fromSide * 1.2 }, side: -fromSide, look: 2 }; c.pushW /= 1.4; }
        break;
      }
      case 'rider': {
        const T = TRAIN;
        if (c.carrier !== T) { c.ai = { t: 'path', path: platExitPath(c), i: 0, end: 'despawn' }; break; }
        const hx = T.x + a.hx, hz = a.hz;
        const d = Math.hypot(hx - c.pos.x, hz - c.pos.z);
        if (d > 0.3) steer(c, hx, hz, 0.9, 0.8); else { c.want.x *= 0.85; c.want.z *= 0.85; }
        c.hold = a.hold;
        // the lurch pushes standing people about
        c.vel.z += T.lurch * dt * 1.4;
        break;
      }
      case 'exit': {
        const T = TRAIN, st = a.st;
        const s = a.side;
        if (c.carrier !== T) { c.ai = { t: 'path', path: platExitPath(c), i: 0, end: 'despawn' }; c.pushW = KIND[c.kind].push * 1.2; break; }
        // aim at the door, then straight out onto the platform
        const dx = T.x + a.door.x, inDoor = Math.abs(c.pos.x - dx) < 0.9;
        steer(c, dx + clamp(c.pos.x - dx, -0.3, 0.3), inDoor ? T.z + s * (HW + 2.2) : T.z + s * (HW - 0.55), c.spd * 1.2, 0.2);
        break;
      }
      case 'vendor': {
        // walks the aisle shouting; everyone shuffles out of the way
        const T = TRAIN; if (c.carrier !== T) break;
        const k = a.k, x0 = coX(k) - 8.5, x1 = coX(k) + 8.5;
        const tx = T.x + (a.dir > 0 ? x1 : x0);
        const d = steer(c, tx, T.z + Math.sin(T_now * 0.5) * 0.15, 0.8, 0.5);
        if (d < 0.6) a.dir = -a.dir;
        a.call -= dt; if (a.call < 0) { a.call = rr(2.5, 4.5); sfx('yell', 0.7, c.pos.x, c.pos.z); }
        break;
      }
      case 'chai': {
        const d = steer(c, a.pts[a.i][0], a.pts[a.i][1], 0.9, 0.5); if (d < 0.6) a.i = (a.i + 1) % a.pts.length;
        a.call -= dt; if (a.call < 0) { a.call = rr(3, 6); sfx(c.prop === 2 ? 'chai' : 'yell', 0.8, c.pos.x, c.pos.z); }
        break;
      }
      case 'tc': tcBrain(c, a, dt); break;
      case 'guardL': ladiesBrain(c, a, dt); break;
      case 'static': c.want.x = c.want.z = 0; if (a.face != null) c.faceYaw = a.face; break;
    }
  }
}
function nearestDoor(xw, maxD) { const lx = xw - TRAIN.x; let b = null, bd = maxD; for (let k = 0; k < NCO; k++) for (const d of DOORS) { const x = coX(k) + d, dd = Math.abs(lx - x); if (dd < bd) { bd = dd; b = { k, x }; } } return b; }
function pickDest() { const r = rnd(); const fast = TRAIN.fast; if (r < 0.15) return 'GHATKOPAR'; if (r < 0.3) return 'KURLA'; if (r < 0.62) return 'DADAR'; if (!fast && r < 0.7) return 'SION'; return 'CSMT'; }
// standing spot inside a coach: door areas, the aisle, legroom between benches
function coachSpot(k) {
  for (let i = 0; i < 20; i++) {
    const r = rnd(); let lx, lz;
    if (r < 0.55) { const d = pick(DOORS); lx = coX(k) + d + rr(-1.2, 1.2); lz = TRAIN.z + rr(-HW + 0.3, HW - 0.3); }
    else if (r < 0.8) { lx = coX(k) + rr(-8.5, 8.5); lz = TRAIN.z + rr(-0.3, 0.3); }
    else { lx = coX(k) + pick([-1, 1]) * rr(1.3, 5.8); lz = TRAIN.z + rr(-HW + 0.3, HW - 0.3); }
    if (!wallPush(TRAIN.x + lx, lz, CFY, 0.28)) return { x: lx, z: lz };
  }
  return { x: coX(k) + pick(DOORS), z: TRAIN.z };
}
function becomeRider(c, dest) {
  const k = TRAIN.coachAt(c.pos.x); if (k < 0) return;
  const sp = coachSpot(k);
  if (!TRAIN.coaches[k].active) { c.state = 'pack'; c.packK = k; c.coach = k; c.carrier = TRAIN; c.pos.x = TRAIN.x + sp.x; c.pos.z = sp.z; c.pos.y = CFY; c.hold = 1; return; }
  c.ai = { t: 'rider', hx: sp.x, hz: sp.z, dest, hold: rnd() < 0.5 ? 1 : null, k };
  c.coach = k; c.spd = rr(0.8, 1.2); c.pushW = KIND[c.kind].push;
  c.phone = rnd() < 0.4;
}
// where people go once they are off the train: the nearest stairs or the platform end
function platExitPath(c) {
  const st = curStation(c.pos.x);
  if (!st || st.name === 'THANE') {
    // Thane: up the stairs to the bridge and out to the street
    if (Math.abs(c.pos.z) < 5) return [[jit(16.5), rr(-1, 1)], [jit(3), rr(-1, 1)], [rr(-1.5, 1.5), 4], [rr(-1.5, 1.5), 31], [rr(-1.5, 1.5), 47], [rr(-10, 10), 57], [rr(-40, 40), 58]];
    return [[c.pos.x + rr(-20, 20), c.pos.z]];
  }
  if (st.end) return [[CSMT_X + 104, c.pos.z], [CSMT_X + 112, TRAIN.z + rr(-8, 8)], [CSMT_X + 122, TRAIN.z + rr(-6, 6)], [CSMT_X + 131, TRAIN.z + rr(-12, 12)], [CSMT_X + 134, TRAIN.z + rr(-40, 40)]];
  const s = Math.sign(c.pos.z - TRAIN.z), z = TRAIN.z + s * (HW + rr(3, 6));
  const ex = c.pos.x < st.x ? st.x - st.len / 2 + 6 : st.x + st.len / 2 - 6;
  return [[c.pos.x + rr(-2, 2), z], [ex, z]];
}
function curStation(xw) { if (Math.abs(xw) < 100) return { name: 'THANE', x: 0, len: 192 }; for (const s of LINE.stations) if (Math.abs(xw - s.x) < s.len / 2 + 10) return s; return null; }
// ---- filling a coach: seats first, then standing people, then the door ----
function populateCoach(k, o = {}) {
  const C = TRAIN.coaches[k]; if (C.active) return; C.active = true;
  const ladies = C.ladies, first = C.first;
  const fill = o.fill ?? (first ? 0.3 : 0.72);
  const kinds = ladies ? ['lady', 'aunty', 'lady', 'college'] : ['office', 'office', 'uncle', 'college', 'uncle', 'office', 'kid'];
  const ppl = C.people = [];
  for (const s of TRAIN.seats) {
    if (s.k !== k || s.by || rnd() > fill * (s.fourth ? 0.6 : 1)) continue;
    const c = makeChar(TRAIN.x + s.x, s.z, { kind: pick(kinds), y: CFY, yaw: s.yaw, carrier: TRAIN });
    if (ladies && c.kind === 'college') c.look = newLook('lady');
    c.state = 'sit'; c.seat = s; s.by = c; c.faceYaw = s.yaw; c.carrier = TRAIN; c.ai = { t: 'seated', dest: pickDest() }; c.coach = k;
    ppl.push(c);
  }
  // card game on a briefcase in one compartment, a bhajan group clapping in another (not in ladies or first)
  if (!ladies && !first && rnd() < 0.8) { C.cards = true; }
  const nStand = o.stand ?? (first ? 5 : ladies ? 12 : 18);
  for (let i = 0; i < nStand; i++) {
    const sp = coachSpot(k);
    const c = makeChar(TRAIN.x + sp.x, sp.z, { kind: pick(kinds), y: CFY, carrier: TRAIN, yaw: rnd() * TAU });
    if (ladies) { c.look = newLook(pick(['lady', 'aunty'])); c.kind = 'lady'; }
    c.carrier = TRAIN; c.ai = { t: 'rider', hx: sp.x, hz: sp.z, dest: pickDest(), hold: rnd() < 0.5 ? 1 : null, k }; c.coach = k; c.spd = rr(0.8, 1.2);
    if (ladies && rnd() < 0.4) { c.ai.t = 'guardL'; c.ai.home = sp; }
    if (!ladies && rnd() < 0.25) c.clap = C.bhajan = true;
    ppl.push(c);
  }
  if (!ladies && !first && rnd() < 0.7) {
    // the vendor: hair clips, chikki, earphones
    const c = makeChar(TRAIN.x + coX(k) - 6, TRAIN.z, { kind: 'vendor', y: CFY, carrier: TRAIN }); c.prop = 4; c.carrier = TRAIN;
    c.ai = { t: 'vendor', k, dir: 1, call: 1 }; c.pushW = 1.6; ppl.push(c);
  }
}
function depopulateCoach(k) {
  const C = TRAIN.coaches[k]; if (!C.active) return; C.active = false;
  for (const c of CH) if (c.coach === k && c.carrier === TRAIN && !c.isMe && c.state !== 'pack') { if (c.seat) c.seat.by = null; killChar(c); }
}
// hangers: packed riders dangling out of the doors of the other coaches (cheap: they never think)
function packCoach(k, sides) {
  const C = TRAIN.coaches[k]; if (C.packed) return; C.packed = true;
  for (const d of DOORS) for (const s of sides) {
    const n = rnd() < 0.35 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const lx = coX(k) + d + (i ? 0.35 : -0.3) + rr(-0.1, 0.1), z = TRAIN.z + s * (HW + 0.12 + i * 0.05);
      const c = makeChar(TRAIN.x + lx, z, { kind: C.ladies ? 'lady' : pick(['office', 'college', 'office', 'uncle']), y: CFY - 0.1, carrier: TRAIN, yaw: s > 0 ? Math.PI : 0 });
      c.state = 'pack'; c.packPose = 'hang'; c.carrier = TRAIN; c.coach = k; c.hangSide = s; c.hang = rr(0.2, 0.8); c.packK = k;
    }
    // and a couple just inside the door
    for (let i = 0; i < (Math.abs(k - (TRAIN.focusK ?? 4)) < 2 ? 1 : 0); i++) { const c = makeChar(TRAIN.x + coX(k) + d + rr(-0.6, 0.6), TRAIN.z + s * rr(0.6, 1.2), { kind: C.ladies ? 'lady' : 'office', y: CFY, carrier: TRAIN, yaw: rnd() * TAU }); c.state = 'pack'; c.carrier = TRAIN; c.coach = k; c.packK = k; c.hold = rnd() < 0.6 ? 1 : null; }
  }
}
function unpackCoach(k) { const C = TRAIN.coaches[k]; if (!C.packed) return; C.packed = false; for (const c of CH) if (c.packK === k) killChar(c); }
// ---- the ticket checker at CSMT: no ticket and he will find you ----
function tcBrain(c, a, dt) {
  const me = ME, g = SPOTS.gate;
  if (a.dazed > T_now) return;
  if (c.why === 'shove' && c.state !== 'rag' && a.hunt && !a.dz) { a.dz = 1; a.dazed = T_now + 5; a.hunt = 0; say('Run!', 1); return; }
  if (!a.hunt) {
    steer(c, g.x - 1.2, a.z0, 1, 1); c.faceYaw = -Math.PI / 2;
    if (!STATS.ticket && !STATS.tcCaught && me.pos.x > g.x - 14 && me.pos.x < g.x + 3 && Math.abs(me.pos.z - c.pos.z) < 9) { a.hunt = 1; sfx('whistle', 1, c.pos.x, c.pos.z); say('Ticket!', 1.2); }
  } else {
    const d = steer(c, me.pos.x, me.pos.z, 4.4, 0.2);
    if (d < 0.7 && me.state !== 'rag') { a.hunt = 0; STATS.tcCaught = true; tcFine(); }
    if (me.pos.x > g.x + 6 || d > 14) { a.hunt = 0; if (me.pos.x > g.x + 6) say('Got away!', 1); }
  }
}
// ---- the ladies coach: walk in and the aunties walk you straight back out ----
function ladiesBrain(c, a, dt) {
  const me = ME, T = TRAIN;
  const meIn = me.carrier === T && TRAIN.coachAt(me.pos.x) === LADIES && me.state !== 'rag';
  if (meIn) {
    const d = steer(c, me.pos.x, me.pos.z, 2.2, 0.2);
    if (d < 0.75 && (a.cd || 0) < T_now) {
      a.cd = T_now + 0.9;
      // push you toward the nearest door, and out
      const dr = nearestDoor(me.pos.x, 20), dx = T.x + dr.x - me.pos.x, s = me.pos.z > T.z ? 1 : -1;
      const nx = clamp(dx, -1, 1), nz = Math.abs(dx) < 1 ? s : 0;
      me.vel.x += nx * 4.5; me.vel.z += nz * 5; me.stag = 0.4; c.pushT = 0.3; sfx('aunty', 1, c.pos.x, c.pos.z);
      if (!a.said && T_now - (LADIES_SAY.t || 0) > 4) { LADIES_SAY.t = T_now; say('Ladies coach!', 1.4); }
    }
  } else { steer(c, T.x + a.home.x, a.home.z, 1, 0.8); }
}
const LADIES_SAY = { t: 0 };
function auntyShoveBack(o, me) { me.vel.x -= Math.sin(me.yawV) * 5; me.vel.z -= Math.cos(me.yawV) * 5; me.stag = 0.5; sfx('aunty'); }
