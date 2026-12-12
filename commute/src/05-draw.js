// ================= drawing people: a few instanced meshes for the whole crowd =================
const MAXC = 340;
function outlineMat(k) {
  const m = new THREE.MeshBasicMaterial({ color: 0x2a1a10, side: THREE.BackSide });
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += normal * ${k.toFixed(3)};`); };
  return m;
}
const DR = {};
function makeIM(name, geo, n, { ol = 0, cast = true, color = true, mat } = {}) {
  const m = mat || new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad });
  const im = new THREE.InstancedMesh(geo, m, n);
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  if (color) { im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); im.instanceColor.setUsage(THREE.DynamicDrawUsage); }
  im.castShadow = cast; im.receiveShadow = false; im.frustumCulled = false; im.count = 0;
  scene.add(im);
  if (ol && !LOW) { const o = new THREE.InstancedMesh(geo, outlineMat(ol), n); o.instanceMatrix = im.instanceMatrix; o.frustumCulled = false; o.count = 0; scene.add(o); im.userData.ol = o; }
  DR[name] = { im, i: 0 };
  return im;
}
{
  const cap = new THREE.CapsuleGeometry(0.5, 1, 3, 10);
  makeIM('head', new THREE.SphereGeometry(1, 16, 12), MAXC, { ol: 0.09 });
  makeIM('hair', new THREE.SphereGeometry(1.04, 14, 8, 0, TAU, 0, Math.PI * 0.52), MAXC, { ol: 0.06 });
  makeIM('hairb', new THREE.SphereGeometry(1, 10, 8), MAXC, { ol: 0.1 });
  makeIM('torso', cap, MAXC, { ol: 0.07 });
  makeIM('limb', new THREE.CapsuleGeometry(0.5, 1, 2, 7), MAXC * 8, { ol: 0.14 });
  makeIM('hand', new THREE.SphereGeometry(1, 8, 6), MAXC * 2, { cast: false });
  makeIM('foot', new THREE.BoxGeometry(1, 1, 1), MAXC * 2, { ol: 0.12, cast: false });
  makeIM('eye', new THREE.SphereGeometry(1, 8, 6), MAXC * 2, { cast: false, color: false, mat: new THREE.MeshBasicMaterial({ color: 0x1a1010 }) });
  makeIM('skirt', new THREE.ConeGeometry(1, 1, 12, 1, true), MAXC, { ol: 0.06, mat: new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, side: THREE.DoubleSide }) });
  makeIM('acc', new THREE.BoxGeometry(1, 1, 1), MAXC * 2, { ol: 0.06 });
  makeIM('must', new THREE.BoxGeometry(1, 1, 1), MAXC, { cast: false, color: false, mat: new THREE.MeshBasicMaterial({ color: 0x1a1010 }) });
  makeIM('brow', new THREE.BoxGeometry(1, 1, 1), MAXC * 2, { cast: false, color: false, mat: new THREE.MeshBasicMaterial({ color: 0x1a1010 }) });
  makeIM('mouth', new THREE.SphereGeometry(1, 10, 6), MAXC, { cast: false, color: false, mat: new THREE.MeshBasicMaterial({ color: 0x5a1a14 }) });
  makeIM('blob', new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2), MAXC, { cast: false, color: false, mat: new THREE.MeshBasicMaterial({ color: 0x2a1a10, transparent: true, opacity: 0.22, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) });
}
const _rz = new THREE.Matrix4();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new V3(), _sc = new V3(), _a = new V3(), _b = new V3(), _d = new V3(), _up = new V3(0, 1, 0);
const _X = new V3(), _Y = new V3(), _Z = new V3(), _col = new THREE.Color();
function put(name, m, col) { const D = DR[name]; if (D.i >= D.im.instanceMatrix.count) return; D.im.setMatrixAt(D.i, m); if (col != null && D.im.instanceColor) { _col.setHex(col); D.im.instanceColor.setXYZ(D.i, _col.r, _col.g, _col.b); } D.i++; }
function seg(name, J, a, b, r, col, ext = 1.1) {
  _a.set(J[a * 3], J[a * 3 + 1], J[a * 3 + 2]); _b.set(J[b * 3], J[b * 3 + 1], J[b * 3 + 2]);
  _d.subVectors(_b, _a); const L = _d.length() || 1e-3; _d.multiplyScalar(1 / L);
  _q.setFromUnitVectors(_up, _d); _p.addVectors(_a, _b).multiplyScalar(0.5); _sc.set(r * 2, (L + r * ext) / 2, r * 2);
  _m.compose(_p, _q, _sc); put(name, _m, col);
}
function basisAt(name, pos, sx, sy, sz, col) { _m.makeBasis(_X, _Y, _Z); _m.scale(_sc.set(sx, sy, sz)); _m.setPosition(pos); put(name, _m, col); }
const _hp = new V3();
const CAMPOS = new V3();
function drawChars() {
  for (const k in DR) DR[k].i = 0;
  const cx = camera.position.x, cz = camera.position.z;
  const fx = Math.sin(CAM.yaw), fz = Math.cos(CAM.yaw);
  const lx0 = ME ? ME.pos.x - cx : 0, lz0 = ME ? ME.pos.z - cz : 0, dP = Math.hypot(lx0, lz0) || 1, lx = lx0 / dP, lz = lz0 / dP, hideR2 = Math.min(2.4, dP * 0.55) ** 2;
  for (const c of CH) {
    if (c.dead || c.hidden) continue;
    const dx = c.pos.x - cx, dz = c.pos.z - cz, d2 = dx * dx + dz * dz;
    if (d2 > 110 * 110) continue;
    if (d2 > 36 && dx * fx + dz * fz < -6) continue; // behind the camera
    if (!c.isMe && d2 < (CAM.tight > 0.5 ? 2.6 : 1.3) && Math.abs(c.J[1] - camera.position.y) < 1.4) continue; // right in front of the lens
    if (!c.isMe && d2 < hideR2 && dx * lx + dz * lz > 0) continue; // standing between the lens and you
    const J = c.J, L = c.look, s = L.scale, W = L.wide;
    // torso basis from the joints
    const chx = J[3], chy = J[4], chz = J[5], pvx = J[6], pvy = J[7], pvz = J[8];
    _Y.set(chx - pvx, chy - pvy, chz - pvz).normalize();
    _X.set(J[9] - J[12], J[10] - J[13], J[11] - J[14]);
    _X.addScaledVector(_Y, -_X.dot(_Y)); if (_X.lengthSq() < 1e-6) _X.set(1, 0, 0); _X.normalize();
    _Z.crossVectors(_X, _Y);
    const top = L.top, skin = L.skin;
    // torso
    _p.set((chx + pvx) / 2 + _Y.x * 0.04, (chy + pvy) / 2 + _Y.y * 0.04, (chz + pvz) / 2 + _Y.z * 0.04);
    const kurta = L.style === 'kurta';
    basisAt('torso', _p, 0.46 * W * s, 0.34 * s * (kurta ? 1.12 : 1), 0.32 * s * W ** 0.5, top);
    // head: sits on the chest, nods with it
    _hp.set(J[0], J[1], J[2]);
    const hr = 0.215 * s * (L.scale < 0.85 ? 1.15 : 1);
    basisAt('head', _hp, hr, hr * 1.02, hr, skin);
    if (L.hs !== 'bald') { _p.copy(_hp).addScaledVector(_Y, 0.025 * s).addScaledVector(_Z, -0.02); basisAt('hair', _p, hr, hr * (L.hs === 'spiky' ? 1.3 : 1), hr, L.hair); }
    else { _p.copy(_hp).addScaledVector(_Y, -0.03).addScaledVector(_Z, -0.05); basisAt('hair', _p, hr * 0.98, hr * 0.6, hr * 0.98, L.hair); }
    if (L.hs === 'bun') { _p.copy(_hp).addScaledVector(_Z, -hr * 0.95).addScaledVector(_Y, hr * 0.2); basisAt('hairb', _p, hr * 0.42, hr * 0.42, hr * 0.42, L.hair); }
    else if (L.hs === 'long') { _p.copy(_hp).addScaledVector(_Z, -hr * 0.6).addScaledVector(_Y, -hr * 0.55); basisAt('hairb', _p, hr * 0.85, hr * 1.1, hr * 0.5, L.hair); }
    // eyes (with a blink now and then)
    const bl = ((c.blink + T_now) % 4.2) < 0.12 ? 0.15 : 1;
    for (const sd of [-1, 1]) { _p.copy(_hp).addScaledVector(_Z, hr * 0.86).addScaledVector(_X, sd * hr * 0.36).addScaledVector(_Y, hr * 0.12); basisAt('eye', _p, hr * 0.17, hr * 0.2 * bl, hr * 0.12); }
    if (L.must) { _p.copy(_hp).addScaledVector(_Z, hr * 0.93).addScaledVector(_Y, -hr * 0.28); basisAt('must', _p, hr * 0.62, hr * 0.13, hr * 0.12); }
    // brows and mouth carry the comedy: cross when shoved or shoving, worried when flying, mouth open when yelling
    if (d2 < 900) {
      const rag = c.state === 'rag' || c.state === 'dive' || c.hang, mad = c.mood === 2 || c.pushT > 0, open = rag || c.stag > 0 || c.pushT > 0 || c.yellT > T_now;
      const ba = mad ? 0.45 : rag ? -0.4 : 0.05;
      for (const sd of [-1, 1]) { _p.copy(_hp).addScaledVector(_Z, hr * 0.9).addScaledVector(_X, sd * hr * 0.37).addScaledVector(_Y, hr * (0.38 + (rag ? 0.06 : 0))); _m.makeBasis(_X, _Y, _Z); _m.multiply(_rz.makeRotationZ(sd * ba)); _m.scale(_sc.set(hr * 0.42, hr * 0.09, hr * 0.08)); _m.setPosition(_p); put('brow', _m); }
      _p.copy(_hp).addScaledVector(_Z, hr * 0.9).addScaledVector(_Y, -hr * (L.must ? 0.5 : 0.42));
      basisAt('mouth', _p, hr * (open ? 0.24 : 0.26), hr * (open ? 0.3 : 0.06), hr * 0.1);
    }
    // a soft contact shadow under everyone grounds the crowd even outside the shadow map
    if (d2 < 3600) { const gx = c.state === 'rag' ? pvx : c.pos.x, gz = c.state === 'rag' ? pvz : c.pos.z, gy = c.state === 'rag' ? groundAt(gx, gz, pvy) : c.grounded === false ? groundAt(gx, gz, c.pos.y) : c.pos.y; const hgt = Math.max(0, c.pos.y - gy), bs = 0.42 * W * s / (1 + hgt * 0.6); _m.makeScale(bs, 1, bs); _m.setPosition(gx, gy + 0.02, gz); put('blob', _m); }
    // limbs
    const armT = top, foreC = L.half ? skin : top, leg = L.pants;
    seg('limb', J, 3, 5, 0.068 * s * (W > 1.15 ? 1.2 : 1), armT); seg('limb', J, 4, 6, 0.068 * s * (W > 1.15 ? 1.2 : 1), armT);
    seg('limb', J, 5, 7, 0.06 * s, foreC); seg('limb', J, 6, 8, 0.06 * s, foreC);
    seg('limb', J, 9, 11, 0.09 * s * W ** 0.5, leg); seg('limb', J, 10, 12, 0.09 * s * W ** 0.5, leg);
    seg('limb', J, 11, 13, 0.078 * s, leg); seg('limb', J, 12, 14, 0.078 * s, leg);
    for (const h of [7, 8]) { _p.set(J[h * 3], J[h * 3 + 1], J[h * 3 + 2]); _m.makeScale(0.075 * s, 0.075 * s, 0.075 * s); _m.setPosition(_p); put('hand', _m, skin); }
    // shoes: point the way the body faces
    const yaw = Math.atan2(_Z.x, _Z.z);
    for (const f of [13, 14]) { _p.set(J[f * 3] + Math.sin(yaw) * 0.05, J[f * 3 + 1] - 0.02, J[f * 3 + 2] + Math.cos(yaw) * 0.05); _q.setFromAxisAngle(_up, yaw); _m.compose(_p, _q, _sc.set(0.14 * s, 0.08 * s, 0.25 * s)); put('foot', _m, L.shoe); }
    // saree / kurta skirt: a cone from the waist
    if (L.style === 'saree' || L.style === 'salwar' || kurta) {
      const fy = Math.min(J[13 * 3 + 1], J[14 * 3 + 1]);
      const low = L.style === 'saree' ? Math.max(c.state === 'rag' ? fy : c.pos.y, fy) + 0.04 : (J[11 * 3 + 1] + J[12 * 3 + 1]) / 2;
      const h = Math.max(0.2, pvy + 0.08 - low);
      if (c.state === 'rag') { _p.set(pvx, pvy, pvz); seg('skirt', J, 2, 11, 0.16 * s * W, top, 0.5); }
      else { _p.set(pvx, pvy + 0.08 - h / 2, pvz); _q.setFromAxisAngle(_up, yaw); _m.compose(_p, _q, _sc.set(0.3 * s * W, h, 0.27 * s * W)); put('skirt', _m, top); }
      if (L.style === 'saree') { _p.set((chx + pvx) / 2, (chy + pvy) / 2 + 0.04, (chz + pvz) / 2).addScaledVector(_Z, 0.13 * s); _m.makeBasis(_X, _Y, _Z); _m.multiply(new THREE.Matrix4().makeRotationZ(0.75)); _m.scale(_sc.set(0.14 * s, 0.62 * s, 0.05)); _m.setPosition(_p); put('acc', _m, shade(top, 0.75)); }
    }
    // bags and things people carry
    if (L.bag === 1) { _p.set((chx + pvx) / 2, (chy + pvy) / 2 + 0.05, (chz + pvz) / 2).addScaledVector(_Z, -0.24 * s * W ** 0.5); basisAt('acc', _p, 0.32 * s, 0.38 * s, 0.16 * s, L.bagc); }
    else if (L.bag === 2) { _p.set(J[6] + 0, J[7], J[8]).addScaledVector(_X, -0.3 * s * W).addScaledVector(_Y, -0.02); basisAt('acc', _p, 0.1 * s, 0.24 * s, 0.26 * s, L.bagc); }
    else if (L.bag === 3) { _p.set(J[21], J[22] - 0.17 * s, J[23]); basisAt('acc', _p, 0.08 * s, 0.26 * s, 0.38 * s, L.bagc); }
    if (c.prop === 1) { _p.set(J[0], J[1] + 0.32 * s, J[2]); basisAt('acc', _p, 0.62, 0.28, 0.42, c.propC || 0x6a4a2a); }
    else if (c.prop === 2) { _p.set(J[21], J[22] - 0.12, J[23]); basisAt('acc', _p, 0.16, 0.24, 0.16, 0xc9ced2); }
    else if (c.prop === 3) { _p.set(J[24], J[25] - 0.1, J[26]); basisAt('acc', _p, 0.14, 0.2, 0.14, 0xd0d6da); } // steel tiffin
    else if (c.prop === 4) { _p.set(J[0], J[1] + 0.25, J[2]); basisAt('acc', _p, 0.5, 0.12, 0.5, 0xd9b26a); } // vendor basket
  }
  for (const k in DR) { const D = DR[k], im = D.im; im.count = D.i; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; if (im.userData.ol) im.userData.ol.count = D.i; }
}
// ---------------- little effects: dust puffs, screen shake, floating marks ----------------
const FX = [];
const dustGeo = new THREE.IcosahedronGeometry(1, 0);
const dustIM = new THREE.InstancedMesh(dustGeo, new THREE.MeshToonMaterial({ color: 0xf2e6cc, gradientMap: grad, transparent: true, opacity: 0.85 }), 160);
dustIM.frustumCulled = false; dustIM.count = 0; scene.add(dustIM);
function dust(x, y, z, n = 4, sp = 1.4) { for (let i = 0; i < n; i++) { if (FX.length > 150) FX.shift(); FX.push({ x, y, z, vx: (Math.random() - 0.5) * sp, vy: Math.random() * sp * 0.6 + 0.3, vz: (Math.random() - 0.5) * sp, t: 0, life: 0.5 + Math.random() * 0.3, s: 0.08 + Math.random() * 0.08 }); } }
function fxTick(dt) {
  let n = 0;
  for (let i = FX.length - 1; i >= 0; i--) { const f = FX[i]; f.t += dt; if (f.t > f.life) { FX.splice(i, 1); continue; } f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.vy -= 0.8 * dt; }
  for (const f of FX) { const k = 1 - f.t / f.life, s = f.s * (0.6 + (1 - k) * 1.4) * k; _m.makeScale(s, s, s); _m.setPosition(f.x, f.y, f.z); dustIM.setMatrixAt(n++, _m); }
  dustIM.count = n; dustIM.instanceMatrix.needsUpdate = true;
}
// impact stars: a white flash-star where a big hit lands, with a short freeze of the whole world (hit-stop)
const BURST = [];
{
  const sh = new THREE.Shape(); const n = 9;
  for (let i = 0; i <= n * 2; i++) { const a = i / (n * 2) * TAU, r = i % 2 ? 0.45 : 1; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? sh.lineTo(x, y) : sh.moveTo(x, y); }
  const g = new THREE.ShapeGeometry(sh);
  for (let i = 0; i < 8; i++) {
    const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, fog: false }));
    const inn = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, depthWrite: false, fog: false })); inn.scale.setScalar(0.55); inn.position.z = 0.01; o.add(inn);
    o.renderOrder = 5; inn.renderOrder = 6; o.visible = false; scene.add(o); BURST.push({ m: o, t: 9, s: 1 });
  }
}
let burstI = 0;
function burst(x, y, z, s = 1) { const b = BURST[burstI++ % BURST.length]; b.m.position.set(x, y, z); b.t = 0; b.s = s; b.m.visible = true; b.m.rotation.z = Math.random() * TAU; }
function burstTick(dt) {
  for (const b of BURST) {
    if (!b.m.visible) continue; b.t += dt;
    const k = b.t / 0.28; if (k >= 1) { b.m.visible = false; continue; }
    const sc = b.s * (k < 0.3 ? k / 0.3 : 1 + (k - 0.3) * 0.4) * 0.7;
    b.m.scale.setScalar(sc); b.m.quaternion.copy(camera.quaternion); b.m.rotateZ(b.t * 3);
    b.m.material.opacity = b.m.children[0].material.opacity = k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5;
  }
}
const HIT = { t: 0 }, SLOW = { t: 0 };
function slowMo(s) { SLOW.t = Math.max(SLOW.t, s); }
function hitStop(s) { HIT.t = Math.max(HIT.t, s); }
function flash(a = 0.35) { const f = $('flash'); f.style.transition = 'none'; f.style.opacity = a; void f.offsetWidth; f.style.transition = 'opacity .18s'; f.style.opacity = 0; }
// every knock goes through here: stars near the camera, and a freeze + kick when you are in it
function juiceKnock(c, vx, vz, why) {
  const cx = c.J[3], cy = c.J[4], cz = c.J[5];
  const dx = cx - camera.position.x, dz = cz - camera.position.z, d2 = dx * dx + dz * dz;
  const v = Math.hypot(vx, vz);
  if (c.isMe) { hitStop(why === 'vehicle' || why === 'train' ? 0.13 : 0.08); burst(cx, cy, cz, 1.2); CAM.kick = Math.max(CAM.kick || 0, 1); if (why === 'vehicle') flash(0.4); }
  else if (d2 < 30 * 30 && (v > 4 || why === 'shove' || why === 'bowled')) burst(cx, cy, cz, why === 'domino' ? 0.6 : 0.85);
  c.yellT = T_now + 1.2;
}
const SHAKE = { a: 0 };
function shake(a) { SHAKE.a = Math.max(SHAKE.a, a); }
