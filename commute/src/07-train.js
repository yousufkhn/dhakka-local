// ================= the local train =================
// 9 coaches, open doors with the centre pole, benches facing each other, barred windows, fans.
// The train is a carrier: people standing in it ride along. Only the coach you are near is filled with
// full people; the rest are packed riders that only sway (and hang out of every door, like a real local).
const NCO = 9, CO_L = 20, CO_GAP = 0.25, HW = 1.65, CFY = 1.12, DOOR_W = 1.35, DOORS = [-7.1, 0, 7.1];
const coX = k => (k - (NCO - 1) / 2) * (CO_L + CO_GAP);
const LADIES = 2, FIRST = 6; // coach indexes
const TRAIN = {
  x: -400, vx: 0, z: 0, on: true, lurch: 0, floors: [], walls: [], seats: [], poles: [], minX: -95, maxX: 95, minZ: 0, maxZ: 0,
  mode: 'away', stopX: 0, dwell: 0, group: new THREE.Group(), coaches: [], active: new Set(), name: '9:01 Fast', fast: true, cruise: 21, acc: 1.25, dec: 1.05,
  nearPole(c, r = 0.55) { const lx = c.pos.x - this.x; for (const p of this.poles) if (Math.abs(p.x - lx) < r && Math.abs(p.z - c.pos.z) < r + 0.05) return p; return null; },
  freeSeatNear(c) { if (c.carrier !== this) return null; const lx = c.pos.x - this.x; let b = null, bd = 0.85; for (const s of this.seats) { if (s.by && !s.by.dead && s.by.seat === s) continue; const d = Math.hypot(s.x - lx, s.z - c.pos.z); if (d < bd) { bd = d; b = s; } } return b; },
  // is there an open door of this train at world x on the side facing z?
  doorAt(xw, side, slack = 0) { const lx = xw - this.x; for (let k = 0; k < NCO; k++) { const cx = coX(k); for (const d of DOORS) if (Math.abs(lx - cx - d) < DOOR_W / 2 - 0.1 + slack) return { k, d, x: cx + d }; } return null; },
  coachAt(xw) { const lx = xw - this.x; const k = Math.round(lx / (CO_L + CO_GAP) + (NCO - 1) / 2); return k >= 0 && k < NCO && Math.abs(lx - coX(k)) < CO_L / 2 + 0.2 ? k : -1; }
};
CARRIERS.push(TRAIN);
scene.add(TRAIN.group);
const TCOL = { body: 0xf1ede2, band: 0x6a2b63, stripe: 0xf2b33d, roof: 0x9ea4a8, inner: 0xbcd6c8, innerD: 0x93b3a2, floor: 0x6e675c, bench: 0xa7b2b7, benchF: 0x6d7a9a, pole: 0xd8dde0, dark: 0x262a2e, ladies: 0x2f9a6a, first: 0xf2c94c };
function buildTrain() {
  const B = new Batch(), Bi = new Batch();
  const T = TRAIN; T.floors = []; T.walls = []; T.seats = []; T.poles = [];
  const W = (x0, x1, z0, z1, y0, y1, o) => T.walls.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0, y1, isW: true, ...(o || {}) });
  const F = (x0, x1, z0, z1, y, o) => T.floors.push({ x0, x1, z0, z1, y, ...(o || {}) });
  for (let k = 0; k < NCO; k++) {
    const cx = coX(k), x0 = cx - CO_L / 2, x1 = cx + CO_L / 2;
    const ladies = k === LADIES, first = k === FIRST;
    // floor and footboards
    F(x0, x1, -HW - 0.02, HW + 0.02, CFY);
    for (const d of DOORS) for (const s of [-1, 1]) {
      F(cx + d - DOOR_W / 2, cx + d + DOOR_W / 2, s > 0 ? HW : -HW - 0.32, s > 0 ? HW + 0.32 : -HW, CFY - 0.1, { foot: s });
      // the door's centre pole
      W(cx + d - 0.05, cx + d + 0.05, s * HW - 0.05, s * HW + 0.05, CFY, CFY + 2.2, { pole: 1 });
      T.poles.push({ x: cx + d, z: s * (HW - 0.15), door: true, s });
      // guard beyond the footboard: off only when a platform is right there
      W(cx + d - DOOR_W / 2, cx + d + DOOR_W / 2, s * (HW + 0.42), s * (HW + 0.52), 0, CFY + 3, { gate: (x, z) => LINE.platformBeside(T.x + x, s) && Math.abs(T.vx) < 6.5 });
    }
    // side walls with door gaps; windows are real holes with bars so you can see out
    const gaps = DOORS.map(d => [cx + d - DOOR_W / 2, cx + d + DOOR_W / 2]);
    const segs = []; let a = x0; for (const [g0, g1] of gaps) { segs.push([a, g0]); a = g1; } segs.push([a, x1]);
    for (const s of [-1, 1]) {
      for (const [a0, a1] of segs) {
        W(a0, a1, s * HW - 0.06 * s, s * HW + 0.06 * s, CFY - 1, CFY + 3);
        const L = a1 - a0, m = (a0 + a1) / 2, zz = s * (HW + 0.03);
        B.box(m, CFY + 0.42, zz, L, 0.95, 0.1, TCOL.body);               // below windows
        B.box(m, CFY - 0.12, s * (HW + 0.06), L, 0.18, 0.04, TCOL.stripe);
        B.box(m, CFY + 2.55, zz, L, 0.9, 0.1, TCOL.body);                // above windows
        B.box(m, CFY + 2.02, s * (HW + 0.06), L, 0.16, 0.04, TCOL.band);
        B.box(m, CFY - 0.55, zz, L, 0.95, 0.12, ladies ? TCOL.ladies : first ? TCOL.first : TCOL.band); // skirt band
        // windows: pillars and bars
        const nW = Math.max(1, Math.round(L / 1.35));
        for (let i = 0; i <= nW; i++) { const px = a0 + L * i / nW; B.box(px, CFY + 1.48, zz, 0.16, 1.2, 0.1, TCOL.body); }
        for (let b = 0; b < 4; b++) B.box(m, CFY + 1.02 + b * 0.26, s * (HW + 0.02), L, 0.035, 0.035, TCOL.dark);
        Bi.box(m, CFY + 0.4, s * (HW - 0.06), L, 0.85, 0.02, TCOL.inner);
        Bi.box(m, CFY + 2.5, s * (HW - 0.06), L, 0.85, 0.02, TCOL.inner);
      }
      // door frames, headers, footboards
      for (const d of DOORS) {
        const dx = cx + d;
        B.box(dx, CFY + 2.55, s * (HW + 0.03), DOOR_W, 0.9, 0.12, TCOL.body);
        B.box(dx, CFY - 0.13, s * (HW + 0.2), DOOR_W, 0.05, 0.4, 0x8a8f92);
        B.box(dx, CFY + 1.08, s * HW, 0.07, 2.2, 0.07, TCOL.pole);
        for (const e of [-1, 1]) B.box(dx + e * DOOR_W / 2, CFY + 1.1, s * (HW + 0.05), 0.07, 2.2, 0.14, 0xe0e4e6);
        if (ladies) B.box(dx, CFY + 2.25, s * (HW + 0.1), DOOR_W * 0.9, 0.3, 0.02, TCOL.ladies);
        if (first) for (let i = 0; i < 5; i++) B.box(dx - 0.5 + i * 0.25, CFY + 2.25, s * (HW + 0.1), 0.12, 0.3, 0.02, i % 2 ? 0xd23b2f : TCOL.first);
      }
    }
    // roof, ends, underframe
    B.box(cx, CFY + 3.12, 0, CO_L, 0.18, HW * 2 + 0.2, TCOL.roof);
    B.box(cx, CFY + 3.3, 0, CO_L - 0.4, 0.18, HW * 1.6, shade(TCOL.roof, 0.92));
    for (const e of [-1, 1]) { B.box(cx + e * (CO_L / 2), CFY + 1.4, 0, 0.12, 3.5, HW * 2, TCOL.body); W(cx + e * CO_L / 2 - 0.08, cx + e * CO_L / 2 + 0.08, -HW, HW, CFY - 1, CFY + 3); }
    B.box(cx, CFY - 0.65, 0, CO_L - 1, 0.5, HW * 1.4, 0x3a3d40);
    for (const bx of [-7, 7]) for (const s of [-1, 1]) B.box(cx + bx, 0.45, s * 0.75, 2.4, 0.5, 0.25, 0x2a2c2e);
    // inside: floor, ceiling, fans, grab rails, benches facing each other with a narrow aisle
    Bi.box(cx, CFY - 0.02, 0, CO_L, 0.04, HW * 2, TCOL.floor);
    Bi.box(cx, CFY + 2.95, 0, CO_L, 0.04, HW * 2, 0xf4f2ea);
    for (let fx = -8; fx <= 8; fx += 2.7) { Bi.box(cx + fx, CFY + 2.82, 0, 0.5, 0.06, 0.5, 0x5a6a70); Bi.box(cx + fx, CFY + 2.88, 0, 0.08, 0.12, 0.08, 0x5a6a70); }
    T.poles.push({ x: cx - 3.6, z: 0 }, { x: cx + 3.6, z: 0 });
    const bays = [[-5.9, -1.2], [1.2, 5.9]];
    for (const [b0, b1] of bays) {
      // two compartments: bench, legroom, bench | bench, legroom, bench
      const bx = [b0 + 0.25, b0 + 1.95, b0 + 2.45, b1 - 0.25];
      bx.forEach((bxx, i) => {
        const face = i % 2 === 0 ? 1 : -1; // which way the people on it look (+x or -x)
        for (const s of [-1, 1]) {
          const z0 = s * 0.42, z1 = s * (HW - 0.05);
          W(cx + bxx - 0.24, cx + bxx + 0.24, z0, z1, CFY, CFY + 0.48);
          Bi.box(cx + bxx, CFY + 0.22, (z0 + z1) / 2, 0.48, 0.44, Math.abs(z1 - z0), first ? TCOL.benchF : TCOL.bench);
          Bi.box(cx + bxx - face * 0.24, CFY + 0.75, (z0 + z1) / 2, 0.06, 0.6, Math.abs(z1 - z0), shade(first ? TCOL.benchF : TCOL.bench, 0.85));
          // seats: three plus the famous "fourth seat" on the aisle edge
          for (let j = 0; j < 4; j++) {
            const zz = s * (HW - 0.3 - j * 0.32);
            T.seats.push({ x: cx + bxx + face * 0.05, z: zz, y: CFY, yaw: face > 0 ? Math.PI / 2 : -Math.PI / 2, k, by: null, fourth: j === 3 });
          }
        }
      });
    }
    // number and name boards on the side
    T.coaches[k] = { k, x: cx, ladies, first, active: false, people: [] };
  }
  // motorman cab at the front (toward CSMT, +x) and the back
  for (const e of [-1, 1]) {
    const ex = coX(e > 0 ? NCO - 1 : 0) + e * (CO_L / 2 + 0.3);
    B.box(ex, CFY + 1.3, 0, 0.6, 3.4, HW * 2 + 0.1, TCOL.body);
    B.box(ex + e * 0.31, CFY + 1.75, 0, 0.04, 0.8, HW * 1.7, 0x2a3e4e);
    B.box(ex + e * 0.31, CFY + 0.6, 0, 0.05, 0.5, HW * 2, TCOL.band);
    for (const s of [-1, 1]) B.box(ex + e * 0.32, CFY + 0.25, s * 1.1, 0.05, 0.2, 0.3, 0xfff6c0);
    B.box(ex + e * 0.32, CFY + 2.75, 0, 0.05, 0.25, 0.9, 0x111111);
  }
  T.mesh = B.flush(T.group, { cast: true, recv: true });
  T.meshIn = Bi.flush(T.group, { cast: false, recv: true });
  trainGrime(T);
  // destination boards in front ("CSMT" in orange LED)
  for (const e of [-1, 1]) { const ex = coX(e > 0 ? NCO - 1 : 0) + e * (CO_L / 2 + 0.62); sign(T.group, 'F  CSMT', ex, CFY + 2.75, 0, 0.88, 0.24, e * Math.PI / 2, { bg: '#111', fg: '#ff9d2e', border: false, font: 'Courier New, monospace' }); }
  for (let k = 0; k < NCO; k++) for (const s of [-1, 1]) { const t = TRAIN.coaches[k]; if (t.ladies) sign(T.group, 'LADIES', t.x - 3.6, CFY + 2.05, s * (HW + 0.12), 1.6, 0.36, s > 0 ? 0 : Math.PI, { bg: '#2f9a6a', fg: '#fff', border: false }); if (t.first) sign(T.group, 'FIRST CLASS', t.x - 3.6, CFY + 2.05, s * (HW + 0.12), 2.2, 0.36, s > 0 ? 0 : Math.PI, { bg: '#f2c94c', border: false }); }
  T.minX = coX(0) - CO_L / 2 - 1; T.maxX = coX(NCO - 1) + CO_L / 2 + 1;
}
// floor/wall lookups use world z, so z bounds move with the track the train is on
function trainZ(z) {
  const d = z - TRAIN.z; TRAIN.group.position.z = z; TRAIN.z = z;
  for (const f of TRAIN.floors) { f.z0 += d; f.z1 += d; } for (const w of TRAIN.walls) { w.z0 += d; w.z1 += d; } for (const s of TRAIN.seats) s.z += d; for (const p of TRAIN.poles) p.z += d;
  TRAIN.minZ = z - HW - 0.6; TRAIN.maxZ = z + HW + 0.6;
}
// ---- motion: arrive, dwell, depart, cruise, brake ----
function trainMotion(dt) {
  const T = TRAIN;
  if (T.mode === 'arrive' || T.mode === 'cruise') {
    const rem = T.stopX - T.x;
    const need = T.vx * T.vx / (2 * T.dec);
    if (T.mode === 'cruise' && rem > need + 2) T.vx = Math.min(T.cruise, T.vx + T.acc * dt);
    else { const a = rem > 0.05 ? Math.min(T.vx * T.vx / (2 * rem), 3) : 3; T.vx = Math.max(0, T.vx - a * dt); if (T.vx < 0.25 && rem < 0.6) { T.vx = 0; T.x = T.stopX; T.mode = 'dwell'; T.dwellT = 0; if (T.onStop) T.onStop(); } }
    if (rem > 0 && T.vx > 0 && T.vx < 3.5 && !T.brakeSnd) { T.brakeSnd = 1; sfx('brake', 0.7, T.x, ME ? ME.pos.z : 0); }
  } else if (T.mode === 'dwell') {
    T.dwellT += dt;
    if (T.dwellT > T.dwell && T.canGo !== false) { T.mode = 'depart'; sfx('horn', 1); T.brakeSnd = 0; T.departCalled = false; }
  } else if (T.mode === 'depart') {
    T.vx = Math.min(T.cruise, T.vx + T.acc * dt);
    // you can still run and grab a door as it pulls out: whether you made it is decided once it's really moving
    if (!T.departCalled && T.vx > 7.5) { T.departCalled = true; if (T.onDepart) T.onDepart(); }
    if (T.next != null) { T.stopX = T.next; T.next = null; T.mode = 'cruise'; }
  }
  T.x += T.vx * dt;
  T.group.position.x = T.x;
  // sway: curves, points and braking throw everyone about
  const t = T_now;
  const sway = T.vx > 2 ? Math.sin(t * 0.7 + T.x * 0.01) * 0.6 + Math.sin(t * 1.9) * 0.25 + (Math.sin(T.x * 0.045) > 0.96 ? 1.2 : 0) : 0;
  T.lurch = damp(T.lurch, sway * clamp(T.vx / 14, 0, 1), 3, dt);
  T.group.rotation.x = T.lurch * 0.012;
}
