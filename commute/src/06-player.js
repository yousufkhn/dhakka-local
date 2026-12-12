// ================= you =================
const STATS = { tumbles: 0, bowled: 0, dominos: 0, shoves: 0, vada: 0, missed: 0, swept: 0, seat: 0, ticket: false, dal: false, tcCaught: false, pulled: 0 };
const ME_LOOK = { skin: 0xc48a5c, hair: 0x1a1210, shoe: 0x3a2414, style: 'shirt', top: 0xfff4c2, pants: 0x34404f, hs: 'short', half: false, bag: 0, bagc: 0x2a2a2a, glasses: false, must: true, scale: 1, wide: 1.02 };
const PL = { boost: 0, jumpCd: 0, actCd: 0, airJump: false, lastHit: -9, coyote: 0, holdT: 0 };
const RUN_SPD = 5.3, BOOST_SPD = 6.6;
const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.44, 28), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.75, depthWrite: false }));
ring.rotation.x = -Math.PI / 2; ring.renderOrder = 2; scene.add(ring);
const SEATR = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.24, 20), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.renderOrder = 3; m.visible = false; scene.add(m); return m; });
function seatRings(c) {
  let n = 0;
  if (c.carrier === TRAIN && c.state === 'walk' && !c.hang) {
    const lx = c.pos.x - TRAIN.x, fr = TRAIN.seats.filter(s => (!s.by || s.by.dead || s.by.seat !== s) && Math.abs(s.x - lx) < 5 && Math.abs(s.z - c.pos.z) < 3.5).sort((a, b) => Math.abs(a.x - lx) - Math.abs(b.x - lx));
    for (const s of fr.slice(0, 3)) { const m = SEATR[n++]; m.visible = true; m.position.set(TRAIN.x + s.x, s.y + 0.47, s.z); m.scale.setScalar(1 + Math.sin(T_now * 8) * 0.15); }
    if (n && T_now - (PL.seatTip || -99) > 20) { PL.seatTip = T_now; tip(TOUCH ? 'Seat free! Tap <kbd>PUSH</kbd> on it' : 'Seat free! <kbd>E</kbd> on it', 1.8); }
  }
  for (let i = n; i < 3; i++) SEATR[i].visible = false;
}
// big stations: a ring on the nearest pole while the tide is on, until you hold it
const POLER = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.3, 20), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
POLER.rotation.x = -Math.PI / 2; POLER.visible = false; scene.add(POLER);
function poleHint(c) {
  POLER.visible = false;
  if (!GAME.tide || c.carrier !== TRAIN || c.state !== 'walk' || c.hold || TRAIN.mode !== 'dwell') return;
  const lx = c.pos.x - TRAIN.x; let b = null, bd = 4;
  for (const p of TRAIN.poles) { const d = Math.hypot(p.x - lx, p.z - c.pos.z); if (d < bd) { bd = d; b = p; } }
  if (b) { POLER.visible = true; POLER.position.set(TRAIN.x + b.x, CFY + 0.03, b.z); POLER.scale.setScalar(1 + Math.sin(T_now * 9) * 0.2); }
}
function camRight() { return { x: -Math.cos(CAM.yaw), z: Math.sin(CAM.yaw) }; }
function playerTick(dt) {
  const c = ME; if (!c) return;
  PL.boost = Math.max(0, PL.boost - dt); PL.jumpCd -= dt; PL.actCd -= dt;
  const ctl = GAME.ctl && c.state !== 'rag' && !GAME.lockMe;
  // camera-relative stick
  const fx = Math.sin(CAM.yaw), fz = Math.cos(CAM.yaw), r = camRight();
  let mx = ctl ? IN.mx : 0, mz = ctl ? IN.mz : 0;
  let wx = fx * mz + r.x * mx, wz = fz * mz + r.z * mx;
  const press = c.press || 0;
  // a packed crowd slows you down; squeezing turns your shoulders
  const top = (PL.boost > 0 ? BOOST_SPD : RUN_SPD) / (1 + press * 2.2) * (c.hang ? 0.35 : 1);
  c.squeeze = damp(c.squeeze || 0, clamp(press * 2.5, 0, 1), 6, dt);
  c.want = c.want || { x: 0, z: 0 };
  c.want.x = wx * top; c.want.z = wz * top;
  if (c.state === 'sit') { c.want.x = c.want.z = 0; if (ctl && (Math.hypot(mx, mz) > 0.6 || IN.actP)) standFromSeat(c); }
  // jump: also how you hop onto the footboard and over puddles
  if (c.grounded) PL.coyote = 0.12; else PL.coyote -= dt;
  if (ctl && IN.jumpP && PL.coyote > 0 && PL.jumpCd < 0 && (c.state === 'walk')) {
    c.vel.y = 7.2; c.pos.y += 0.02; c.grounded = false; PL.jumpCd = 0.3; PL.coyote = 0; sfx('jump');
    if (c.hang) c.hangLean = 0.6; // leaning in on the footboard
  }
  // ACTION: one button that does the obvious thing
  if (ctl && IN.actP && PL.actCd < 0) doAction(c);
  // hold a pole or strap: stand still in the train with the button held
  c.hold = null;
  if (ctl && c.carrier && c.state === 'walk' && (IN.act || c.hang) && TRAIN.nearPole(c, 0.85)) { c.hold = 1; }
  poleHint(c);
  // you
  ring.position.set(c.pos.x, (c.state === 'rag' ? groundAt(c.J[6], c.J[8], c.J[7]) : c.pos.y) + 0.03, c.state === 'rag' ? c.J[8] : c.pos.z);
  if (c.state === 'rag') ring.position.x = c.J[6];
  ring.visible = !GAME.cine;
  // little prompts for the two moves you'd never guess: grabbing a moving door, and a seat that just freed up
  if (ctl && !c.carrier && c.state === 'walk' && trainDoorNear(c) && T_now - (PL.grabTip || -99) > 9) { PL.grabTip = T_now; tip(TOUCH ? 'Tap <kbd>PUSH</kbd> to grab the door!' : '<kbd>E</kbd> grab the door!', 1.6); }
  seatRings(c);
  IN.actP = false; IN.jumpP = false;
}
function doAction(c) {
  PL.actCd = 0.3;
  if (GAME.leg === 'office' && Math.hypot(c.pos.x - SPOTS.thumb.x, c.pos.z - SPOTS.thumb.z) < 1.3) { PUNCHM.want = true; return; }
  // the kids' cricket ball coming at you? catch it
  const cb = HAZ.find(h => h.kind === 'cricket' && h.ball);
  if (cb && Math.hypot(cb.ball.x - c.pos.x, cb.ball.z - c.pos.z) < 1.7 && cb.ball.y < 2.3) { catchBall(c, cb); return; }
  // a train door going past, still slow enough? grab the pole and swing on (the real Mumbai way)
  if (!c.carrier && trainDoorNear(c)) { grabTrain(c); return; }
  // 1) a free seat right here? sit down
  const seat = TRAIN.freeSeatNear(c);
  if (seat) { sitDown(c, seat); return; }
  // 2) somebody in front? shove
  const fx = Math.sin(c.yawV), fz = Math.cos(c.yawV);
  let best = null, bd = 1.25;
  forNear(c.pos.x, c.pos.z, 1.4, o => {
    if (o === c || o.state === 'rag' || o.dead || o.state === 'pack' || Math.abs(o.pos.y - c.pos.y) > 1) return;
    const dx = o.pos.x - c.pos.x, dz = o.pos.z - c.pos.z, d = Math.hypot(dx, dz);
    if (d < bd && (dx * fx + dz * fz) / (d || 1) > 0.35) { bd = d; best = o; }
  });
  if (best || c.spdNow < 2.6 || !c.grounded || c.carrier) {
    c.pushT = 0.3; sfx('shove');
    if (best) {
      STATS.shoves++; hitStop(0.045); sfx('grunt', 0.9); CAM.kick = Math.max(CAM.kick || 0, 0.45); best.yellT = T_now + 0.8;
      const dx = best.pos.x - c.pos.x, dz = best.pos.z - c.pos.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d;
      const sp = c.spdNow, m = best.mass * (best.state === 'sit' ? 4 : 1);
      if (best.kind === 'coolie' || best.tag === 'cow') { c.vel.x -= nx * 4; c.vel.z -= nz * 4; c.stag = 0.4; sfx('oof', 0.7); if (best.tag === 'cow') sfx('moo'); best.stag = 0.2; return; }
      if (best.tag === 'aunty_guard') { auntyShoveBack(best, c); return; }
      if (best.state === 'sit') { best.stag = 0.3; sfx('yell', 0.6, best.pos.x, best.pos.z); best.mood = 2; return; }
      if (best.stag > 0 || sp > 3.6) { if (knock(best, nx * (6 + sp) / m, 3, nz * (6 + sp) / m, 'shove')) { hitStop(0.09); CAM.kick = 1; shake(0.15); } sfx('oof', 1, best.pos.x, best.pos.z); }
      else { best.vel.x += nx * 5 / m; best.vel.z += nz * 5 / m; best.stag = 0.6; if (Math.random() < 0.5) sfx('yell', 0.6, best.pos.x, best.pos.z); }
      best.mood = 2; best.angryAt = T_now;
      if (best.onShoved) best.onShoved(c);
    }
    return;
  }
  // 3) running in the open: dive forward
  c.state = 'dive'; c.diveT = 0; const sp = Math.max(c.spdNow, 4);
  c.vel.x = fx * (sp + 3.4); c.vel.z = fz * (sp + 3.4); c.vel.y = 3.2; c.grounded = false; c.pos.y += 0.02;
  sfx('whoosh'); sfx('yell', 0.5);
}
function catchBall(c, h) {
  h.ball = null; h.t = 14; if (h.mesh) h.mesh.position.y = -5;
  c.pushT = 0.3; STATS.caught = 1; PL.boost = Math.max(PL.boost, 3);
  hitStop(0.06); burst(c.J[21], c.J[22], c.J[23], 0.6); sfx('clap', 1); sfx('yell', 0.8, -2.5, h.z); sfx('coin', 0.7);
  say('Caught! OUT!', 1.4); sfx('cheer', 1);
  for (const o of CH) if (!o.isMe && !o.dead && o.state === 'walk' && Math.hypot(o.pos.x - c.pos.x, o.pos.z - c.pos.z) < 9) { o.clapT = T_now + 1.6; o.yellT = T_now + 0.8; }
}
// which door of the moving train is right beside you (on the platform edge)?
function trainDoorNear(c) {
  const T = TRAIN; if (!T.on || Math.abs(T.vx) < 0.8 || Math.abs(T.vx) > 10 || T.mode === 'dwell') return null;
  const s = c.pos.z > T.z ? 1 : -1;
  if (Math.abs(c.pos.z - (T.z + s * (HW + 0.25))) > 1.5 || Math.abs(c.pos.y - PFY) > 0.4 || !LINE.platformBeside(c.pos.x, s)) return null;
  const d = T.doorAt(c.pos.x, s, 0.9); return d ? { d, s } : null;
}
function grabTrain(c) {
  const T = TRAIN, n = trainDoorNear(c); if (!n) return;
  const { d, s } = n, dv = Math.abs(T.vx - c.vel.x);
  c.pushT = 0.3; sfx('whoosh', 1);
  const ok = dv < 4.5 || (dv < 7 && rnd() < 0.55);
  if (!ok) {
    // the pole tears out of your hand: dragged a step and spun onto the platform
    knock(c, T.vx * 0.75, 3.5, -s * 2.5, 'grab'); say(pick(['Too fast!', 'Missed the pole!']), 1.3); STATS.grabFail = (STATS.grabFail || 0) + 1; return;
  }
  const px = T.x + d.x, off = c.pos.x > px ? 0.34 : -0.34;
  c.pos.x = px + off; c.pos.z = T.z + s * (HW + 0.16); c.pos.y = CFY - 0.1;
  c.vel.x = 0; c.vel.z = 0; c.vel.y = 0; c.grounded = true; c.carrier = T; c.air = 0;
  c.J.set(c.T); c.getT = 0;
  slowMo(0.55); CAM.kick = 0.8; shake(0.12); sfx('clack', 1); sfx('clap', 0.5);
  STATS.grabbed = (STATS.grabbed || 0) + 1; sfx('cheer', 0.8);
  say(T.vx > 4 ? pick(['Running board!', 'Swung on!', 'Like a pro!']) : 'Got the pole!', 1.4);
}
function sitDown(c, seat) { seat.by = c; c.seat = seat; c.state = 'sit'; c.pos.x = seat.x + TRAIN.x; c.pos.z = seat.z; c.pos.y = seat.y; c.yaw = c.yawV = c.faceYaw = seat.yaw; c.vel.x = c.vel.z = 0; sfx('coin'); STATS.seat = 1; say('Seat!', 1.2); }
function standFromSeat(c) { if (c.seat) c.seat.by = null; c.seat = null; c.state = 'walk'; c.faceYaw = null; c.pos.z *= 0.8; }
let lastKnockSay = -9;
function onMeKnocked(why, v) {
  STATS.tumbles++; shake(0.35); sfx('oof', 1); PL.lastHit = T_now;
  if (why === 'train' || why === 'fall') sfx('thud');
  if (TIFFIN.ok && v > 7 && Math.random() < 0.35) { TIFFIN.ok = false; STATS.dal = true; sfx('splash'); say('Dal everywhere!', 1.4); }
}
function onMeUp() {}
const TIFFIN = { ok: true };
// ================= camera: chase cam behind your back =================
// a ray from your head to the camera against the solid walls; returns the free fraction (1 = clear)
function camRay(ax, ay, az, bx, by, bz) {
  let best = 1;
  const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), z0 = Math.min(az, bz), z1 = Math.max(az, bz);
  const seen = camRay.seen || (camRay.seen = new Set()); seen.clear();
  for (let i = Math.floor((x0 - 0.3) / CELL); i <= Math.floor((x1 + 0.3) / CELL); i++) for (let j = Math.floor((z0 - 0.3) / CELL); j <= Math.floor((z1 + 0.3) / CELL); j++) {
    const l = STATIC.grid.get(gk(i, j)); if (!l) continue;
    for (const w of l.w) {
      if (seen.has(w)) continue; seen.add(w);
      if (!w.camOnly && (w.gate || w.off || w.nocam || w.y1 - Math.max(w.y0, 0) < 2.2 || (w.x1 - w.x0 < 0.6 && w.z1 - w.z0 < 0.6))) continue;
      // slab test in 3D against the wall box grown by the camera's near radius
      const pad = 0.25; let t0 = 0, t1 = 1, ok = true;
      for (const [a, b, lo, hi] of [[ax, bx, w.x0 - pad, w.x1 + pad], [ay, by, w.y0, w.y1 + pad], [az, bz, w.z0 - pad, w.z1 + pad]]) {
        const d = b - a;
        if (Math.abs(d) < 1e-6) { if (a < lo || a > hi) { ok = false; break; } continue; }
        let ta = (lo - a) / d, tb = (hi - a) / d; if (ta > tb) { const q = ta; ta = tb; tb = q; }
        t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) { ok = false; break; }
      }
      if (ok && t0 > 0.02 && t0 < best) best = t0;
    }
  }
  return best;
}
const CAM = { yaw: Math.PI, dist: 5.2, h: 2.5, look: new V3(), pos: new V3(), fovK: 0, cine: null, tight: 0 };
function camTick(dt) {
  const c = ME; if (!c) return;
  const px = c.state === 'rag' ? c.J[6] : c.pos.x, py = c.state === 'rag' ? c.J[7] - 0.8 : c.pos.y, pz = c.state === 'rag' ? c.J[8] : c.pos.z;
  // follow the way you run; in the train hold the view along the coach
  const sp = Math.hypot(c.vel.x, c.vel.z);
  if (CAM.cine) { CAM.cine(dt); return; }
  // follow where you are TRYING to go (the stick), not where bumps knock you: holding forward always runs straight
  const wsp = c.want ? Math.hypot(c.want.x, c.want.z) : 0;
  if (c.state !== 'rag' && c.state !== 'sit' && wsp > 1.2 && sp > 0.8 && !c.hang) {
    const vy = Math.atan2(c.want.x, c.want.z), d = angW(vy - CAM.yaw);
    // turning hard sideways moves the camera slower, so A/D steer instead of spinning the view
    const back = Math.abs(d) > 2.4;
    if (!back) CAM.yaw += d * (1 - Math.exp(-dt * (1.6 + Math.min(sp, 5) * 0.25)));
  }
  if (GAME.guideYaw != null && sp < 0.5 && c.state === 'walk') CAM.yaw += angW(GAME.guideYaw - CAM.yaw) * (1 - Math.exp(-dt * 0.8));
  if (c.hang) CAM.yaw += angW((c.hangYaw ?? CAM.yaw) - CAM.yaw) * (1 - Math.exp(-dt * 3));
  const tight = GAME.camTight || 0;
  CAM.tight = damp(CAM.tight, tight, 3, dt);
  const inCoach = c.carrier === TRAIN && tight > 0.9 && c.state !== 'rag';
  // inside the coach: look down the aisle, along the train, the way you're heading
  if (inCoach) { const wx = c.want ? c.want.x : 0; if (Math.abs(wx) > 0.8) CAM.aisle = Math.sign(wx); if (!CAM.aisle) CAM.aisle = Math.sin(CAM.yaw) >= 0 ? 1 : -1; CAM.yaw += angW(CAM.aisle * Math.PI / 2 - CAM.yaw) * (1 - Math.exp(-dt * 4)); } else CAM.aisle = 0;
  // ride along with whatever you stand on, so a moving train never leaves the camera behind
  if (c.carrier && c.carrier.vx) { CAM.pos.x += c.carrier.vx * dt; }
  const dist = lerp(5.4, 2.7, CAM.tight) + (c.state === 'rag' ? 1 : 0), h = lerp(2.55, 1.95, CAM.tight);
  const fx = Math.sin(CAM.yaw), fz = Math.cos(CAM.yaw);
  const tx = px - fx * dist, ty = py + h + 0.3, tz = pz - fz * dist;
  let k = 1 - Math.exp(-dt * 9);
  if (CAM.snap) { k = 1; CAM.snap = false; }
  CAM.pos.x = lerp(CAM.pos.x, tx, k); CAM.pos.y = lerp(CAM.pos.y, ty, k); CAM.pos.z = lerp(CAM.pos.z, tz, k);
  // never look through a wall: pull in toward your head when a building or stair wall is in the way
  const hx = px, hy = py + 1.5, hz = pz;
  const f = camRay(hx, hy, hz, CAM.pos.x, CAM.pos.y, CAM.pos.z);
  CAM.block = f < CAM.block ? f : damp(CAM.block ?? 1, f, 2.5, dt);

  // the moving train: keep up with it exactly
  if (c.carrier) CAM.pos.x += 0;
  CAM.look.set(px + fx * lerp(2.2, 3.2, CAM.tight), py + lerp(1.25, 1.0, CAM.tight), pz + fz * lerp(2.2, 0.6, CAM.tight));
  // inside the coach, never let the camera poke out through the roof
  if (CAM.tight > 0.3 && c.carrier === TRAIN) {
    CAM.pos.y = Math.min(CAM.pos.y, CFY + 2.55);
    // stay inside the coach: between its side walls and its end walls
    CAM.pos.z = clamp(CAM.pos.z, TRAIN.z - HW + 0.3, TRAIN.z + HW - 0.3);
    const k2 = TRAIN.coachAt(px); if (k2 >= 0) { const cx = TRAIN.x + coX(k2); CAM.pos.x = clamp(CAM.pos.x, cx - CO_L / 2 + 0.35, cx + CO_L / 2 - 0.35); }
  }
  camera.position.copy(CAM.pos);
  if (CAM.block < 0.999) { const b = Math.max(0.12, CAM.block); camera.position.x = hx + (CAM.pos.x - hx) * b; camera.position.z = hz + (CAM.pos.z - hz) * b; camera.position.y = hy + (CAM.pos.y - hy) * b + (1 - b) * 0.9; }
  if (SHAKE.a > 0.001) { camera.position.x += (Math.random() - 0.5) * SHAKE.a * 0.5; camera.position.y += (Math.random() - 0.5) * SHAKE.a * 0.5; SHAKE.a *= Math.exp(-dt * 7); }
  camera.lookAt(CAM.look);
  // a little wider when sprinting with a boost or hanging off the door
  const fov = (camera.aspect < 1 ? 72 : 60) + (PL.boost > 0 ? 5 : 0) + (c.hang ? 6 : 0) + clamp((c.spdNow - 4) * 1.2, 0, 3);
  // a hit punches the lens in for a moment
  CAM.kick = Math.max(0, (CAM.kick || 0) - dt * 5);
  const fk = fov - CAM.kick * CAM.kick * 7;
  if (Math.abs(camera.fov - fk) > 0.05) { camera.fov = CAM.kick > 0 ? fk : damp(camera.fov, fk, 3, dt); camera.updateProjectionMatrix(); }
  SKY.position.copy(camera.position);
  sun.position.set(px + SUN_OFF.x, SUN_OFF.y, pz + SUN_OFF.z); sun.target.position.set(px, 0, pz);
}
