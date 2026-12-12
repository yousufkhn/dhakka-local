// ================= you =================
const STATS = { tumbles: 0, bowled: 0, dominos: 0, shoves: 0, vada: 0, missed: 0, swept: 0, seat: 0, ticket: false, dal: false, tcCaught: false, pulled: 0 };
const ME_LOOK = { skin: 0xc48a5c, hair: 0x1a1210, shoe: 0x3a2414, style: 'shirt', top: 0xfff4c2, pants: 0x34404f, hs: 'short', half: false, bag: 0, bagc: 0x2a2a2a, glasses: false, must: true, scale: 1, wide: 1.02 };
const PL = { boost: 0, jumpCd: 0, actCd: 0, airJump: false, lastHit: -9, coyote: 0, holdT: 0 };
const RUN_SPD = 5.3, BOOST_SPD = 6.6;
const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.44, 28), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.75, depthWrite: false }));
ring.rotation.x = -Math.PI / 2; ring.renderOrder = 2; scene.add(ring);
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
  if (ctl && c.carrier && c.state === 'walk' && (IN.act || c.hang) && TRAIN.nearPole(c)) { c.hold = 1; }
  // you
  ring.position.set(c.pos.x, (c.state === 'rag' ? groundAt(c.J[6], c.J[8], c.J[7]) : c.pos.y) + 0.03, c.state === 'rag' ? c.J[8] : c.pos.z);
  if (c.state === 'rag') ring.position.x = c.J[6];
  ring.visible = !GAME.cine;
  IN.actP = false; IN.jumpP = false;
}
function doAction(c) {
  PL.actCd = 0.3;
  if (GAME.leg === 'office' && Math.hypot(c.pos.x - SPOTS.thumb.x, c.pos.z - SPOTS.thumb.z) < 1.3) { PUNCHM.want = true; return; }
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
      STATS.shoves++;
      const dx = best.pos.x - c.pos.x, dz = best.pos.z - c.pos.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d;
      const sp = c.spdNow, m = best.mass * (best.state === 'sit' ? 4 : 1);
      if (best.kind === 'coolie' || best.tag === 'cow') { c.vel.x -= nx * 4; c.vel.z -= nz * 4; c.stag = 0.4; sfx('oof', 0.7); if (best.tag === 'cow') sfx('moo'); best.stag = 0.2; return; }
      if (best.tag === 'aunty_guard') { auntyShoveBack(best, c); return; }
      if (best.state === 'sit') { best.stag = 0.3; sfx('yell', 0.6, best.pos.x, best.pos.z); best.mood = 2; return; }
      if (best.stag > 0 || sp > 3.6) { knock(best, nx * (6 + sp) / m, 3, nz * (6 + sp) / m, 'shove'); sfx('oof', 1, best.pos.x, best.pos.z); }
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
const CAM = { yaw: Math.PI, dist: 5.2, h: 2.5, look: new V3(), pos: new V3(), fovK: 0, cine: null, tight: 0 };
function camTick(dt) {
  const c = ME; if (!c) return;
  const px = c.state === 'rag' ? c.J[6] : c.pos.x, py = c.state === 'rag' ? c.J[7] - 0.8 : c.pos.y, pz = c.state === 'rag' ? c.J[8] : c.pos.z;
  // follow the way you run; in the train hold the view along the coach
  const sp = Math.hypot(c.vel.x, c.vel.z);
  if (CAM.cine) { CAM.cine(dt); return; }
  if (c.state !== 'rag' && c.state !== 'sit' && sp > 1.2 && !c.hang) {
    const vy = Math.atan2(c.vel.x, c.vel.z), d = angW(vy - CAM.yaw);
    // turning hard sideways moves the camera slower, so A/D steer instead of spinning the view
    const back = Math.abs(d) > 2.4;
    if (!back) CAM.yaw += d * (1 - Math.exp(-dt * (1.6 + Math.min(sp, 5) * 0.25)));
  }
  if (GAME.guideYaw != null && sp < 0.5 && c.state === 'walk') CAM.yaw += angW(GAME.guideYaw - CAM.yaw) * (1 - Math.exp(-dt * 0.8));
  if (c.hang) CAM.yaw += angW((c.hangYaw ?? CAM.yaw) - CAM.yaw) * (1 - Math.exp(-dt * 3));
  const tight = GAME.camTight || 0;
  CAM.tight = damp(CAM.tight, tight, 3, dt);
  const dist = lerp(5.4, 3.0, CAM.tight) + (c.state === 'rag' ? 1 : 0), h = lerp(2.55, 2.25, CAM.tight);
  const fx = Math.sin(CAM.yaw), fz = Math.cos(CAM.yaw);
  const tx = px - fx * dist, ty = py + h + 0.3, tz = pz - fz * dist;
  let k = 1 - Math.exp(-dt * 9);
  if (CAM.snap) { k = 1; CAM.snap = false; }
  CAM.pos.x = lerp(CAM.pos.x, tx, k); CAM.pos.y = lerp(CAM.pos.y, ty, k); CAM.pos.z = lerp(CAM.pos.z, tz, k);
  // the moving train: keep up with it exactly
  if (c.carrier) CAM.pos.x += 0;
  CAM.look.set(px + fx * 2.2, py + lerp(1.25, 0.9, CAM.tight), pz + fz * 2.2);
  // inside the coach, never let the camera poke out through the roof
  if (CAM.tight > 0.3 && c.carrier === TRAIN) CAM.pos.y = Math.min(CAM.pos.y, CFY + 2.75);
  camera.position.copy(CAM.pos);
  if (SHAKE.a > 0.001) { camera.position.x += (Math.random() - 0.5) * SHAKE.a * 0.5; camera.position.y += (Math.random() - 0.5) * SHAKE.a * 0.5; SHAKE.a *= Math.exp(-dt * 7); }
  camera.lookAt(CAM.look);
  // a little wider when sprinting with a boost or hanging off the door
  const fov = (camera.aspect < 1 ? 72 : 60) + (PL.boost > 0 ? 5 : 0) + (c.hang ? 6 : 0);
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = damp(camera.fov, fov, 3, dt); camera.updateProjectionMatrix(); }
  sun.position.set(px + SUN_OFF.x, SUN_OFF.y, pz + SUN_OFF.z); sun.target.position.set(px, 0, pz);
}
