// ================= Thane: your lane, Station Road, the booking hall, the footbridge, platforms 5 and 6 =================
const PFY = 0.95, FOBY = 7.2;
const ISL = { z0: -4.65, z1: 4.65, x0: -96, x1: 96 }; // island platform 5/6
const SPOTS = {}; // named places the crowd and the game use
const COL = { plat: 0xd8c9a8, platEdge: 0xf2d23c, tile: 0xcfbf9c, rail: 0x7a7470, ballast: 0x8d8070, sleeper: 0x6a5240, road: 0x5c5a58, lane: 0x8a7f72, walk: 0xb8aa94, wall1: 0xe8d6b8, wall2: 0xd9b48c, wall3: 0xa8c8c0, wall4: 0xe6a98c, wall5: 0xc9c2e0, wall6: 0xf2e2a0, roofT: 0x6a7a80, shed: 0xa24a3a, fob: 0xb9b2a6, iron: 0x3c4a52, green: 0x5a8a4a, tarp: 0x2f6fb8 };
const B0 = new Batch(); // static Thane batch
function track(B, x0, x1, z) {
  B.box((x0 + x1) / 2, 0.06, z, x1 - x0, 0.12, 3.2, COL.ballast);
  for (const s of [-0.72, 0.72]) B.box((x0 + x1) / 2, 0.2, z + s, x1 - x0, 0.12, 0.08, COL.rail);
  for (let x = x0; x < x1; x += 1.4) B.box(x, 0.13, z, 0.25, 0.06, 2.4, COL.sleeper);
}
// a platform slab between z0 and z1 with yellow edge lines and edge walls that open only at train doors
function platform(B, x0, x1, z0, z1, o = {}) {
  floor(x0, x1, z0, z1, PFY, { plat: o.name || true });
  B.box((x0 + x1) / 2, PFY / 2, (z0 + z1) / 2, x1 - x0, PFY, z1 - z0, COL.plat);
  groundTex('tile', x0, x1, z0 + 0.05, z1 - 0.05, PFY + 0.004);
  for (const [ez, s] of [[z0, -1], [z1, 1]]) {
    if (o.noEdge === s) continue;
    B.box((x0 + x1) / 2, PFY + 0.005, ez - s * 0.25, x1 - x0, 0.012, 0.18, COL.platEdge);
    B.box((x0 + x1) / 2, PFY - 0.05, ez + s * 0.04, x1 - x0, 0.1, 0.1, 0xf4f0e0);
    // the edge: solid unless a train door is right there; an invisible strip over the gap so nobody drops onto the track
    wall(x0, x1, ez + s * 0.0, ez + s * 0.12, 0, PFY + 3, { gate: (x, z, y) => TRAIN.on && Math.abs(TRAIN.z - (ez + s * (HW + 0.2))) < 0.6 && !!TRAIN.doorAt(x, -s, 0.05) && Math.abs(TRAIN.vx) < (WP_ME ? 5.5 : 2.4) });
    floor(x0, x1, s > 0 ? ez : ez - 0.3, s > 0 ? ez + 0.3 : ez, PFY, { gap: true });
  }
  wall(x0 - 0.2, x0, z0, z1, 0, PFY + 3, { nocam: true }); if (!o.openEnd) wall(x1, x1 + 0.2, z0, z1, 0, PFY + 3, { nocam: true });
  // ramps off the ends would lead onto the tracks: closed
  // shelter roof on poles
  if (o.roof !== false) {
    const zc = (z0 + z1) / 2, rw = z1 - z0 - 0.6;
    let pi = 0;
    for (let x = x0 + 6; x < x1 - 3; x += 12) {
      B.box(x, PFY + 2, zc, 0.22, 4, 0.22, COL.iron); wall(x - 0.15, x + 0.15, zc - 0.15, zc + 0.15, PFY, PFY + 3);
      if (pi++ % 2 === 0) { poster(x - 0.13, PFY + 1.75, zc, -1, 0); poster(x + 0.13, PFY + 1.75, zc, 1, 0); }
      else { B.box(x, PFY + 3.5, zc, 0.06, 0.6, 0.06, 0x2a2a2a); B.box(x, PFY + 3.2, zc, 1.3, 0.03, 0.16, 0x6a6a6a, x); B.box(x, PFY + 3.2, zc, 1.3, 0.03, 0.16, 0x6a6a6a, x + 1.57); } // a ceiling fan
    }
    B.box((x0 + x1) / 2, PFY + 4.1, zc, x1 - x0 - 4, 0.15, rw, o.shed || COL.roofT); wall(x0 + 2, x1 - 2, zc - rw / 2, zc + rw / 2, PFY + 4.0, PFY + 4.35, { camOnly: true });
    B.box((x0 + x1) / 2, PFY + 4.25, zc, x1 - x0 - 4, 0.12, rw * 0.4, shade(o.shed || COL.roofT, 0.85));
  }
}
function bench(B, x, z, ry = 0) { B.box(x, PFY + 0.22, z, 1.8, 0.44, 0.5, 0x9aa7ad, ry); B.box(x, PFY + 0.6, z - 0.22 * Math.cos(ry), 1.8, 0.4, 0.08, 0x8a979d, ry); wall(x - 0.9, x + 0.9, z - 0.26, z + 0.26, PFY, PFY + 0.5); }
function building(B, x, z, w, d, h, col, o = {}) {
  const fz = o.face ?? 1; // which side faces the street: +x(1) -x(-1) or z (2/-2)
  const kind = o.fac ?? (h > 22 ? 2 : RND() < 0.55 ? 0 : 1);
  ART.fac[kind].b.facade(x, z, w, h, d, col, FAC_W, FAC_H, RND() * FAC_W);
  // sunshades over every floor's windows on the street side: real depth and long morning shadow lines
  if (o.near !== false && kind !== 2) {
    const sc = shade(col, 0.93);
    for (let f = 1; f * 3 + 2.4 < h; f++) {
      const y = f * 3 + 2.35;
      if (Math.abs(fz) === 1) B.box(x + fz * (w / 2 + 0.22), y, z, 0.45, 0.09, d - 0.2, sc); else B.box(x, y, z + Math.sign(fz) * (d / 2 + 0.22), w - 0.2, 0.09, 0.45, sc);
    }
    B.box(x, h + 0.35, z, w + 0.1, 0.7, d + 0.1, shade(col, 0.88)); // parapet
  }
  if (o.tank) { B.box(x + w * 0.2, h + 1.1, z, 1.4, 1.6, 1.4, 0x2a2a2a); B.box(x - w * 0.15, h + 0.9, z + d * 0.2, 1.1, 1.2, 1.1, 0x2a6fc0); }
  if (o.solid !== false) wall(x - w / 2, x + w / 2, z - d / 2, z + d / 2, -1, h);
}
// ---- the lane's clutter: washing, wires, banners, scooters, drums, a dog that doesn't care ----
function laneDressing(B, LZ0, LZ1) {
  for (const z of [90, 101, 118, 133, 147]) washing(-5, z + rf(-1, 1), 5, z + rf(-1, 1), rf(6.4, 7), rf(0.25, 0.4));
  for (let z = LZ0 + 4; z < LZ1; z += rf(5, 9)) wire(-5, rf(5.8, 7), z, 5, rf(5.8, 7), z + rf(-2, 2), rf(0.3, 0.8), 10);
  elecPole(4.6, 117); for (let k = 0; k < 5; k++) wire(4.6, 7.4, 117, rf(-5, 5), rf(5.5, 7), 117 + rf(-8, 8), 0.4, 8);
  sign(null, 'HAPPY BIRTHDAY\nBUNTY BHAI', 0, 5.2, 107, 7.5, 1.8, 0, { bg: '#ffd23f', fs: 0.7, draw: (g, W, H) => { for (const cx of [62, W - 62]) { g.fillStyle = '#c48a5c'; g.beginPath(); g.arc(cx, H / 2, 46, 0, TAU); g.fill(); g.fillStyle = '#111'; g.fillRect(cx - 38, H / 2 - 16, 76, 16); g.fillRect(cx - 22, H / 2 + 12, 44, 8); g.fillStyle = '#1a1210'; g.beginPath(); g.arc(cx, H / 2 - 26, 44, Math.PI, 0); g.fill(); } } });
  sign(null, 'SHANTI NIWAS\nCRICKET CUP', 0, 5.2, 107.02, 7.5, 1.8, Math.PI, { bg: '#2a7bd6', fg: '#fff', fs: 0.7 });
  for (const s of [-1, 1]) ART.clutter.box(s * 3.75, 3.05, 107, 0.07, 6.1, 0.07, 0x6a5a40);
  sign(null, 'GALLI CRICKET\nNO PARKING', -4.92, 2.0, 140, 1.6, 0.6, Math.PI / 2, { bg: '#ffffff', fs: 0.8 });
  for (const [x, z, r] of [[4.55, 92, 0], [4.55, 108, 0.1], [4.55, 134.5, 0], [4.55, 144, -0.1], [-4.55, 90.5, Math.PI], [-4.55, 101.5, Math.PI + 0.1], [-4.55, 137, Math.PI], [-4.55, 146.5, Math.PI]]) scooter(x, z, r, pick([0xd23b2f, 0x2a7bd6, 0xf2f2e8, 0x1a1a1a, 0x8a8f92]));
  for (const [x, z] of [[4.6, 96.2], [4.6, 96.9], [-4.6, 125.5], [-4.6, 149.2], [4.6, 149.4]]) drum(x, z);
  for (const [x, z] of [[-4.6, 104], [4.6, 128.5], [4.6, 129.3], [-4.6, 132]]) plant(x, z);
  sleepyDog(4.3, 99.5, 0.3); wall(4.0, 4.7, 98.9, 100.2, -1, 0.4, { nocam: true });
  // a garbage heap with a crow on it
  ART.clutter.box(-4.4, 0.25, 94, 1.0, 0.5, 1.4, 0x6a5a48); for (let i = 0; i < 8; i++) ART.clutter.box(-4.4 + rf(-0.4, 0.4), 0.5 + rf(0, 0.2), 94 + rf(-0.6, 0.6), 0.25, 0.2, 0.25, pick([0xffffff, 0x2a7bd6, 0x3a8a3a, 0xd23b2f, 0x2a2a2a]));
  ART.clutter.box(-4.4, 0.85, 94, 0.14, 0.14, 0.3, 0x1a1a1a); wall(-4.95, -3.85, 93.2, 94.8, -1, 0.7, { nocam: true });
}
// ---- the station: wires and masts over the tracks, clocks, a tea vendor's crates ----
function thaneDressing(B) {
  for (let x = -105; x <= 105; x += 30) { for (const z of [-24.5, 24.5]) B.box(x, 3.2, z, 0.35, 6.4, 0.35, COL.iron); B.box(x, 6.25, 0, 0.25, 0.3, 49, COL.iron); }
  for (const z of [-6.5, 6.5, -20.5, 20.5]) { wire(-260, 5.75, z, 260, 5.75, z, 0, 1); wire(-260, 6.15, z, 260, 6.15, z, 0, 1); for (let x = -105; x <= 105; x += 30) wire(x, 6.15, z, x, 5.75, z, 0, 1); }
  for (const x of [-60, 10, 52]) for (const z of [0]) { const g = new THREE.Group(); const f = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.08, 20).rotateX(Math.PI / 2), toon(0xfffaf0)); const r = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.04, 6, 20), toon(0x2a2a2a)); g.add(f, r); for (const [l, a] of [[0.2, 0.5], [0.28, 2.2]]) { const h = new THREE.Mesh(new THREE.BoxGeometry(0.025, l, 0.02), toon(0x1a1a1a)); h.geometry.translate(0, l / 2, 0); h.rotation.z = -a; h.position.z = 0.05; g.add(h); const h2 = h.clone(); h2.position.z = -0.05; g.add(h2); } g.position.set(x, PFY + 3.4, z); g.rotation.y = Math.PI / 2; scene.add(g); }
}
const MOVERS = []; // autos, buses, bikes, carts: moving obstacles that knock you over
const HAZ = []; // puddles, stalls, cricket ball etc.
function buildThane() {
  const B = B0;
  // ---- the ground plane and the tracks ----
  B.box(0, -0.05, 40, 520, 0.1, 340, 0x9a8a72);
  for (const z of [-6.5, 6.5, -20.5, 20.5]) track(B, -260, 260, z);
  // ---- platform 5/6 (the island you need), plus 3/4 and 7/8 for the view ----
  platform(B, ISL.x0, ISL.x1, ISL.z0, ISL.z1, { name: 'thane56', shed: 0x8a3a32 });
  platform(B, -96, 96, 8.35, 18.65, { name: 'thane34', shed: 0x8a3a32 });
  platform(B, -96, 96, -18.65, -8.35, { name: 'thane78', shed: 0x8a3a32 });
  // platform number boards and station name boards (English only)
  for (const x of [-70, -35, 35, 70]) { sign(null, 'THANE', x, PFY + 3.55, 0, 3.4, 0.8, 0, { ds: true }); sign(null, 'THANE', x, PFY + 3.55, 13.5, 3.4, 0.8, 0, { ds: true }); sign(null, 'THANE', x, PFY + 3.55, -13.5, 3.4, 0.8, 0, { ds: true }); }
  for (const x of [-50, 25, 60]) { sign(null, '5', x, PFY + 3.65, -3.6, 0.6, 0.6, 0, { bg: '#1d3f8a', fg: '#fff', ds: true }); sign(null, '6', x, PFY + 3.65, 3.6, 0.6, 0.6, 0, { bg: '#1d3f8a', fg: '#fff', ds: true }); }
  for (let x = -88; x <= 88; x += 22) { if (Math.abs(x - 8) < 10) continue; bench(B, x, 0); }
  // ladies boarding area painted on the platform where coach 3 stops
  const lx = coX(LADIES);
  for (const z of [ISL.z0 + 0.9, ISL.z1 - 0.9]) { B.box(lx, PFY + 0.008, z, 18, 0.01, 1.2, 0x5fb88a); }
  sign(null, 'LADIES', lx, PFY + 3.5, -2.2, 2.4, 0.5, 0, { bg: '#2f9a6a', fg: '#fff', ds: true }); sign(null, 'LADIES', lx, PFY + 3.5, 2.2, 2.4, 0.5, 0, { bg: '#2f9a6a', fg: '#fff', ds: true });
  // chai stall and newspaper stand on the island
  B.box(-24, PFY + 1.1, 0, 2.6, 2.2, 1.8, 0x7a4a2a); B.box(-24, PFY + 2.35, 0, 3, 0.15, 2.3, 0xd23b2f); wall(-25.3, -22.7, -0.9, 0.9, PFY, PFY + 3);
  sign(null, 'CHAI', -24, PFY + 2.6, 1.2, 1.4, 0.4, 0, { bg: '#d23b2f', fg: '#fff', ds: true });
  B.box(42, PFY + 0.9, 0, 2, 1.8, 1.5, 0x2f5a8a); wall(41, 43, -0.75, 0.75, PFY, PFY + 3);
  // ---- the footbridge (FOB) over everything ----
  const fx0 = -2.2, fx1 = 2.2, fz0 = -22, fz1 = 32;
  floor(fx0, fx1, fz0, fz1, FOBY, { fob: true });
  groundTex('fob', fx0, fx1, fz0, fz1, FOBY + 0.004);
  liveBoard(24, PFY + 3.75, 0, -Math.PI / 2); liveBoard(-30, PFY + 3.75, 0, -Math.PI / 2); liveBoard(-7.5, 4.3, 49, 0);
  B.box(0, FOBY - 0.2, (fz0 + fz1) / 2, 4.6, 0.4, fz1 - fz0, COL.fob);
  B.box(0, FOBY + 3.2, (fz0 + fz1) / 2, 5.4, 0.2, fz1 - fz0, 0x8a3a32); wall(-2.7, 2.7, fz0, fz1, FOBY + 3.1, FOBY + 3.4, { camOnly: true });
  for (let z = fz0; z <= fz1; z += 6) for (const s of [-1, 1]) { B.box(s * 2.3, FOBY + 1.6, z, 0.15, 3.2, 0.15, COL.iron); }
  for (const s of [-1, 1]) {
    // railings: open at the stairs down to platforms 5/6 (+x side) and 3/4 (-x side)
    const gapsP = s > 0 ? [[-1.45, 1.45]] : [[11.9, 14.6]];
    let a = fz0; const segs = []; for (const [g0, g1] of gapsP) { segs.push([a, g0]); a = g1; } segs.push([a, fz1]);
    for (const [z0, z1] of segs) { wall(s * 2.2, s * 2.35, z0, z1, FOBY - 0.2, FOBY + 3, { nocam: true }); B.box(s * 2.28, FOBY + 0.55, (z0 + z1) / 2, 0.08, 1.1, z1 - z0, COL.iron); B.box(s * 2.28, FOBY + 1.1, (z0 + z1) / 2, 0.12, 0.08, z1 - z0, 0xf2d23c); }
  }
  wall(-2.2, 2.2, fz0 - 0.2, fz0, FOBY - 0.2, FOBY + 3, { nocam: true });
  // stairs down to the island, platform 5/6 (going +x)
  const sx0 = 2.2, sx1 = 15.8;
  stairs('x', sx0, sx1, -1.4, 1.4, FOBY, PFY);
  for (let i = 0; i < 26; i++) { const t0 = i / 26, t1 = (i + 1) / 26, a = lerp(sx0, sx1, t0), b = lerp(sx0, sx1, t1), y = lerp(FOBY, PFY, t1); B.box((a + b) / 2, y - 0.12, 0, b - a + 0.02, 0.24, 2.8, i % 2 ? COL.fob : shade(COL.fob, 0.92)); }
  B.box((sx0 + sx1) / 2 - 2, (FOBY + PFY) / 2 - 1.2, 0, 9, 0.3, 2.6, shade(COL.fob, 0.8));
  wall(sx0, 11.2, -1.45, 1.45, PFY - 0.1, 2.55);
  for (const s of [-1, 1]) {
    wall(sx0, 11.2, s * 1.45, s * 1.6, 2.55, FOBY + 1.5, { nocam: true }); wall(11.2, sx1, s * 1.45, s * 1.6, PFY - 0.1, 3.6, { nocam: true });
    for (let i = 0; i < 6; i++) { const t = i / 5, x = lerp(sx0, sx1, t), y = lerp(FOBY, PFY, t); B.box(x, y + 0.5, s * 1.52, 0.1, 1, 0.1, COL.iron); }
    const L = Math.hypot(sx1 - sx0, FOBY - PFY), ang = Math.atan2(FOBY - PFY, sx1 - sx0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(L, 0.1, 0.12), toon(0xf2d23c)); m.position.set((sx0 + sx1) / 2, (FOBY + PFY) / 2 + 1.05, s * 1.52); m.rotation.z = -ang; scene.add(m);
  }
  // stairs down to platform 3/4 (going -x), for the crowd coming off the Kalyan train
  stairs('x', -2.2, -15.8, 11.95, 14.55, FOBY, PFY);
  for (let i = 0; i < 26; i++) { const t0 = i / 26, t1 = (i + 1) / 26, a = lerp(-2.2, -15.8, t0), b = lerp(-2.2, -15.8, t1), y = lerp(FOBY, PFY, t1); B.box((a + b) / 2, y - 0.12, 13.25, Math.abs(b - a) + 0.02, 0.24, 2.6, i % 2 ? COL.fob : shade(COL.fob, 0.92)); }
  wall(-11.2, -2.2, 11.9, 14.6, PFY - 0.1, 2.55); for (const z of [11.9, 14.6]) { wall(-11.2, -2.2, z - 0.08, z + 0.08, 2.55, FOBY + 1.5, { nocam: true }); wall(-15.8, -11.2, z - 0.08, z + 0.08, PFY - 0.1, 3.6, { nocam: true }); }
  // ---- stairs from the street up to the FOB (going -z), inside the booking hall ----
  stairs('z', 46, fz1, fx0, fx1, 0, FOBY);
  for (let i = 0; i < 26; i++) { const t1 = (i + 1) / 26, a = lerp(46, fz1, i / 26), b = lerp(46, fz1, t1), y = lerp(0, FOBY, t1); B.box(0, y - 0.12, (a + b) / 2, 4.4, 0.24, Math.abs(b - a) + 0.02, i % 2 ? COL.fob : shade(COL.fob, 0.92)); }
  for (const s of [-1, 1]) { wall(s * 2.2, s * 2.35, fz1, 41, 0, FOBY + 2, { nocam: true }); wall(s * 2.2, s * 2.35, 41, 46, -1, 2.5, { nocam: true }); }
  // the space under the FOB stairs, between the hall and the tracks, is a wall of the station building
  wall(-14, -2.4, 22, 40, -1, 6.9); wall(2.4, 14, 22, 40, -1, 6.9);
  building(B, -8.2, 31, 11.6, 18, 6.8, 0xe8d0a8, { solid: false, fac: 3, face: 2 }); building(B, 8.2, 31, 11.6, 18, 6.8, 0xe8d0a8, { solid: false, fac: 3, face: 2 });
  // booking hall: a roof over the stair foot, ticket windows on the left
  B.box(0, 5.2, 48, 28, 0.3, 16, 0xc9b68f); wall(-14, 14, 40, 56, 5.05, 5.4, { camOnly: true });
  for (const x of [-13, 13]) for (const z of [41, 55]) B.box(x, 2.6, z, 0.5, 5.2, 0.5, 0xb85c3a);
  B.box(-13.5, 2.6, 46, 1, 5.2, 10, COL.wall2); wall(-14.2, -13, 40, 52, -1, 5);
  for (let i = 0; i < 3; i++) { const z = 43 + i * 2.6; B.box(-12.9, 1.4, z, 0.2, 1.2, 1.2, 0x3a3a3a); sign(null, 'TICKETS', -12.75, 2.4, z, 1.4, 0.4, Math.PI / 2, { bg: '#1d3f8a', fg: '#fff' }); }
  SPOTS.ticket = { x: -12.2, z: 45.6 }; SPOTS.queue = { x: -11.6, z: 45.6, dir: { x: 1, z: 0 } };
  B.box(13.5, 2.6, 46, 1, 5.2, 10, COL.wall2); wall(13, 14.2, 40, 52, -1, 5);
  sign(null, 'THANE', 0, 6.4, 56.2, 8, 1.6, 0, { bg: '#ffd23f' });
  sign(null, 'THANE', 0, 6.4, 56.1, 8, 1.6, Math.PI, { bg: '#ffd23f' });
  // ---- Station Road, with traffic both ways ----
  B.box(0, 0.01, 65, 520, 0.02, 10, COL.road);
  groundTex('road', -260, 260, 60, 70, 0.021);
  for (let x = -6; x <= 6; x += 1.2) B.box(x, 0.03, 62.5, 0.6, 0.02, 4, 0xecebe2), B.box(x, 0.03, 67.5, 0.6, 0.02, 4, 0xecebe2); // zebra crossing (that nobody uses)
  groundTex('walk', -260, 260, 56, 60, 0.164); groundTex('walk', -260, 260, 70, 74, 0.164);
  B.box(0, 0.08, 58, 520, 0.16, 4, COL.walk); B.box(0, 0.08, 72, 520, 0.16, 4, COL.walk);
  floor(-260, 260, 56, 60, 0.16); floor(-260, 260, 70, 74, 0.16);
  // shops along the road on the station side and the far side
  for (let x = -60; x < 60; x += 9) { if (Math.abs(x) < 16) continue; building(B, x, 52, 8.6, 8, rr(7, 14), pick([COL.wall1, COL.wall2, COL.wall4, COL.wall6]), { face: 2 }); shopFront(x, 56, 0, 1, 7.8, 3.1); B.box(x, 3.25, 56.6, 8, 0.1, 1.3, pick([0x2f6fb8, 0xd23b2f, 0x3a8a6a, 0xf29b30])); }
  // ---- your lane: from the gate of your building to Station Road ----
  const LZ0 = 74, LZ1 = 152;
  B.box(0, 0.02, (LZ0 + LZ1) / 2, 10, 0.04, LZ1 - LZ0, COL.lane);
  groundTex('lane', -5, 5, LZ0, LZ1, 0.044, 5);
  for (const s of [-1, 1]) {
    let z = LZ0 + 1;
    while (z < LZ1) {
      const d = rr(7, 11), h = rr(6, 13), w = rr(7, 10);
      const col = pick([COL.wall1, COL.wall2, COL.wall3, COL.wall4, COL.wall5, COL.wall6]);
      building(B, s * (5 + w / 2), z + d / 2, w, d, h, col, { face: -s, tank: rnd() < 0.4 });
      // ground-floor shop and its awning, a striped tarp sagging over the gutter
      shopFront(s * 5, z + d / 2, -s, 0, d - 0.8, 2.75);
      const ac = pick([0x2f6fb8, 0xd23b2f, 0x3a8a6a, 0xf29b30, 0x2a8a8a]);
      B.box(s * 4.4, 2.95, z + d / 2, 1.4, 0.08, d - 0.6, ac); for (let k = 0; k < d - 1; k += 0.6) B.box(s * 3.72, 2.8, z + 0.6 + k, 0.04, 0.28, 0.3, k % 1.2 < 0.6 ? 0xffffff : ac);
      z += d;
    }
    wall(s * 5, s * 5.3, LZ0, LZ1, -1, 6);
    // a mess of cables along the walls
    for (let k = 0; k < 4; k++) wire(s * 4.95, 5.2 + k * 0.35, LZ0, s * 4.95, 5.4 + k * 0.3, LZ1, 0.25 + k * 0.1, 30);
  }
  wall(-5, 5, LZ1, LZ1 + 0.3, -1, 6);
  // your building's gate, where the morning starts
  B.box(0, 2.2, LZ1 - 0.2, 4, 0.3, 0.4, 0x5a6a70); for (const s of [-1, 1]) B.box(s * 2, 1.1, LZ1 - 0.2, 0.3, 2.2, 0.3, 0x5a6a70);
  sign(null, 'SHANTI NIWAS CHS', 0, 2.65, LZ1 - 0.45, 3.6, 0.5, Math.PI, { bg: '#ffffff' });
  SPOTS.start = { x: 0.5, z: LZ1 - 6.5 };
  laneDressing(B, LZ0, LZ1);
  thaneDressing(B);
  // ---- far scenery: the rest of the station and the city ----
  for (let i = 0; i < 30; i++) building(B, rr(-200, 200), rr(-90, -40), rr(10, 20), rr(10, 20), rr(10, 40), pick([COL.wall1, COL.wall3, COL.wall5, 0xd8d0c8]), { solid: false, face: 2 });
  for (let i = 0; i < 26; i++) { const x = rr(-220, 220); if (Math.abs(x) < 70) continue; building(B, x, rr(84, 130), rr(10, 20), rr(10, 20), rr(10, 36), pick([COL.wall1, COL.wall3, COL.wall5, COL.wall4]), { solid: false, face: -2 }); }
  B.flush(scene);
  buildLaneLife();
}
// ---- life in the lane: things that move, things you can grab, things that trip you ----
function buildLaneLife() {
  const G = new Batch();
  // the cow, lying right in the middle of the lane, chewing
  const cow = new THREE.Group(); const cb = new Batch();
  cb.box(0, 0.55, 0, 1.0, 0.75, 2.0, 0xf2ede4); cb.box(0, 0.9, 1.15, 0.5, 0.5, 0.6, 0xf2ede4); cb.box(0, 1.25, 1.05, 0.6, 0.12, 0.12, 0x4a3a2a);
  cb.box(0.22, 0.55, -0.4, 0.5, 0.4, 0.6, 0x4a3a2a); cb.box(0, 0.75, 1.5, 0.3, 0.25, 0.2, 0xe6a98c); cb.box(0, 0.6, -1.1, 0.08, 0.6, 0.08, 0x4a3a2a);
  cb.flush(cow); cow.position.set(-1.2, 0, 129); cow.rotation.y = 0.4; scene.add(cow);
  wall(-2.0, -0.4, 128, 130.2, -1, 1.4, { cow: true });
  HAZ.push({ kind: 'cow', x: -1.2, z: 129, r: 1.6, mesh: cow, t: 0 });
  // vada pav stall: run past the counter and grab one (a short sprint boost)
  G.box(4.1, 0.9, 123, 1.4, 1.8, 2.6, 0x8a5a2a); G.box(3.9, 2.3, 123, 2.0, 0.12, 3.2, 0xf29b30); G.box(3.6, 1.85, 123, 0.6, 0.1, 2, 0xd9a24a);
  wall(3.4, 4.9, 121.7, 124.3, -1, 2);
  sign(null, 'VADA PAV', 3.35, 2.65, 123, 2.4, 0.5, -Math.PI / 2, { bg: '#f29b30' });
  HAZ.push({ kind: 'vada', x: 2.9, z: 123, r: 1.3, cd: 0 });
  // a burst water pipe: the whole lane is a puddle, keep to the dry strip by the wall or jump it
  const wet = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 4.2), new THREE.MeshBasicMaterial({ color: 0x8cc4e4, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
  wet.rotation.x = -Math.PI / 2; wet.position.set(-1.1, 0.07, 114); scene.add(wet);
  HAZ.push({ kind: 'puddle', x0: -4.8, x1: 2.6, z0: 111.9, z1: 116.1 });
  const spray = new THREE.Mesh(new THREE.ConeGeometry(0.35, 2.4, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); spray.position.set(-4.4, 1.2, 114); scene.add(spray);
  HAZ.push({ kind: 'spray', mesh: spray });
  // kids playing cricket across the lane: the ball comes at you
  HAZ.push({ kind: 'cricket', z: 139, t: 2.5, ball: null });
  // hawkers' mats narrow the lane near the main road
  for (const [x, z, c] of [[-3.8, 86, 0xd23b2f], [3.8, 84, 0x3a8a6a], [-3.8, 80, 0xf2b33d], [3.9, 79, 0x7a3a9a]]) { G.box(x, 0.03, z, 1.8, 0.04, 2.6, c); for (let i = 0; i < 6; i++) G.box(x + rr(-0.6, 0.6), 0.12, z + rr(-1, 1), 0.25, 0.18, 0.25, pick([0xd23b2f, 0x5a8a4a, 0xf29b30, 0xe8e0c8])); HAZ.push({ kind: 'mat', x, z, r: 1.3 }); }
  G.flush(scene);
  // moving things
  addMover('auto', { x: 3, z: 104, path: [[3, 104], [-1, 101.5], [-1.5, 97], [-1.5, 96]], speed: 3.2, delay: 0, back: true });
  addMover('cycle', { x: 1.5, z: 74, path: [[1.5, 76], [1.8, 150]], speed: 4.2, delay: 9, loop: true });
  addMover('cart', { x: -0.5, z: 92, path: [[-0.5, 92], [0.5, 87], [-0.5, 82]], speed: 0.6, delay: 0, pingpong: true });
  // Station Road traffic: two lanes each way, never-ending
  for (let i = 0; i < 9; i++) addMover(pick(['auto', 'auto', 'taxi', 'bike', 'auto', 'taxi']), { lane: 1, z: 62.6 + (i % 2) * 1.6, x: -120 + i * 27, speed: rr(6, 9) });
  for (let i = 0; i < 9; i++) addMover(pick(['auto', 'taxi', 'bike', 'auto', 'taxi']), { lane: -1, z: 67.4 - (i % 2) * 1.6, x: 120 - i * 27, speed: rr(6, 9) });
  addMover('bus', { lane: 1, z: 63.4, x: -60, speed: 6 });
  addMover('bus', { lane: -1, z: 66.6, x: 90, speed: 5.5 });
}
const MOVER_LOOK = {
  auto: { w: 1.4, l: 2.6, h: 1.8, c: 0x2a2a2a, top: 0xf2d23c, body: 0x2f9a43 },
  taxi: { w: 1.6, l: 3.8, h: 1.5, c: 0x1a1a1a, top: 0xf2d23c, body: 0x1a1a1a },
  bus: { w: 2.5, l: 10, h: 3.0, c: 0xc0302a, top: 0xe8e0d0, body: 0xc0302a },
  bike: { w: 0.6, l: 1.8, h: 1.4, c: 0x2a2a2a, top: 0x2a2a2a, body: 0xd23b2f },
  cycle: { w: 0.6, l: 1.8, h: 1.6, c: 0x2a2a2a, top: 0xffffff, body: 0x6a6a6a },
  cart: { w: 1.4, l: 2.2, h: 1.1, c: 0x7a5a3a, top: 0x5a8a4a, body: 0x7a5a3a }
};
function addMover(kind, o) {
  const L = MOVER_LOOK[kind], g = new THREE.Group(), B = new Batch();
  if (kind === 'auto') { B.box(0, 0.75, 0, L.w, 0.9, L.l, L.body); B.box(0, 1.5, 0.1, L.w, 0.7, L.l - 0.6, 0xf2d23c); B.box(0, 1.85, 0.05, L.w + 0.1, 0.08, L.l - 0.3, 0x1a1a1a); B.box(0, 0.25, L.l / 2 - 0.3, 0.2, 0.5, 0.5, 0x1a1a1a); for (const s of [-1, 1]) B.box(s * 0.65, 0.25, -0.8, 0.2, 0.5, 0.5, 0x1a1a1a); }
  else if (kind === 'taxi') { B.box(0, 0.6, 0, L.w, 0.7, L.l, 0x1a1a1a); B.box(0, 1.15, -0.2, L.w - 0.1, 0.5, L.l * 0.55, 0xf2d23c); B.box(0, 1.45, -0.2, 0.5, 0.15, 0.25, 0xf2d23c); for (const s of [-1, 1]) for (const e of [-1, 1]) B.box(s * 0.75, 0.3, e * 1.2, 0.2, 0.55, 0.55, 0x111111); }
  else if (kind === 'bus') { B.box(0, 1.6, 0, L.w, 2.6, L.l, 0xc0302a); B.box(0, 2.1, 0, L.w + 0.04, 0.8, L.l - 0.6, 0x2a3e4e); B.box(0, 2.95, 0, L.w, 0.1, L.l, 0xe8e0d0); B.box(0, 0.85, 0, L.w + 0.02, 0.2, L.l, 0xe8e0d0); for (const s of [-1, 1]) for (const e of [-1, 1]) B.box(s * 1.1, 0.45, e * 3.5, 0.3, 0.9, 0.9, 0x111111); }
  else if (kind === 'bike' || kind === 'cycle') { B.box(0, 0.5, 0, 0.12, 0.7, L.l, L.body); B.box(0, 0.35, 0.7, 0.1, 0.7, 0.7, 0x111111); B.box(0, 0.35, -0.7, 0.1, 0.7, 0.7, 0x111111); if (kind === 'cycle') { B.box(0, 1.2, -0.6, 0.9, 0.5, 0.8, 0x8a6a3a); B.box(0, 1.55, -0.6, 0.6, 0.35, 0.6, 0xc9ced2); } }
  else if (kind === 'cart') { B.box(0, 0.8, 0, L.w, 0.15, L.l, 0x7a5a3a); for (let i = 0; i < 14; i++) B.box(rr(-0.5, 0.5), 1.0, rr(-0.9, 0.9), 0.3, 0.3, 0.3, pick([0xd23b2f, 0x5a8a4a, 0xf29b30, 0x3a8a3a])); for (const s of [-1, 1]) B.box(s * 0.75, 0.4, 0, 0.1, 0.8, 0.8, 0x3a2a1a); }
  B.flush(g); scene.add(g);
  const m = { kind, L, g, x: o.x, z: o.z, yaw: 0, sp: o.speed, o, t: 0, i: 0, hitT: -9, honkT: rr(1, 5) };
  // a driver or rider sits on it (plain mesh, cheap)
  if (kind !== 'cart') { const d = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), toon(pick(SKINS))); d.position.set(0, kind === 'bus' ? 2.3 : kind === 'auto' ? 1.45 : 1.55, kind === 'bus' ? 4 : kind === 'auto' ? 0.7 : -0.2); g.add(d); }
  MOVERS.push(m); return m;
}
function moverTick(dt) {
  for (const m of MOVERS) {
    m.t += dt;
    const o = m.o; let vx = 0, vz = 0;
    if (o.lane) {
      // traffic: drive along x, wrap around, slow down for people in the road (a little)
      let sp = m.sp;
      const ahead = o.lane * 1;
      if (ME && Math.abs(ME.pos.z - m.z) < 1.4 && (ME.pos.x - m.x) * ahead > 0 && (ME.pos.x - m.x) * ahead < 6) { sp *= 0.55; m.honkT -= dt * 3; }
      vx = sp * o.lane; m.x += vx * dt; if (m.x > 160) m.x -= 320; if (m.x < -160) m.x += 320;
      m.yaw = o.lane > 0 ? Math.PI / 2 : -Math.PI / 2;
      m.honkT -= dt; if (m.honkT < 0) { m.honkT = rr(2, 6); if (m.kind === 'bus') sfx('bus', 0.8, m.x, m.z); else sfx('auto', 0.7, m.x, m.z); }
    } else if (o.lane2) {
      let sp = m.sp; const tz = TRAIN.z;
      if (ME && Math.abs(ME.pos.x - m.x) < 1.4 && (ME.pos.z - m.z) * o.lane2 > 0 && (ME.pos.z - m.z) * o.lane2 < 6) { sp *= 0.55; m.honkT -= dt * 3; }
      vz = sp * o.lane2; m.z += vz * dt; if (m.z > tz + 75) m.z -= 150; if (m.z < tz - 75) m.z += 150;
      m.yaw = o.lane2 > 0 ? 0 : Math.PI;
      m.honkT -= dt; if (m.honkT < 0) { m.honkT = rr(2, 6); sfx(m.kind === 'bus' ? 'bus' : 'auto', 0.6, m.x, m.z); }
    } else if (o.path) {
      if (m.t < (o.delay || 0)) { } else {
        const P = o.path, tgt = P[Math.min(m.i + 1, P.length - 1)];
        const dx = tgt[0] - m.x, dz = tgt[1] - m.z, d = Math.hypot(dx, dz);
        if (d < 0.2) { m.i++; if (m.i >= P.length - 1) { if (o.loop) { m.i = 0; m.x = P[0][0]; m.z = P[0][1]; } else if (o.pingpong) { o.path = P.slice().reverse(); m.i = 0; } else if (o.back) { o.path = P.slice().reverse(); m.i = 0; o.back = false; o.delay = m.t + 4; } } }
        else { vx = dx / d * m.sp; vz = dz / d * m.sp; m.x += vx * dt; m.z += vz * dt; m.yaw = Math.atan2(vx, vz); if (o.back === false || o.back) m.yaw = Math.atan2(vx, vz); }
        m.honkT -= dt; if (m.honkT < 0 && near(m.x, m.z, 15) > 0) { m.honkT = rr(2, 5); sfx(m.kind === 'cycle' ? 'bell' : 'auto', 0.6, m.x, m.z); }
      }
    }
    m.g.position.set(m.x, 0.16 * (o.lane ? 0 : 0), m.z); m.g.rotation.y = m.yaw;
    m.vx = vx; m.vz = vz;
    // hit people: anyone standing in the way gets knocked flying (you get a bigger cartoon tumble)
    const sp = Math.hypot(vx, vz); if (sp < 0.4) continue;
    const hl = m.L.l / 2 + 0.2, hw = m.L.w / 2 + 0.2, fx = Math.sin(m.yaw), fz = Math.cos(m.yaw);
    forNear(m.x, m.z, hl + 0.5, c => {
      if (c.state === 'rag' || c.dead || c.pos.y > 2) return;
      const dx = c.pos.x - m.x, dz = c.pos.z - m.z, a = dx * fx + dz * fz, b = -dx * fz + dz * fx;
      if (Math.abs(a) < hl && Math.abs(b) < hw) {
        if (sp > 2.5 && (c.isMe || Math.random() < 0.5)) { const side = b >= 0 ? 1 : -1; knock(c, vx * 1.3 - fz * side * 3, 4 + sp * 0.3, vz * 1.3 + fx * side * 3, 'vehicle'); sfx('thud', 1, c.pos.x, c.pos.z); sfx(m.kind === 'bus' ? 'bus' : 'auto', 1, m.x, m.z); if (c.isMe) STATS.hitByCar = (STATS.hitByCar || 0) + 1; }
        else { const side = b >= 0 ? 1 : -1; c.pos.x += -fz * side * 0.1; c.pos.z += fx * side * 0.1; c.vel.x += vx; c.vel.z += vz; }
      }
    });
  }
}
function hazTick(dt) {
  const c = ME; if (!c) return;
  for (const h of HAZ) {
    if (h.kind === 'vada') { h.cd -= dt; if (h.cd < 0 && c.state === 'walk' && Math.hypot(c.pos.x - h.x, c.pos.z - h.z) < h.r) { h.cd = 30; PL.boost = 7; STATS.vada++; sfx('vada'); say('Vada pav!', 1.3); } }
    else if (h.kind === 'puddle') {
      if (c.grounded && c.state === 'walk' && c.pos.x > h.x0 && c.pos.x < h.x1 && c.pos.z > h.z0 && c.pos.z < h.z1) {
        if (!c.wet) { c.wet = 1; sfx('splash', 0.9); dust(c.pos.x, 0.1, c.pos.z, 4); }
        if (c.spdNow > 3.4 && Math.random() < dt * 2.4) { knock(c, c.vel.x * 1.1, 3.5, c.vel.z * 1.1, 'slip'); sfx('slip'); }
      } else c.wet = 0;
      // the crowd slips too
      for (const o of CH) if (!o.isMe && o.state === 'walk' && o.spdNow > 2 && o.pos.x > h.x0 && o.pos.x < h.x1 && o.pos.z > h.z0 && o.pos.z < h.z1 && Math.random() < dt * 0.6) { knock(o, o.vel.x, 3, o.vel.z, 'slip'); sfx('slip', 0.6, o.pos.x, o.pos.z); }
    }
    else if (h.kind === 'spray') { h.mesh.scale.y = 1 + Math.sin(T_now * 9) * 0.12; h.mesh.rotation.z = Math.sin(T_now * 3) * 0.15; }
    else if (h.kind === 'cow') { h.t -= dt; if (h.t < 0 && Math.hypot(c.pos.x - h.x, c.pos.z - h.z) < 6) { h.t = rr(4, 7); sfx('moo', 0.9, h.x, h.z); } h.mesh.children[0].position.y = Math.sin(T_now * 2) * 0.01; }
    else if (h.kind === 'mat') { if (c.state === 'walk' && Math.hypot(c.pos.x - h.x, c.pos.z - h.z) < h.r && c.spdNow > 1.5 && !h.yelled) { h.yelled = 1; sfx('yell', 0.8, h.x, h.z); c.vel.x *= 0.4; c.vel.z *= 0.4; setTimeout(() => h.yelled = 0, 3000); } }
    else if (h.kind === 'cricket') {
      h.t -= dt;
      if (!h.ball && h.t < 0 && Math.abs(c.pos.z - h.z) < 14 && c.pos.z > h.z - 4) {
        // the batsman hits it down the lane toward whoever is coming
        h.ball = { x: -2.5, y: 1, z: h.z - 2, vx: (c.pos.x + 2.5) * 0.7, vy: 3.5, vz: (c.pos.z - h.z + 2) * 0.9, m: h.mesh };
        sfx('clap', 0.6, -2.5, h.z);
        if (!h.mesh) { h.mesh = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), toon(0xd23b2f)); scene.add(h.mesh); }
      }
      if (h.ball) {
        const b = h.ball; b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        if (b.y < 0.08) { b.y = 0.08; b.vy = Math.abs(b.vy) * 0.55; b.vx *= 0.8; b.vz *= 0.8; }
        h.mesh.position.set(b.x, b.y, b.z);
        if (c.state === 'walk' && Math.hypot(c.pos.x - b.x, c.pos.z - b.z) < 0.45 && b.y < 1.7) { c.stag = 0.6; c.vel.x += b.vx * 0.5; c.vel.z += b.vz * 0.5; sfx('bump', 1); sfx('yell', 0.8, -2.5, h.z); h.ball = null; h.t = 8; say('Howzat!', 1.1); }
        if (h.ball && (Math.abs(b.vx) + Math.abs(b.vz) < 1 || b.z > h.z + 30 || b.z < h.z - 30)) { h.ball = null; h.t = 8; }
      }
    }
  }
}
