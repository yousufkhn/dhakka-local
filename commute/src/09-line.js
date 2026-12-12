// ================= the line: Thane -> CSMT, stations, the city going past, the terminus and the office =================
// Distances are squeezed (about 1:20) so the ride is a few minutes; the clock speeds up between stations.
const LINE = {
  stations: [],
  platformBeside(xw, s) { const tz = TRAIN.z; if (Math.abs(xw) < 97 && Math.abs(Math.abs(tz) - 6.5) < 0.1) return s === (tz < 0 ? 1 : -1); for (const st of this.stations) { if (Math.abs(xw - st.x) > st.len / 2) continue; if (st.sides.includes(s)) return true; } return false; },
  built: false
};
// fast stops are where the 9:01 stops; the slow stops everywhere
const STOPS = [
  { name: 'THANE', x: 0, fast: true },
  { name: 'MULUND', x: 330, fast: false },
  { name: 'VIKHROLI', x: 560, fast: false },
  { name: 'GHATKOPAR', x: 800, fast: true, side: 1, swap: 0.25 },
  { name: 'KURLA', x: 1100, fast: true, side: 0, swap: 0.3 },
  { name: 'SION', x: 1330, fast: false },
  { name: 'DADAR', x: 1600, fast: true, side: 0, swap: 0.6 },
  { name: 'BYCULLA', x: 1880, fast: false },
  { name: 'CSMT', x: 2200, fast: true, side: 0, end: true }
];
const CSMT_X = 2200;
function buildLine() {
  if (LINE.built) return; LINE.built = true;
  const tz = TRAIN.z, B = new Batch(), Bs = new Batch();
  const pz = (s, w = 7.5) => s > 0 ? [tz + HW + 0.2, tz + HW + 0.2 + w] : [tz - HW - 0.2 - w, tz - HW - 0.2];
  // the track you are on, the one beside it (trains the other way), and ballast all the way
  track(B, 150, CSMT_X + 110, tz); track(B, 150, CSMT_X + 60, tz - 4.6 * Math.sign(tz || 1)); track(B, 150, CSMT_X + 60, tz + 4.6 * Math.sign(tz || 1));
  B.box((150 + CSMT_X) / 2, -0.04, tz, CSMT_X - 150, 0.08, 40, 0x8a7c68);
  for (const st of STOPS) {
    if (st.name === 'THANE') continue;
    const sides = st.side === 0 ? [-1, 1] : st.side ? [st.side] : [pick([-1, 1])];
    const len = st.end ? 205 : 192;
    const x0 = st.x - len / 2 + (st.end ? 0 : 0), x1 = st.x + len / 2;
    const S = { name: st.name, x: st.x, len, sides, fast: st.fast, end: st.end, swap: st.swap || 0 };
    for (const s of sides) {
      const [z0, z1] = pz(s, st.end ? 9 : 7.5);
      platform(B, x0, x1, z0, z1, { name: st.name, shed: st.end ? 0x6a3a3a : pick([0x8a3a32, 0x3a5a7a, 0x6a6a6a]), openEnd: st.end });
      // far edge of a side platform: a wall and the station building
      wall(x0, x1, s > 0 ? z1 : z0 - 0.3, s > 0 ? z1 + 0.3 : z0, -1, 6, { nocam: true });
      if (!st.end) for (let x = x0 + 8; x < x1 - 8; x += 16) building(B, x, s > 0 ? z1 + 4 : z0 - 4, 15, 7, rr(5, 9), pick([COL.wall1, COL.wall2, 0xd8d0c8]), { face: s > 0 ? -2 : 2 });
      for (const x of [x0 + 30, st.x, x1 - 30]) sign(null, st.name, x, PFY + 3.55, (z0 + z1) / 2, Math.max(3.4, st.name.length * 0.42), 0.8, 0, { ds: true });
      for (let x = x0 + 14; x < x1 - 10; x += 26) bench(B, x, (z0 + z1) / 2 + s * 1.4);
      S['z' + s] = [z0, z1];
    }
    LINE.stations.push(S);
  }
  // ---- the city along the way: chawls, slums with blue tarps, towers, hoardings, masts ----
  for (let x = 120; x < CSMT_X - 80; x += rr(7, 13)) {
    if (STOPS.some(s => Math.abs(s.x - x) < 105 && s.name !== 'THANE')) continue;
    for (const s of [-1, 1]) {
      const d = rr(10, 18), zc = tz + s * (12 + d / 2 + rr(0, 6));
      if (rnd() < 0.45) {
        // slum: low huts, tin and blue tarps, close to the tracks
        for (let i = 0; i < 4; i++) { const hx = x + rr(-3, 3), hz = tz + s * rr(9, 16); Bs.box(hx, 1.2, hz, rr(2.5, 4), rr(2, 3), rr(2.5, 4), pick([0x9a8a7a, 0xb8a890, 0x8a7a6a, 0xc9b8a0])); Bs.box(hx, 2.5, hz, rr(3, 4.5), 0.12, rr(3, 4.5), pick([COL.tarp, COL.tarp, 0x8a8f92, 0x6a6f72, 0xa84a3a])); }
      } else building(Bs, x, zc, rr(8, 12), d, rr(8, 30), pick([COL.wall1, COL.wall2, COL.wall3, COL.wall4, COL.wall5, COL.wall6, 0xd8d0c8, 0xe8e8e0]), { solid: false, face: -2 * s, tank: rnd() < 0.5 });
    }
    if (rnd() < 0.2) { const s = pick([-1, 1]); const hb = sign(null, pick(['CHAI', 'MOBILE SALE', 'GOLD LOAN', 'CRICKET LIVE', 'VADA PAV', 'TOOTHPASTE', 'BIG SALE', 'LAND FOR SALE']), x, 8, tz + s * 10, 7, 3, s > 0 ? Math.PI : 0, { bg: pick(['#ffd23f', '#e2456a', '#2a7bd6', '#3a8a6a', '#f29b30', '#fff']) }); Bs.box(x, 3.4, tz + s * 10.1, 0.25, 6.8, 0.25, COL.iron); }
    if (rnd() < 0.25) { const s = pick([-1, 1]); Bs.box(x, 2.5, tz + s * rr(9, 12), 0.5, 5, 0.5, 0x6a4a2a); Bs.box(x, 5.5, tz + s * rr(9, 12), 3.5, 2.5, 3.5, pick([0x4a8a3a, 0x5a9a4a, 0x3a7a3a])); }
  }
  // overhead line masts on both sides every 30 m, and portal gantries
  for (let x = 120; x < CSMT_X + 60; x += 30) for (const s of [-1, 1]) { Bs.box(x, 3.6, tz + s * 7.2, 0.3, 7.2, 0.3, COL.iron); Bs.box(x, 6.9, tz + s * 4.6, 0.15, 0.15, 5.2, COL.iron); }
  // the overhead wire itself
  Bs.box((120 + CSMT_X) / 2, 5.7, tz, CSMT_X - 100, 0.04, 0.04, 0x222222);
  // ---- CSMT: the big shed, the concourse, the exit, D.N. Road and your office ----
  buildCSMT(B);
  B.flush(scene); Bs.flush(scene, { cast: false });
  buildHangHazards();
}
// close poles and signal boxes right beside the track: lean in (JUMP) when you hang off the door
const HANGHAZ = [];
function buildHangHazards() {
  const tz = TRAIN.z, B = new Batch();
  for (let x = 220; x < CSMT_X - 120; x += rr(55, 90)) {
    if (STOPS.some(s => Math.abs(s.x - x) < 110 && s.name !== 'THANE')) continue;
    const s = pick([-1, 1]), z = tz + s * (HW + 1.05);
    B.box(x, 2.2, z, 0.28, 4.4, 0.28, 0x5a5f62); B.box(x, 4.2, z, 0.7, 0.5, 0.4, 0x2a2a2a);
    for (let i = 0; i < 4; i++) B.box(x, 0.8 + i * 0.9, z, 0.32, 0.12, 0.32, i % 2 ? 0xf2f2e8 : 0x1a1a1a);
    HANGHAZ.push({ x, s, z, hit: false });
  }
  B.flush(scene);
}
// trains going the other way, on the next track: a blast of wind and a horn
const OTHER = [];
function makeOtherTrain(z, dir) {
  const g = TRAIN.mesh.clone(); const gi = TRAIN.meshIn.clone(); const G = new THREE.Group(); G.add(g); G.add(gi);
  G.position.set(dir > 0 ? -300 : 3000, 0, z); scene.add(G);
  // packed riders on the other train: a few cheap cubes hanging out of the doors
  const hb = new Batch();
  for (let k = 0; k < NCO; k++) for (const d of DOORS) for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const cx = coX(k) + d + rr(-0.4, 0.4), cz = s * (HW + 0.15 + i * 0.12); hb.box(cx, CFY + 0.9, cz, 0.35, 0.7, 0.3, pick(SHIRTS)); hb.box(cx, CFY + 1.45, cz, 0.3, 0.3, 0.3, pick(SKINS)); hb.box(cx, CFY + 0.3, cz, 0.3, 0.55, 0.25, pick(PANTS)); }
  hb.flush(G);
  const o = { g: G, x: G.position.x, z, dir, v: 18, on: false };
  OTHER.push(o); return o;
}
function otherTick(dt) {
  for (const o of OTHER) {
    if (!o.on) continue;
    o.x += o.dir * o.v * dt; o.g.position.x = o.x;
    const d = Math.abs(o.x - (ME ? ME.pos.x : 0));
    if (d < 100 && !o.honk) { o.honk = 1; sfx('horn', 0.8); }
    if (ME && ME.hang && d < 95 && Math.abs(o.z - ME.pos.z) < 5) { PL.wind = 0.5; }
    if (o.x > 3200 || o.x < -400) { o.on = false; o.honk = 0; }
  }
}
function sendOther(o, x) { o.x = x; o.g.position.x = x; o.on = true; o.honk = 0; }
// ---------------- CSMT and the office ----------------
const OFFICE = { x0: 0, x1: 0, y: 0 };
function buildCSMT(B) {
  const tz = TRAIN.z, X = CSMT_X;
  const pEnd = X + 102.5; // platform ends here, then the concourse
  // buffer stops at the end of the track
  B.box(pEnd - 2.2, 0.8, tz, 0.6, 1.2, 2.6, 0xd23b2f); for (const s of [-1, 1]) B.box(pEnd - 2.6, 0.9, tz + s * 0.8, 0.5, 0.5, 0.5, 0xf2d23c);
  // the great shed roof over everything
  for (let x = X - 100; x < pEnd + 30; x += 14) for (const s of [-1, 1]) { B.box(x, 5.5, tz + s * 12, 0.4, 11, 0.4, 0x5a3a3a); }
  B.box(X + 10, 11.2, tz, 240, 0.3, 26, 0x9a5a4a); B.box(X + 10, 12.2, tz, 240, 1.6, 6, 0xb86a4a);
  // concourse: a wide hall across the platform ends, gates in the middle, the city beyond
  const c0 = pEnd, c1 = pEnd + 26;
  floor(c0, c1, tz - 16, tz + 16, PFY);
  B.box((c0 + c1) / 2, PFY / 2, tz, c1 - c0, PFY, 32, 0xd9cdb8);
  for (let x = c0 + 2; x < c1; x += 3) B.box(x, PFY + 0.005, tz, 1.4, 0.01, 32, 0xcfc2aa);
  wall(c0, c1, tz - 16.3, tz - 16, -1, 8); wall(c0, c1, tz + 16, tz + 16.3, -1, 8);
  B.box((c0 + c1) / 2, 4, tz - 16.2, c1 - c0, 8, 0.4, 0xe8d6b8); B.box((c0 + c1) / 2, 4, tz + 16.2, c1 - c0, 8, 0.4, 0xe8d6b8);
  // the space between the platform ends and the walls is closed
  wall(c0 - 0.3, c0, tz - 1.9, tz + 1.9, -1, 4); wall(c0 - 0.3, c0, tz - 16, tz - 11.1, -1, 4); wall(c0 - 0.3, c0, tz + 11.1, tz + 16, -1, 4);
  // ticket checking gates: a row of posts with gaps, the TC waits here
  const gx = c0 + 16;
  for (let z = -10; z <= 10; z += 2.5) { B.box(gx, PFY + 0.55, tz + z, 0.5, 1.1, 0.35, 0x8a9096); wall(gx - 0.25, gx + 0.25, tz + z - 0.18, tz + z + 0.18, PFY, PFY + 1.2); }
  wall(gx - 0.25, gx + 0.25, tz - 16, tz - 10.2, PFY, PFY + 2); wall(gx - 0.25, gx + 0.25, tz + 10.2, tz + 16, PFY, PFY + 2);
  SPOTS.gate = { x: gx, z: tz + 1.25 };
  sign(null, 'CHHATRAPATI SHIVAJI MAHARAJ TERMINUS', (c0 + c1) / 2, 7.5, tz - 15.9, 16, 1.4, 0, { bg: '#ffd23f' });
  sign(null, 'WAY OUT', gx + 4, 4.6, tz, 4, 0.8, -Math.PI / 2, { bg: '#2f9a43', fg: '#fff', ds: true });
  // exit steps down to D.N. Road
  stairs('x', c1, c1 + 3, tz - 8, tz + 8, PFY, 0.16);
  for (let i = 0; i < 5; i++) B.box(c1 + 0.3 + i * 0.6, (PFY - i * 0.17) / 2, tz, 0.62, PFY - i * 0.17, 16, 0xcfc2aa);
  wall(c1, c1 + 3, tz - 8.3, tz - 8, -1, 3); wall(c1, c1 + 3, tz + 8, tz + 8.3, -1, 3);
  // D.N. Road: traffic along z, both ways; the office across it
  const r0 = c1 + 3, r1 = r0 + 4, r2 = r1 + 10, r3 = r2 + 3;
  floor(r0, r1, tz - 60, tz + 60, 0.16); B.box((r0 + r1) / 2, 0.08, tz, 4, 0.16, 120, COL.walk);
  B.box((r1 + r2) / 2, 0.01, tz, 10, 0.02, 160, COL.road);
  for (let z = -70; z < 70; z += 5) B.box((r1 + r2) / 2, 0.025, tz + z, 0.15, 0.01, 2.4, 0xf2f2e8);
  floor(r2, r3, tz - 60, tz + 60, 0.16); B.box((r2 + r3) / 2, 0.08, tz, 3, 0.16, 120, COL.walk);
  for (let i = 0; i < 7; i++) addMover(pick(['taxi', 'taxi', 'bike', 'taxi']), { lane2: 1, x: r1 + 2.4 + (i % 2) * 1.6, z: tz - 60 + i * 18, speed: rr(6, 8.5) });
  for (let i = 0; i < 7; i++) addMover(pick(['taxi', 'bike', 'taxi']), { lane2: -1, x: r2 - 2.4 - (i % 2) * 1.6, z: tz + 60 - i * 18, speed: rr(6, 8.5) });
  addMover('bus', { lane2: 1, x: r1 + 3.2, z: tz - 20, speed: 5.5 }); addMover('bus', { lane2: -1, x: r2 - 3.2, z: tz + 30, speed: 5 });
  // buildings along D.N. Road (old stone Fort buildings), your office in the middle
  for (let z = -70; z < 70; z += 14) { if (Math.abs(z) < 9) continue; building(B, r3 + 9, tz + z, 18, 13, rr(16, 24), pick([0xd8c8a8, 0xc9b896, 0xe0d0b0, 0xbfae8e]), { face: -1 }); }
  for (let z = -70; z < 70; z += 14) building(B, r0 - 12, tz + z + 120, 1, 1, 1, 0xffffff, { solid: false });
  // the office building: lobby with the guard, the lift, and the biometric machine
  const o0 = r3, o1 = r3 + 18, oz0 = tz - 7, oz1 = tz + 7;
  floor(o0, o1, oz0, oz1, 0.3);
  B.box((o0 + o1) / 2, 0.15, tz, o1 - o0, 0.3, 14, 0xe8e2d4);
  for (const [z0, z1] of [[oz0 - 0.3, oz0], [oz1, oz1 + 0.3]]) { wall(o0, o1, z0, z1, -1, 8); B.box((o0 + o1) / 2, 4, (z0 + z1) / 2, o1 - o0, 8, 0.3, 0xd8c8a8); }
  wall(o1, o1 + 0.3, oz0, oz1, -1, 8); B.box(o1 + 0.15, 4, tz, 0.3, 8, 14, 0xc9b896);
  B.box((o0 + o1) / 2, 8.1, tz, o1 - o0 + 0.6, 0.3, 14.6, 0xbfae8e);
  // front wall with a wide door
  wall(o0 - 0.3, o0, oz0, tz - 2, -1, 8); wall(o0 - 0.3, o0, tz + 2, oz1, -1, 8);
  B.box(o0 - 0.15, 4, (oz0 + tz - 2) / 2, 0.3, 8, 5, 0xd8c8a8); B.box(o0 - 0.15, 4, (oz1 + tz + 2) / 2, 0.3, 8, 5, 0xd8c8a8); B.box(o0 - 0.15, 6, tz, 0.3, 4, 4, 0xd8c8a8);
  sign(null, 'MEHTA & SONS PVT LTD', o0 - 0.35, 5, tz, 6, 1, -Math.PI / 2, { bg: '#1d3f8a', fg: '#fff' });
  // guard desk, lift doors, the thumb machine on the wall by the lift
  B.box(o0 + 4, 0.8, tz - 4.5, 1.2, 1, 2.4, 0x7a5a3a); wall(o0 + 3.4, o0 + 4.6, tz - 5.7, tz - 3.3, 0, 1.4);
  B.box(o1 - 0.3, 1.5, tz - 2, 0.2, 2.6, 2, 0xb8bec4); B.box(o1 - 0.25, 1.5, tz - 2, 0.1, 2.5, 0.05, 0x2a2a2a);
  B.box(o1 - 0.3, 1.5, tz + 2, 0.2, 2.6, 2, 0xb8bec4);
  B.box(o1 - 0.35, 1.35, tz, 0.16, 0.36, 0.26, 0x2a2a2a); B.box(o1 - 0.44, 1.32, tz, 0.02, 0.1, 0.12, 0x3fdc6a);
  SPOTS.thumb = { x: o1 - 1.0, z: tz }; SPOTS.office = { x: (o0 + o1) / 2, z: tz }; SPOTS.officeDoor = { x: o0, z: tz };
  SPOTS.guard = { x: o0 + 4, z: tz - 3.1 };
  SPOTS.road = { r0, r1, r2, r3 };
  OFFICE.x0 = o0; OFFICE.x1 = o1;
  const clock = sign(null, '10:00', o1 - 0.4, 3, tz, 1.2, 0.5, -Math.PI / 2, { bg: '#fff', font: 'Courier New, monospace' });
  OFFICE.clock = clock;
}
